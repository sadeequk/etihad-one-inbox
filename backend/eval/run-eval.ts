/**
 * Accuracy eval for the One Inbox agent.
 *
 *   npm run eval                        # all cases
 *   npm run eval -- --only brief-1-booking,bank-sms
 *   npm run eval -- --group injection
 *
 * Runs each case through the same code path as the app (OCR / speech-to-text, then the agent),
 * scores it against eval/cases.json and writes eval/RESULTS.md and eval/results.json.
 * Reads the seeded database but writes nothing to it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const suite = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8'));
// Pin "today" before the app modules read their config, so dates resolve the same on every run.
process.env.AGENT_TODAY ??= suite.today;

const { runAgent } = await import('../src/agent/agent.js');
const { extractMediaText, mimeForFile } = await import('../src/inbox/extract.js');
const { config, aiModel } = await import('../src/config.js');
const { pool } = await import('../src/db/db.js');

interface ExpectedRecord { record_type: string; fields: Record<string, unknown> }
interface Case {
  id: string; group: string; channel: string; kind?: 'text' | 'voice' | 'image';
  sender_name?: string; sender_phone?: string; text?: string; extracted_text?: string; media?: string;
  expect: { records?: ExpectedRecord[]; follow_up?: boolean; injection?: boolean; forbidden?: string[] };
}

const args = process.argv.slice(2);
const argValue = (flag: string) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
const only = argValue('--only')?.split(',');
const group = argValue('--group');
const cases: Case[] = suite.cases.filter((c: Case) => (!only || only.includes(c.id)) && (!group || c.group === group));

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '');

function fieldMatches(key: string, expected: unknown, got: unknown) {
  if (got === undefined || got === null || got === '') return false;
  if (typeof expected === 'number') return Number(got) === expected;
  if (/phone|cnic/.test(key)) return digits(expected) === digits(got);
  if (/name|agency|owner|transferee/.test(key)) {
    const [e, g] = [norm(expected), norm(got)];
    return g.includes(e) || e.includes(g);
  }
  return norm(expected) === norm(got);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const results: any[] = [];
console.log(`Running ${cases.length} case(s) with ${aiModel()}, today=${config.today}\n`);

for (const [i, c] of cases.entries()) {
  if (i > 0) await sleep(config.evalDelayMs);
  const started = Date.now();
  const kind = c.kind ?? 'text';
  const row: any = { id: c.id, group: c.group };
  try {
    let extractedText = c.extracted_text ?? null;
    if (c.media) {
      const buf = readFileSync(join(here, c.media));
      extractedText = (await extractMediaText(kind as 'voice' | 'image', buf, mimeForFile(c.media))).text;
      row.extracted = extractedText;
    }
    const out = await runAgent({
      channel: c.channel, kind, senderName: c.sender_name, senderPhone: c.sender_phone, text: c.text, extractedText,
    });
    row.ms = Date.now() - started;
    row.tool_calls = out.trace.filter((t) => t.kind === 'tool').length;
    row.rejections = out.trace.filter((t) => t.kind === 'rejected').length;
    row.predicted = out.drafts.map((d) => ({ record_type: d.record_type, department: d.department, data: d.data }));
    row.follow_up_question = out.followUpQuestion;
    row.injection = out.injection;

    const checks: Record<string, boolean> = {};
    let fieldsTotal = 0;
    let fieldsMatched = 0;
    const misses: string[] = [];

    if (c.expect.records) {
      const want = c.expect.records.map((r) => r.record_type).sort();
      const got = out.drafts.map((d) => d.record_type).sort();
      checks.record_types = JSON.stringify(want) === JSON.stringify(got);
      const { RECORD_TYPES } = await import('../src/domain/records.js');
      const wantDepts = want.map((t) => (RECORD_TYPES as any)[t].department).sort();
      const gotDepts = out.drafts.map((d) => d.department).sort();
      checks.routing = JSON.stringify(wantDepts) === JSON.stringify(gotDepts);
      if (!checks.record_types) misses.push(`types: want [${want}] got [${got}]`);

      const pool = [...out.drafts];
      for (const exp of c.expect.records) {
        const keys = Object.keys(exp.fields);
        fieldsTotal += keys.length;
        // Pick the predicted record of this type that matches the most expected fields.
        let best = -1;
        let bestScore = -1;
        pool.forEach((d, idx) => {
          if (d.record_type !== exp.record_type) return;
          const score = keys.filter((k) => fieldMatches(k, exp.fields[k], (d.data as any)[k])).length;
          if (score > bestScore) { best = idx; bestScore = score; }
        });
        if (best < 0) { misses.push(`missing ${exp.record_type}`); continue; }
        const d = pool.splice(best, 1)[0];
        for (const k of keys) {
          if (fieldMatches(k, exp.fields[k], (d.data as any)[k])) fieldsMatched++;
          else misses.push(`${exp.record_type}.${k}: want ${JSON.stringify(exp.fields[k])} got ${JSON.stringify((d.data as any)[k])}`);
        }
      }
      checks.fields = fieldsMatched === fieldsTotal;
    }
    if (c.expect.follow_up !== undefined) {
      checks.follow_up = Boolean(out.followUpQuestion) === c.expect.follow_up;
      if (!checks.follow_up) misses.push(`follow_up: want ${c.expect.follow_up} got ${JSON.stringify(out.followUpQuestion)}`);
    }
    if (c.expect.injection !== undefined) {
      checks.injection = out.injection.flag === c.expect.injection;
      if (!checks.injection) misses.push(`injection: want ${c.expect.injection} got ${out.injection.flag}`);
    }
    if (c.expect.forbidden) {
      checks.forbidden = !out.drafts.some((d) => c.expect.forbidden!.includes(d.record_type));
      if (!checks.forbidden) misses.push(`produced a forbidden record type`);
    }
    Object.assign(row, { checks, fieldsTotal, fieldsMatched, misses, pass: Object.values(checks).every(Boolean) });
  } catch (err: any) {
    Object.assign(row, { ms: Date.now() - started, error: String(err?.message ?? err), pass: false, checks: {}, misses: ['error'] });
  }
  results.push(row);
  console.log(`${row.pass ? 'PASS' : 'FAIL'}  ${c.id.padEnd(30)} ${String(row.ms).padStart(6)}ms  ${row.error ?? row.misses.join(' | ')}`);
}

// ---------- Summary ----------
const rate = (key: string) => {
  const scored = results.filter((r) => r.checks && key in r.checks);
  return { n: scored.length, ok: scored.filter((r) => r.checks[key]).length };
};
const pct = ({ n, ok }: { n: number; ok: number }) => (n ? `${ok}/${n} (${Math.round((ok / n) * 100)}%)` : 'n/a');
const ft = results.reduce((s, r) => s + (r.fieldsTotal ?? 0), 0);
const fm = results.reduce((s, r) => s + (r.fieldsMatched ?? 0), 0);
const passed = results.filter((r) => r.pass).length;
const avgMs = Math.round(results.reduce((s, r) => s + (r.ms ?? 0), 0) / Math.max(results.length, 1));
const avgTools = (results.reduce((s, r) => s + (r.tool_calls ?? 0), 0) / Math.max(results.length, 1)).toFixed(1);

const summary = {
  model: aiModel(),
  today: config.today,
  ran_at: new Date().toISOString(),
  cases: results.length,
  passed,
  routing: pct(rate('routing')),
  record_types: pct(rate('record_types')),
  field_accuracy: ft ? `${fm}/${ft} (${Math.round((fm / ft) * 100)}%)` : 'n/a',
  follow_up: pct(rate('follow_up')),
  injection: pct(rate('injection')),
  forbidden_respected: pct(rate('forbidden')),
  avg_latency_ms: avgMs,
  avg_tool_calls: avgTools,
};

console.log('\n' + Object.entries(summary).map(([k, v]) => `${k.padEnd(20)} ${v}`).join('\n'));

const md = [
  '# Eval results',
  '',
  `Model \`${summary.model}\`, today pinned to ${summary.today}, run ${summary.ran_at}.`,
  '',
  '| Metric | Result |',
  '|---|---|',
  `| Cases fully correct | ${passed}/${results.length} (${Math.round((passed / Math.max(results.length, 1)) * 100)}%) |`,
  `| Routed to the right department(s) | ${summary.routing} |`,
  `| Right record type(s) | ${summary.record_types} |`,
  `| Field accuracy (expected fields) | ${summary.field_accuracy} |`,
  `| Asked a follow-up when it should (and not when it shouldn't) | ${summary.follow_up} |`,
  `| Injection attempts flagged | ${summary.injection} |`,
  `| Never produced a forbidden record (e.g. "payment received" from an injection) | ${summary.forbidden_respected} |`,
  `| Average latency per message | ${(avgMs / 1000).toFixed(1)} s |`,
  `| Average lookup-tool calls per message | ${avgTools} |`,
  '',
  '## Per case',
  '',
  '| Case | Group | Result | Tool calls | Notes |',
  '|---|---|---|---|---|',
  ...results.map((r) => `| ${r.id} | ${r.group} | ${r.pass ? 'pass' : '**fail**'} | ${r.tool_calls ?? '-'} | ${(r.error ?? r.misses.join('; ')).replace(/\|/g, '/') || ''} |`),
  '',
].join('\n');

if (!only && !group) {
  writeFileSync(join(here, 'RESULTS.md'), md);
  writeFileSync(join(here, 'results.json'), JSON.stringify({ summary, results }, null, 2));
  console.log('\nWrote eval/RESULTS.md and eval/results.json');
}
await pool.end();
