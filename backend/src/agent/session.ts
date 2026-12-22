import { runLookupTool } from '../tools/lookup-tools.js';
import { validateSubmission, type Validation } from './submission.js';
import { MAX_REJECTIONS, type TraceStep } from './types.js';
import { SUBMIT } from './tool-schema.js';

const RETRY_HINT =
  'Not accepted. Fix these problems and call submit_result again. Fill a field only if the message or the tools give its value; ' +
  'if it is genuinely unknown, keep the record and ask for it in follow_up_question.';

function clip(value: unknown, max = 4000) {
  const json = JSON.stringify(value);
  return json.length > max ? { truncated: json.slice(0, max) } : value;
}

/** Provider-neutral state of one agent run: runs tool calls and judges submit_result. */
export class AgentSession {
  readonly trace: TraceStep[] = [];
  result: Validation | null = null;
  private rejections = 0;

  get done() {
    return this.result !== null;
  }

  /** Returns what to send back to the model, or null once a submission is accepted. */
  async call(name: string, args: unknown): Promise<Record<string, unknown> | null> {
    return name === SUBMIT ? this.submit(args) : this.lookup(name, args);
  }

  private submit(args: unknown) {
    const verdict = validateSubmission(args);
    this.trace.push({ kind: 'submit', args });
    if (verdict.ok || this.rejections >= MAX_REJECTIONS) {
      this.result = verdict;
      return null;
    }
    this.rejections++;
    this.trace.push({ kind: 'rejected', issues: verdict.issues });
    return { error: RETRY_HINT, issues: verdict.issues };
  }

  private async lookup(name: string, args: unknown) {
    const started = Date.now();
    let output: unknown;
    try {
      output = await runLookupTool(name, args);
    } catch (err: any) {
      output = { error: String(err?.message ?? err) };
    }
    this.trace.push({ kind: 'tool', name, args, result: clip(output), ms: Date.now() - started });
    return { output };
  }
}
