// Loads the sample messages into the inbox through the real pipeline, so the UI has data to review.
// Usage: npm run demo   (backend .env needs OPENAI_API_KEY or GEMINI_API_KEY; the API does not need to be running)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { query, queryOne, pool } from '../src/db/db.js';
import { migrate, seed } from '../src/db/seed.js';
import { processMessage } from '../src/inbox/processing.js';
import { mimeForFile } from '../src/inbox/extract.js';
import { config } from '../src/config.js';

const here = import.meta.dirname;
const suite = JSON.parse(readFileSync(join(here, '../eval/cases.json'), 'utf8'));
await migrate();
await seed();
const office = await queryOne(`SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1`);
const ids = process.argv.slice(2);
const cases = suite.cases.filter((c: any) => (ids.length ? ids.includes(c.id) : c.group !== 'injection' || c.id === 'injection-english'));

for (const c of cases) {
  const kind = c.kind ?? 'text';
  const media = c.media ? readFileSync(join(here, '../eval', c.media)) : null;
  const row = await queryOne(
    `INSERT INTO messages (channel, kind, sender_name, sender_phone, body, extracted_text, media, media_mime, media_name, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [c.channel, kind, c.sender_name ?? null, c.sender_phone ?? null, c.text ?? null, c.media ? null : c.extracted_text ?? null,
      media, c.media ? mimeForFile(c.media) : null, c.media ? c.media.split('/').pop() : null, office.id],
  );
  process.stdout.write(`#${row.id} ${c.id} ... `);
  await processMessage(row.id);
  const m = await queryOne('SELECT status, summary FROM messages WHERE id = $1', [row.id]);
  console.log(`${m.status}: ${m.summary ?? ''}`);
  await new Promise((r) => setTimeout(r, config.evalDelayMs));
}
const [{ n }] = await query<{ n: number }>(`SELECT count(*)::int AS n FROM drafts WHERE status = 'pending'`);
console.log(`\nDone. ${n} draft record(s) waiting for review.`);
await pool.end();
