import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { query, queryOne, transaction } from '../db/db.js';
import { canAccessDepartment, type AuthUser } from '../auth/auth.js';
import { RECORD_TYPES, validateRecord, type RecordType } from '../domain/records.js';
import { runChecks } from '../agent/checks.js';
import { processMessage } from './processing.js';
import { background } from '../common/background.js';
import { aiConfigured, aiModel, config } from '../config.js';

const MESSAGE_COLUMNS = `m.id, m.channel, m.sender_name, m.sender_phone, m.kind, m.body, m.media_mime, m.media_name,
  m.extracted_text, m.extraction, m.status, m.follow_up_question, m.clarifications, m.summary, m.language,
  m.injection_flag, m.injection_note, m.error, m.created_at, m.updated_at, (m.media IS NOT NULL) AS has_media`;

@Injectable()
export class InboxService {
  async createMessage(
    user: AuthUser,
    input: { channel: string; kind: 'text' | 'voice' | 'image'; senderName?: string; senderPhone?: string; body?: string; media?: { buffer: Buffer; mime: string; name: string } },
  ) {
    if (user.role !== 'admin') throw new ForbiddenException('Only the front office can add incoming messages');
    if (!input.body?.trim() && !input.media) throw new BadRequestException('Send some text, a voice note or an image.');
    const row = await queryOne(
      `INSERT INTO messages (channel, kind, sender_name, sender_phone, body, media, media_mime, media_name, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [input.channel, input.kind, input.senderName || null, input.senderPhone || null, input.body?.trim() || null,
        input.media?.buffer ?? null, input.media?.mime ?? null, input.media?.name ?? null, user.id],
    );
    await this.audit(user, 'message.create', 'message', row.id, { kind: input.kind, channel: input.channel });
    background(processMessage(row.id)); // the UI polls for the result
    return this.getMessage(user, row.id);
  }

  async listMessages(user: AuthUser, filters: { status?: string; department?: string; q?: string }) {
    const params: unknown[] = [];
    const where: string[] = [];
    // Department staff see messages that produced drafts for their department.
    const dept = user.role === 'admin' ? filters.department : user.department;
    if (dept) {
      params.push(dept);
      where.push(`EXISTS (SELECT 1 FROM drafts d WHERE d.message_id = m.id AND d.department = $${params.length} AND d.status <> 'superseded')`);
    }
    if (filters.status) {
      params.push(filters.status);
      where.push(`m.status = $${params.length}`);
    }
    if (filters.q) {
      params.push(`%${filters.q}%`);
      where.push(`(m.body ILIKE $${params.length} OR m.extracted_text ILIKE $${params.length} OR m.sender_name ILIKE $${params.length} OR m.summary ILIKE $${params.length})`);
    }
    return query(
      `SELECT m.id, m.channel, m.kind, m.sender_name, m.sender_phone, m.status, m.summary, m.injection_flag,
              m.follow_up_question, m.created_at, LEFT(COALESCE(m.body, m.extracted_text, ''), 200) AS preview,
              COALESCE((SELECT json_agg(json_build_object('id', d.id, 'department', d.department, 'record_type', d.record_type, 'status', d.status) ORDER BY d.id)
                          FROM drafts d WHERE d.message_id = m.id AND d.status <> 'superseded'), '[]') AS drafts
         FROM messages m ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
        ORDER BY m.created_at DESC LIMIT 200`,
      params,
    );
  }

  async getMessage(user: AuthUser, id: number) {
    const msg = await queryOne(`SELECT ${MESSAGE_COLUMNS}, m.trace FROM messages m WHERE m.id = $1`, [id]);
    if (!msg) throw new NotFoundException('Message not found');
    const drafts = await query(
      `SELECT d.*, u.name AS reviewed_by_name FROM drafts d LEFT JOIN users u ON u.id = d.reviewed_by
        WHERE d.message_id = $1 AND d.status <> 'superseded' ORDER BY d.id`,
      [id],
    );
    if (user.role !== 'admin' && msg.status !== 'processing' && !drafts.some((d) => d.department === user.department)) {
      throw new ForbiddenException('This message is not for your department');
    }
    return { ...msg, drafts };
  }

  async getMedia(user: AuthUser, id: number) {
    await this.getMessage(user, id); // permission check
    const row = await queryOne('SELECT media, media_mime, media_name FROM messages WHERE id = $1', [id]);
    if (!row?.media) throw new NotFoundException('No media on this message');
    return row as { media: Buffer; media_mime: string; media_name: string };
  }

  async answerFollowUp(user: AuthUser, id: number, answer: string) {
    const msg = await this.getMessage(user, id);
    if (!answer.trim()) throw new BadRequestException('Answer is empty');
    if (msg.status === 'processing') throw new ConflictException('Still processing');
    const clarifications = [...(msg.clarifications ?? []), {
      question: msg.follow_up_question ?? '(staff note)', answer: answer.trim(), by: user.name, at: new Date().toISOString(),
    }];
    await query(`UPDATE messages SET clarifications = $2, status = 'processing', updated_at = now() WHERE id = $1`, [id, JSON.stringify(clarifications)]);
    await this.audit(user, 'message.answer', 'message', id, { answer });
    background(processMessage(id));
    return this.getMessage(user, id);
  }

  async reprocess(user: AuthUser, id: number) {
    await this.getMessage(user, id);
    await query(`UPDATE messages SET status = 'processing', updated_at = now() WHERE id = $1`, [id]);
    background(processMessage(id));
    return this.getMessage(user, id);
  }

  async closeMessage(user: AuthUser, id: number) {
    if (user.role !== 'admin') throw new ForbiddenException('Only the front office can close a message');
    await this.getMessage(user, id);
    await query(`UPDATE messages SET status = 'done', updated_at = now() WHERE id = $1`, [id]);
    await query(`UPDATE drafts SET status = 'rejected', reviewed_by = $2, reviewed_at = now(), review_note = 'Closed with message' WHERE message_id = $1 AND status = 'pending'`, [id, user.id]);
    await this.audit(user, 'message.close', 'message', id, {});
    return this.getMessage(user, id);
  }

  private async draftForReview(user: AuthUser, id: number) {
    const draft = await queryOne('SELECT * FROM drafts WHERE id = $1', [id]);
    if (!draft) throw new NotFoundException('Draft not found');
    if (!canAccessDepartment(user, draft.department)) throw new ForbiddenException('Only this department can review this draft');
    if (draft.status !== 'pending') throw new ConflictException(`Draft is already ${draft.status}`);
    return draft;
  }

  /** Save staff edits without approving; re-runs the database checks on the edited values. */
  async updateDraft(user: AuthUser, id: number, data: Record<string, unknown>) {
    const draft = await this.draftForReview(user, id);
    const v = validateRecord(draft.record_type, data);
    const checks = await runChecks(draft.record_type, v.data as Record<string, any>, draft.message_id);
    await query('UPDATE drafts SET data = $2, checks = $3 WHERE id = $1', [id, v.data, JSON.stringify(checks)]);
    await this.audit(user, 'draft.edit', 'draft', id, { data: v.data });
    return { ...(await queryOne('SELECT * FROM drafts WHERE id = $1', [id])), issues: v.issues };
  }

  /**
   * The only place a department record is written. Validates strictly, re-runs the checks,
   * blocks on hard errors unless the reviewer gives a reason, then saves in one transaction.
   */
  async approveDraft(user: AuthUser, id: number, body: { data?: Record<string, unknown>; override_reason?: string }) {
    const draft = await this.draftForReview(user, id);
    const recordType = draft.record_type as RecordType;
    const v = validateRecord(recordType, body.data ?? draft.data);
    if (!v.ok) throw new BadRequestException({ message: 'Fix these fields before approving', issues: v.issues });
    const checks = await runChecks(recordType, v.data as Record<string, any>, draft.message_id);
    const errors = checks.filter((c) => c.level === 'error');
    if (errors.length && !body.override_reason?.trim()) {
      throw new ConflictException({ message: 'Checks failed. Fix the record or give a reason to override.', checks });
    }

    const record = await transaction(async (db) => {
      const locked = await db.query('SELECT status FROM drafts WHERE id = $1 FOR UPDATE', [id]);
      if (locked.rows[0]?.status !== 'pending') throw new ConflictException('Draft was reviewed by someone else');
      await db.query(
        `UPDATE drafts SET status = 'approved', data = $2, checks = $3, reviewed_by = $4, reviewed_at = now(), review_note = $5 WHERE id = $1`,
        [id, v.data, JSON.stringify(checks), user.id, body.override_reason?.trim() || null],
      );
      const rec = await db.query(
        `INSERT INTO records (draft_id, message_id, department, record_type, data, approved_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [id, draft.message_id, draft.department, recordType, v.data, user.id],
      );
      await applySideEffects(db, recordType, v.data as Record<string, any>);
      await db.query(
        `INSERT INTO audit_log (user_id, action, entity, entity_id, detail) VALUES ($1, 'draft.approve', 'draft', $2, $3)`,
        [user.id, id, { record_id: rec.rows[0].id, override_reason: body.override_reason ?? null, checks }],
      );
      return rec.rows[0];
    });
    await this.finishIfReviewed(draft.message_id);
    return record;
  }

  async rejectDraft(user: AuthUser, id: number, note?: string) {
    const draft = await this.draftForReview(user, id);
    await query(`UPDATE drafts SET status = 'rejected', reviewed_by = $2, reviewed_at = now(), review_note = $3 WHERE id = $1`, [id, user.id, note || null]);
    await this.audit(user, 'draft.reject', 'draft', id, { note });
    await this.finishIfReviewed(draft.message_id);
    return { ok: true };
  }

  private async finishIfReviewed(messageId: number) {
    const pending = await queryOne<{ n: number }>(`SELECT count(*)::int AS n FROM drafts WHERE message_id = $1 AND status = 'pending'`, [messageId]);
    if (pending?.n === 0) {
      await query(`UPDATE messages SET status = 'done', updated_at = now() WHERE id = $1 AND status IN ('review', 'needs_info')`, [messageId]);
    }
  }

  async listRecords(user: AuthUser, department?: string) {
    const dept = user.role === 'admin' ? department : user.department;
    return query(
      `SELECT r.*, u.name AS approved_by_name, d.summary
         FROM records r JOIN users u ON u.id = r.approved_by JOIN drafts d ON d.id = r.draft_id
        WHERE ($1::text IS NULL OR r.department = $1) ORDER BY r.created_at DESC LIMIT 500`,
      [dept ?? null],
    );
  }

  async stats(user: AuthUser) {
    const dept = user.role === 'admin' ? null : user.department;
    const byStatus = await query(
      `SELECT status, count(*)::int AS n FROM messages m
        WHERE ($1::text IS NULL OR EXISTS (SELECT 1 FROM drafts d WHERE d.message_id = m.id AND d.department = $1 AND d.status <> 'superseded'))
        GROUP BY status`,
      [dept],
    );
    const pendingByDept = await query(
      `SELECT department, count(*)::int AS n FROM drafts WHERE status = 'pending' AND ($1::text IS NULL OR department = $1) GROUP BY department`,
      [dept],
    );
    return { byStatus, pendingByDept };
  }

  meta() {
    return {
      today: config.today,
      model: aiModel(),
      aiConfigured: aiConfigured(),
      recordTypes: Object.fromEntries(
        Object.entries(RECORD_TYPES).map(([k, d]) => [k, { department: d.department, label: d.label, description: d.description, fields: d.fields }]),
      ),
    };
  }

  private async audit(user: AuthUser, action: string, entity: string, entityId: number, detail: unknown) {
    await query('INSERT INTO audit_log (user_id, action, entity, entity_id, detail) VALUES ($1,$2,$3,$4,$5)', [user.id, action, entity, entityId, detail]);
  }
}

/** What approval changes in the operational tables, for the record types that have an effect. */
async function applySideEffects(db: import('pg').PoolClient, type: RecordType, data: Record<string, any>) {
  if (type === 'plot_booking') {
    const plot = await db.query('SELECT id, status FROM plots WHERE plot_no = $1 FOR UPDATE', [data.plot_no]);
    if (!plot.rows[0]) return;
    if (plot.rows[0].status !== 'available') throw new ConflictException(`Plot ${data.plot_no} is no longer available`);
    const digits = String(data.client_phone).replace(/\D/g, '');
    let customer = await db.query(`SELECT id FROM customers WHERE regexp_replace(phone, '\\D', '', 'g') = $1`, [digits]);
    if (!customer.rows[0]) {
      customer = await db.query('INSERT INTO customers (name, phone) VALUES ($1, $2) RETURNING id', [data.client_name, data.client_phone]);
    }
    const dealer = data.dealer_agency
      ? await db.query('SELECT id FROM dealers WHERE agency ILIKE $1 LIMIT 1', [`%${data.dealer_agency}%`])
      : { rows: [] as any[] };
    await db.query(`UPDATE plots SET status = 'booked', owner_id = $2, dealer_id = COALESCE($3, dealer_id) WHERE id = $1`, [
      plot.rows[0].id, customer.rows[0].id, dealer.rows[0]?.id ?? null,
    ]);
  }
  if (type === 'payment_received') {
    const plot = await db.query('SELECT id FROM plots WHERE plot_no = $1', [data.plot_no]);
    if (!plot.rows[0]) return;
    await db.query(
      `INSERT INTO payments (plot_id, amount, method, reference, deposited_on, posted_on, note, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'one_inbox')`,
      [plot.rows[0].id, data.amount_pkr, data.method ?? null, data.reference_no ?? null, data.payment_date, config.today, data.notes ?? null],
    );
  }
}
