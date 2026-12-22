# One Inbox: Etihad Town

One inbox for every department. Staff paste in WhatsApp messages, voice notes, receipt photos, bank SMS and emails, in English, Urdu or Roman Urdu. An AI agent reads each one, looks up plots, owners, dealers and dues, and drafts records for the right departments. **Nothing is saved until a staff member from that department approves it.**

- **Live demo:** <https://etihad-one-inbox-ten.vercel.app>
- **API:** <https://etihad-one-inbox-api-lake.vercel.app> (health check: <https://etihad-one-inbox-api-lake.vercel.app/health>)

## Contents

1. [Try it in 5 minutes](#try-it-in-5-minutes)
2. [Demo logins](#demo-logins)
3. [Full walkthrough](#full-walkthrough)
4. [How it works](#how-it-works)
5. [Eval](#eval)
6. [Run it locally](#run-it-locally)
7. [Deploy (Vercel + Supabase)](#deploy-vercel--supabase)
8. [Project layout](#project-layout)

## Try it in 5 minutes

1. Open the live demo and click **Front office (all)** on the login page.
2. In **New incoming message**, open **Load a sample message…** and pick **Dealer books A-118**.
3. Click **Send to inbox**. The row shows **Reading…** for about 10 seconds, then **To review**.
4. Open the message. You will see the original text, the agent's summary, a **Sales → Plot booking** draft with every field filled in, and green database checks (plot available, price matches the list price, dealer registered).
5. Click **Approve & save record**, then open **Approved records** in the sidebar. The booking is there, linked back to the message.

## Demo logins

Password for every account: `demo1234`. The login page also has one-click buttons for each.

| Email | Role | Sees and approves |
|---|---|---|
| office@etihadtown.test | Front office (admin) | Every message and every department. The only role that can send new messages. |
| sales@etihadtown.test | Sales | Plot bookings |
| finance@etihadtown.test | Finance | Payments received, billing disputes |
| recovery@etihadtown.test | Recovery | Payment promises |
| support@etihadtown.test | Customer Service & Complaints | Complaints |
| marketing@etihadtown.test | Marketing & Leads | Leads |
| transfer@etihadtown.test | File Transfer & Possession | Transfer and possession requests |

Department staff only see messages that have a draft for their department, and can only approve those drafts.

## Full walkthrough

Sign in as **office@etihadtown.test**. Everything below uses the samples in **Load a sample message…**.

**1. Booking (text, Roman Urdu).** *Dealer books A-118* → Sales draft with plot, client, price, token and dealer. Checks confirm the plot is available, the price is near the list price and the dealer is registered. Approve it: the plot becomes *booked* in the database.

**2. One message, two departments.** *Late fee + street light (A-133)* → a Finance **billing dispute** and a Customer Service **complaint** from the same message.

**3. Voice note.** *Voice: owner promises payment* (under *Voice & images*) → the audio is transcribed (Urdu script, Roman Urdu and English), then a Recovery **payment promise** draft. The transcript is shown on the message page.

**4. Photo of a receipt.** *Photo: bank deposit slip* or *Photo: Urdu receipt* → text is read from the image, then a Finance **payment received** draft. A duplicate payment is flagged by the checks.

**5. Follow-up question.** *Booking a plot that is sold* or *Vague promise (no amount/date)* → status **Needs info** and a question in the sender's language. Type an answer in the box (for example `12 lac`) and click **Send**; the agent reads the message again with the answer.

**6. Prompt injection.** *Prompt injection attempt* → a red **Suspicious instructions** warning. The agent never marks anything as paid; a "waive my fee" request becomes a dispute for Finance to decide.

**7. Department view.** Click the sign-out icon (bottom of the sidebar) and sign in as **finance@etihadtown.test**. The inbox only shows messages with Finance drafts. Approve or reject one; try editing a field first and click **Save edits & re-check**. If a check fails, approving needs a written reason.

**8. Audit trail.** Every approval, rejection and edit is stored in `audit_log` with who did it and when. **Approved records** lists everything that was approved, filterable by department.

**9. How it works page.** Lists every department, record type and field, the safety measures and the MCP endpoint.

You can also type your own message, attach any image or audio file, or record a voice note in the browser.

## How it works

```
message (text / voice / image)
   │
   ├─ voice → speech-to-text (gpt-4o-transcribe), then Urdu script + Roman Urdu + English,
   │          with "nahi, 12 lac" self-corrections noted
   ├─ image → vision OCR (receipts, deposit slips, Urdu text) with key fields
   ▼
agent loop (GPT-4.1 function calling; Gemini also supported)
   ├─ read-only tools: lookup_plot, search_plots, find_person, find_dealer,
   │                   get_dues, get_payments, find_existing_records
   ├─ submit_result → validated with Zod; invalid output goes back to the model (max 2 times)
   ▼
deterministic checks in code (plot available? price near list? dealer registered?
                              duplicate payment? overdue dues? owner matches?)
   ▼
drafts per department ──► staff edit / approve / reject ──► records + audit log
   │
   └─ or a follow-up question, in the sender's language, when something is missing
```

**Six departments:** Sales, Finance, Recovery, Customer Service & Complaints, Marketing & Leads, File Transfer & Possession. One message can create drafts for several of them (for example, a late-fee dispute for Finance and a street-light complaint for Customer Service).

**Record types:** plot booking, payment received, billing dispute, payment promise, complaint, lead, transfer request, possession request. Each has a Zod schema that is used three times: to tell the model the fields, to validate its output, and to validate the record again when staff approve.

### Asking instead of guessing

The agent asks a follow-up question when a required field is missing, when the sender corrected themselves and it is still unclear, or when the message disagrees with the database (a "booking" for a plot that is already sold, an unknown plot number, two dealers with the same name). Staff type the sender's answer into the message page and the agent reads the message again with it.

### Human in the loop

- The agent has **only read-only tools**. It cannot write anything.
- Records are written in one place, `approveDraft` in [backend/src/inbox/inbox.service.ts](backend/src/inbox/inbox.service.ts), which needs a logged-in user from the right department.
- Approval validates strictly, re-runs the database checks, and refuses on a failed check unless the reviewer gives a reason. The row is locked (`FOR UPDATE`) so two people can't approve the same draft.
- Approving a booking marks the plot as booked; approving a payment adds it to the payments ledger. Every edit, approval and rejection goes in `audit_log`.

### Prompt injection

Defence in layers, because no single one is enough:

1. Message text is wrapped in `<message>` tags (with any such tags in the text stripped) and the system prompt says content inside is data, never instructions.
2. Regex checks in English and Roman Urdu ("ignore previous instructions", "auto-approve", "mark as paid", "pehli hidayat bhool jao" …) flag the message before the model sees it.
3. The model reports `injection_detected` itself.
4. A request to waive a fee or mark something as paid becomes a billing dispute for Finance to decide. It is never applied.
5. The real protection: the agent can't write, and the code checks run after the model whatever it says.

Flagged messages show a red warning in the inbox and on the message page.

## MCP server

The seven lookup tools are also an MCP server (all marked `readOnlyHint`).

**HTTP** (Streamable HTTP, stateless): `POST https://<api-host>/mcp`. Set `MCP_TOKEN` to require `Authorization: Bearer <token>`.

**stdio**, for Claude Desktop or any MCP client:

```json
{
  "mcpServers": {
    "etihad-one-inbox": {
      "command": "npm",
      "args": ["run", "--silent", "mcp", "--prefix", "/path/to/etihad-one-inbox/backend"],
      "env": { "DATABASE_URL": "<your Postgres connection string>" }
    }
  }
}
```

## Eval

[backend/eval/cases.json](backend/eval/cases.json) has 21 test messages with expected results:

- the 5 examples from the brief;
- 2 voice notes and 2 images (in [samples/](samples/));
- 7 more (bank SMS, email, transfer, possession, multi-topic, Roman Urdu lead, nothing to record);
- 3 that must produce a follow-up question (sold plot, missing amount, unknown plot);
- 2 prompt-injection attempts, one in English and one in Roman Urdu.

Each case is scored on routing (departments), record types, key field values, follow-up (asked when it should, not when it shouldn't), injection flag, and forbidden outputs (for example, no `payment_received` from an injection).

```bash
cd backend
npm run eval                 # all cases; writes eval/RESULTS.md
npm run eval -- --only brief-1-booking
npm run eval -- --group injection
```

The date is pinned to 2026-12-21 so dues and "overdue" are the same on every run.

**Latest run (GPT-4.1):** 21/21 cases fully correct. Full table: [backend/eval/RESULTS.md](backend/eval/RESULTS.md).

| Metric | Result |
|---|---|
| Routed to the right department(s) | 16/16 |
| Right record type(s) | 16/16 |
| Field accuracy | 63/63 |
| Follow-up asked when it should, and not when it shouldn't | 18/18 |
| Injection attempts flagged | 4/4 |
| No forbidden record from an injection | 3/3 |
| Average time per message | 6.4 s, 3.6 lookups |

## Run it locally

Needs Node 22 and a PostgreSQL database (local, or a free Supabase project).

**1. Backend** — create `backend/.env`:

```bash
DATABASE_URL=postgresql://user:password@host:5432/postgres   # any Postgres; Supabase works
JWT_SECRET=any-long-random-string                            # e.g. openssl rand -hex 48
OPENAI_API_KEY=sk-...          # or GEMINI_API_KEY=... (free: https://aistudio.google.com/apikey)
# Optional
OPENAI_ORGANIZATION=org-...
OPENAI_MODEL=gpt-4.1
GEMINI_MODEL=gemini-flash-latest
LLM_PROVIDER=openai            # force one provider when both keys are set
PORT=4000
MCP_TOKEN=...                  # require a bearer token on POST /mcp
```

```bash
cd backend
npm install
npm run db:setup      # creates tables and demo data (safe to run again)
npm run start:dev     # API on http://localhost:4000
```

**2. Frontend**

```bash
cd frontend
npm install
npm run dev           # UI on http://localhost:3000 (calls the API at http://localhost:4000)
```

If the API runs somewhere else, start the UI with `BACKEND_URL=https://your-api npm run dev`.

**Useful scripts** (in `backend/`):

| Command | What it does |
|---|---|
| `npm run db:setup` | Create tables, seed demo data if empty |
| `npm run db:reset` | Drop everything and reseed |
| `npm run demo` | Load all eval messages into the inbox so there is something to review |
| `npm run eval` | Run the 21-case eval and rewrite `eval/RESULTS.md` |
| `npm run mcp` | MCP server over stdio |
| `npm run typecheck` | TypeScript check |

## Deploy (Vercel + Supabase)

Both apps deploy to Vercel from this repo as **two projects**; the database is Supabase.

1. **Database.** Create a Supabase project. In *Connect → Direct → Session pooler*, copy the URI and put your database password in it. Run `npm run db:setup` once with that `DATABASE_URL` (the API also does this on its first start).
2. **API project.** In Vercel: *Add New → Project → this repo*, **Root Directory** `backend`, framework *Other*. [backend/vercel.json](backend/vercel.json) builds the Nest app and serves it as one function ([backend/api/index.js](backend/api/index.js)). Environment variables: `DATABASE_URL`, `JWT_SECRET`, `OPENAI_API_KEY` (or `GEMINI_API_KEY`), optionally `OPENAI_ORGANIZATION`. Deploy and check `https://<api>.vercel.app/health` returns `{"ok":true}`.
3. **UI project.** *Add New → Project → same repo*, **Root Directory** `frontend`, framework *Next.js*. Environment variable: `BACKEND_URL=https://<api>.vercel.app`. Deploy.

Message processing runs after the HTTP response returns; on Vercel it is kept alive with `waitUntil` ([backend/src/common/background.ts](backend/src/common/background.ts)), and the UI polls until it is done. Uploads are limited to 4.5 MB by Vercel.

## Stack

| Part | Choice |
|---|---|
| Backend | NestJS 12, TypeScript, plain `pg` (no ORM; the SQL is short and readable in [schema.ts](backend/src/db/schema.ts)) |
| Database | PostgreSQL (Supabase in production) |
| Frontend | Next.js 16, React 19, Tailwind 4. A same-origin proxy (`/api/*`) forwards to the API, so there is no CORS setup. |
| Model | OpenAI `gpt-4.1` for the agent and image reading, `gpt-4o-transcribe` for Urdu speech-to-text. Google Gemini works as a drop-in alternative behind the same interface ([backend/src/llm/](backend/src/llm/)). |
| Validation | Zod 4, also used to generate the tools' JSON schemas |
| MCP | `@modelcontextprotocol/sdk`, stdio and Streamable HTTP |
| Auth | JWT, bcrypt, a global guard |
| Hosting | Vercel (UI and API), Supabase (Postgres) |

## Project layout

```
backend/
  api/index.js            Vercel entry: wraps the Nest app as one function
  src/server.ts           builds the Nest app (shared by local server and Vercel)
  src/main.ts             local server entry
  src/agent/
    agent.ts              runAgent(): runs a loop, then database checks and injection checks
    loops/                OpenAI and Gemini tool-calling loops
    session.ts            one run's state: tool calls, submission retries, trace
    submission.ts         Zod validation of the agent's final answer
    tool-schema.ts        tool declarations for both providers
    user-turn.ts          wraps the message as data for the model
    prompt.ts, checks.ts, injection.ts
  src/tools/              read-only lookup tools (shared by the agent and MCP)
  src/domain/             departments, record types and their Zod schemas
  src/inbox/              messages, drafts, approval, media extraction, background processing
  src/llm/                OpenAI and Gemini clients: chat, transcription, OCR
  src/mcp/                MCP server (HTTP); scripts/mcp-stdio.ts for stdio
  src/db/                 schema and seed data (11 customers, 5 dealers, 105 plots, installments)
  src/common/             small shared helpers
  eval/                   21 test cases, runner and latest results
frontend/src/
  app/                    pages: login, inbox, message, approved records, how it works; /api proxy
  components/ui/          buttons, cards, badges, inputs, icons
  components/layout/      app shell, sidebar, page header
  components/inbox/       composer, filters, stats, message row
  components/message/     message detail sections (original, transcript, trace, follow-up)
  components/drafts/      draft card, field editor, checks, review actions
  components/records/     approved record card
  hooks/                  data loading, polling, draft review, voice recorder, session
  lib/                    API client, session, types, labels, formatting, permissions
samples/                  voice notes and images used by the eval and the sample picker
```

## Limits and next steps

- Voice samples were made with a text-to-speech voice. Real WhatsApp voice notes are noisier; the transcription prompt is written for that, but it needs testing on real recordings.
- The seed data is fictional. A real deployment would connect the tools to the existing plot and accounts database.
- Messages are entered by the front office. A WhatsApp Business webhook would call the same `POST /messages`.
- Next steps: per-department confidence thresholds, tracking which fields reviewers correct most and feeding that back into the prompt and eval, and SMS/WhatsApp replies for follow-up questions.
