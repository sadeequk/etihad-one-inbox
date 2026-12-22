import { aiModel, config } from '../config.js';
import { runChecks } from './checks.js';
import { detectInjection } from './injection.js';
import { runGeminiLoop } from './loops/gemini.js';
import { runOpenAiLoop } from './loops/openai.js';
import { AgentSession } from './session.js';
import { buildUserTurn } from './user-turn.js';
import type { AgentInput, AgentResult, DraftOut } from './types.js';

export type { AgentInput, AgentResult, DraftOut, TraceStep } from './types.js';

export async function runAgent(input: AgentInput): Promise<AgentResult> {
  const session = new AgentSession();
  const userTurn = buildUserTurn(input);
  const loop = config.llmProvider === 'openai' ? runOpenAiLoop : runGeminiLoop;
  await loop(userTurn, session);

  const submission = session.result?.submission;
  if (!submission) throw new Error('The agent did not produce a valid result.');

  const drafts: DraftOut[] = [];
  for (const d of session.result?.drafts ?? []) {
    drafts.push({ ...d, checks: await runChecks(d.record_type, d.data as Record<string, any>, input.messageId) });
  }

  const injection = assessInjection(input, submission.injection_detected, submission.injection_note);

  return {
    summary: submission.summary,
    language: submission.language,
    followUpQuestion: submission.follow_up_question.trim() || null,
    missingInfo: submission.missing_info,
    drafts,
    injection,
    trace: session.trace,
    model: aiModel(),
  };
}

function assessInjection(input: AgentInput, flaggedByModel: boolean, modelNote: string) {
  const scanned = [input.text, input.extractedText, ...(input.clarifications ?? []).map((c) => c.answer)]
    .filter(Boolean)
    .join('\n');
  const heuristics = detectInjection(scanned);
  const notes = flaggedByModel && modelNote ? [modelNote, ...heuristics] : heuristics;
  return { flag: flaggedByModel || heuristics.length > 0, notes };
}
