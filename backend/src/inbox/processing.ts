import { Logger } from '@nestjs/common';
import { query, queryOne, transaction } from '../db/db.js';
import { extractMediaText } from './extract.js';
import { runAgent } from '../agent/agent.js';
import { background } from '../common/background.js';

const log = new Logger('Processing');
const running = new Set<number>();

/**
 * Process one message end to end: speech-to-text / OCR if needed, then the agent.
 * The agent only produces drafts; nothing becomes a record until a person approves it.
 */
export async function processMessage(messageId: number): Promise<void> {
  if (running.has(messageId)) return;
  running.add(messageId);
  try {
    await query(`UPDATE messages SET status = 'processing', error = NULL, updated_at = now() WHERE id = $1`, [messageId]);
    const msg = await queryOne('SELECT * FROM messages WHERE id = $1', [messageId]);
    if (!msg) return;

    let extractedText: string | null = msg.extracted_text;
    if (msg.media && !extractedText && (msg.kind === 'voice' || msg.kind === 'image')) {
      const { text, extraction } = await extractMediaText(msg.kind, msg.media, msg.media_mime);
      extractedText = text;
      await query('UPDATE messages SET extracted_text = $2, extraction = $3 WHERE id = $1', [messageId, text, JSON.stringify(extraction)]);
    }

    const result = await runAgent({
      messageId,
      channel: msg.channel,
      kind: msg.kind,
      senderName: msg.sender_name,
      senderPhone: msg.sender_phone,
      text: msg.body,
      extractedText,
      clarifications: msg.clarifications,
    });

    // Nothing to record and nothing to ask: no one needs to look at it.
    const status = result.followUpQuestion ? 'needs_info' : result.drafts.length ? 'review' : 'done';
    await transaction(async (db) => {
      // A re-run (after a follow-up answer) replaces the earlier drafts that nobody acted on yet.
      await db.query(`UPDATE drafts SET status = 'superseded' WHERE message_id = $1 AND status = 'pending'`, [messageId]);
      for (const d of result.drafts) {
        await db.query(
          `INSERT INTO drafts (message_id, department, record_type, data, summary, confidence, evidence, checks)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [messageId, d.department, d.record_type, d.data, d.summary, d.confidence,
            JSON.stringify([...d.evidence, ...d.issues.map((i) => `Needs attention: ${i}`)]), JSON.stringify(d.checks)],
        );
      }
      await db.query(
        `UPDATE messages SET status = $2, summary = $3, language = $4, follow_up_question = $5,
                injection_flag = $6, injection_note = $7, trace = $8, updated_at = now()
          WHERE id = $1`,
        [messageId, status, result.summary, result.language, result.followUpQuestion,
          result.injection.flag, result.injection.notes.join(' | ') || null, JSON.stringify(result.trace)],
      );
    });
    log.log(`Message ${messageId}: ${status}, ${result.drafts.length} draft(s), ${result.trace.length} trace step(s)`);
  } catch (err: any) {
    log.error(`Message ${messageId} failed: ${err?.message ?? err}`);
    await query(`UPDATE messages SET status = 'failed', error = $2, updated_at = now() WHERE id = $1`, [
      messageId, String(err?.message ?? err).slice(0, 2000),
    ]);
  } finally {
    running.delete(messageId);
  }
}

/** On boot, pick up messages left in 'processing' by a restart. */
export async function resumeStuckMessages() {
  const rows = await query(`SELECT id FROM messages WHERE status = 'processing' ORDER BY id`);
  for (const r of rows) background(processMessage(r.id));
}
