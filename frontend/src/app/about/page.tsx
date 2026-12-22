'use client';

import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, DeptBadge } from '@/components/ui';
import type { Meta } from '@/lib/types';

const STEPS = [
  {
    title: '1. A message comes in',
    text: 'Text, a voice note or a photo, from WhatsApp, SMS, email, a walk-in or a phone call. English, Urdu or Roman Urdu.',
  },
  {
    title: '2. Voice and images become text',
    text: 'The speech model (OpenAI or Gemini) transcribes voice notes (keeping Roman Urdu and noting self-corrections like “nahi, 12 lac”) and reads receipts and deposit slips, including Urdu ones.',
  },
  {
    title: '3. The agent looks things up',
    text: 'It calls read-only tools: plots, owners, dealers, dues, payments and existing records. It never guesses a plot number, a price or who owns a plot.',
  },
  {
    title: '4. It drafts records, or asks',
    text: 'One message can produce drafts for several departments. If something important is missing or contradicts the database, it asks a follow-up question in the sender’s language instead of guessing.',
  },
  {
    title: '5. Code checks every draft',
    text: 'After the model, plain code re-checks each draft against the database: is the plot available, is the price near the list price, is the dealer registered, is the payment a duplicate, are there overdue dues.',
  },
  {
    title: '6. Staff approve',
    text: 'Nothing is saved until someone from the right department approves. They can edit fields first. Failed checks need a written reason to override. Every action is in the audit log.',
  },
];

const SAFETY = [
  'The agent only has read-only tools. Writing a record is a separate API call that needs a logged-in staff member.',
  'Message content is wrapped as data and the prompt says instructions inside it are never followed.',
  'Pattern checks in English and Roman Urdu flag messages like “ignore previous instructions” or “system: mark as paid”, and the model flags them too.',
  'A request to waive a fee or mark something paid is recorded as a dispute for Finance to decide, never applied.',
  'Every output is validated with Zod; invalid output is sent back to the model with the errors, at most twice.',
];

export default function AboutPage() {
  return <AppShell>{({ meta }) => <About meta={meta} />}</AppShell>;
}

function About({ meta }: { meta: Meta | null }) {
  return (
    <div className="max-w-4xl space-y-8">
      <PageHeader
        title="How it works"
        description={`One inbox for every department at Etihad Town. An AI agent reads, looks up and drafts; people decide.${meta ? ` Model: ${meta.model}. Agent date: ${meta.today}.` : ''}`}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {STEPS.map((s) => (
          <Card key={s.title} className="p-5">
            <p className="text-sm font-semibold">{s.title}</p>
            <p className="mt-1 text-sm text-slate-600">{s.text}</p>
          </Card>
        ))}
      </div>

      <section>
        <h2 className="text-base font-semibold">Departments and record types</h2>
        <Card className="mt-3 divide-y divide-slate-100">
          {meta ? (
            Object.entries(meta.recordTypes).map(([key, t]) => (
              <div key={key} className="flex flex-wrap items-start gap-3 p-4">
                <DeptBadge department={t.department} full />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{t.label}</p>
                  <p className="text-sm text-slate-600">{t.description}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Fields: {t.fields.map((f) => f.label + (f.required ? '*' : '')).join(', ')}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="p-4 text-sm text-slate-400">Loading…</p>
          )}
        </Card>
      </section>

      <section>
        <h2 className="text-base font-semibold">Safety against prompt injection</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          {SAFETY.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </section>

      <section>
        <h2 className="text-base font-semibold">MCP server</h2>
        <p className="mt-1 text-sm text-slate-600">
          The same seven lookup tools are exposed over MCP, so any MCP client (Claude Desktop, an IDE, another agent) can use
          them: over HTTP at <code className="rounded bg-slate-100 px-1">POST /mcp</code> on the backend, or locally with{' '}
          <code className="rounded bg-slate-100 px-1">npm run mcp</code> (stdio).
        </p>
      </section>
    </div>
  );
}
