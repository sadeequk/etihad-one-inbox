import {
  BadRequestException, Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Res, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { z } from 'zod';
import { CurrentUser, type AuthUser } from '../auth/auth.js';
import { InboxService } from './inbox.service.js';
import { mimeForFile } from './extract.js';

const CHANNELS = ['whatsapp', 'sms', 'email', 'walk_in', 'phone'] as const;

const CreateBody = z.object({
  channel: z.enum(CHANNELS).default('whatsapp'),
  sender_name: z.string().max(120).optional(),
  sender_phone: z.string().max(40).optional(),
  text: z.string().max(10_000).optional(),
});

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body ?? {});
  if (!r.success) throw new BadRequestException({ message: 'Invalid request', issues: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
  return r.data;
}

function kindForMime(mime: string): 'voice' | 'image' {
  if (mime.startsWith('audio/') || mime === 'video/webm' || mime === 'video/ogg') return 'voice';
  if (mime.startsWith('image/')) return 'image';
  throw new BadRequestException('Attach an audio file (voice note) or an image.');
}

@Controller()
export class InboxController {
  constructor(private readonly inbox: InboxService) {}

  @Post('messages')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  create(@CurrentUser() user: AuthUser, @Body() body: unknown, @UploadedFile() file?: { buffer: Buffer; mimetype: string; originalname: string }) {
    const b = parse(CreateBody, body);
    // Browsers label some uploads vaguely (octet-stream, audio/x-m4a, video/webm): settle on a mime type the models accept.
    let mime = file?.mimetype ?? '';
    if (file && (!mime || mime === 'application/octet-stream' || mime === 'audio/x-m4a' || mime === 'audio/m4a')) mime = mimeForFile(file.originalname);
    if (mime === 'video/webm') mime = 'audio/webm';
    const kind = file ? kindForMime(mime) : 'text';
    return this.inbox.createMessage(user, {
      channel: b.channel,
      kind,
      senderName: b.sender_name,
      senderPhone: b.sender_phone,
      body: b.text,
      media: file ? { buffer: file.buffer, mime, name: file.originalname } : undefined,
    });
  }

  @Get('messages')
  list(@CurrentUser() user: AuthUser, @Query('status') status?: string, @Query('department') department?: string, @Query('q') q?: string) {
    return this.inbox.listMessages(user, { status, department, q });
  }

  @Get('messages/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.inbox.getMessage(user, id);
  }

  @Get('messages/:id/media')
  async media(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const m = await this.inbox.getMedia(user, id);
    res.setHeader('Content-Type', m.media_mime);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(m.media);
  }

  @Post('messages/:id/answer')
  answer(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const { answer } = parse(z.object({ answer: z.string().min(1).max(2000) }), body);
    return this.inbox.answerFollowUp(user, id, answer);
  }

  @Post('messages/:id/reprocess')
  reprocess(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.inbox.reprocess(user, id);
  }

  @Post('messages/:id/close')
  close(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.inbox.closeMessage(user, id);
  }

  @Patch('drafts/:id')
  updateDraft(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const { data } = parse(z.object({ data: z.record(z.string(), z.unknown()) }), body);
    return this.inbox.updateDraft(user, id, data);
  }

  @Post('drafts/:id/approve')
  approve(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const b = parse(z.object({ data: z.record(z.string(), z.unknown()).optional(), override_reason: z.string().max(500).optional() }), body);
    return this.inbox.approveDraft(user, id, b);
  }

  @Post('drafts/:id/reject')
  reject(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const { note } = parse(z.object({ note: z.string().max(500).optional() }), body);
    return this.inbox.rejectDraft(user, id, note);
  }

  @Get('records')
  records(@CurrentUser() user: AuthUser, @Query('department') department?: string) {
    return this.inbox.listRecords(user, department);
  }

  @Get('stats')
  stats(@CurrentUser() user: AuthUser) {
    return this.inbox.stats(user);
  }

  @Get('meta')
  meta() {
    return this.inbox.meta();
  }
}
