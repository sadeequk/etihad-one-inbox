import { z } from 'zod';
import { RECORD_TYPES, RECORD_TYPE_KEYS, validateRecord, type RecordType } from '../domain/records.js';
import type { DraftOut } from './types.js';

const SubmitSchema = z.object({
  summary: z.string().default(''),
  language: z.string().default('english'),
  records: z
    .array(
      z.object({
        record_type: z.string(),
        department: z.string().optional(),
        summary: z.string().default(''),
        confidence: z.coerce.number().min(0).max(1).catch(0.5),
        fields: z.record(z.string(), z.unknown()).default({}),
        evidence: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  follow_up_question: z.string().default(''),
  missing_info: z.array(z.string()).default([]),
  injection_detected: z.boolean().default(false),
  injection_note: z.string().default(''),
});

export type Submission = z.infer<typeof SubmitSchema>;
export type UncheckedDraft = Omit<DraftOut, 'checks'>;

export type Validation =
  | { ok: true; submission: Submission; drafts: UncheckedDraft[] }
  | { ok: false; issues: string[]; submission?: Submission; drafts?: UncheckedDraft[] };

const isRecordType = (t: string): t is RecordType => (RECORD_TYPE_KEYS as string[]).includes(t);

export function validateSubmission(args: unknown): Validation {
  const parsed = SubmitSchema.safeParse(args);
  if (!parsed.success) {
    return { ok: false, issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  }

  const submission = parsed.data;
  const issues: string[] = [];
  const drafts: UncheckedDraft[] = [];

  submission.records.forEach((rec, i) => {
    if (!isRecordType(rec.record_type)) {
      issues.push(`records[${i}]: unknown record_type "${rec.record_type}"`);
      return;
    }
    const { data, issues: fieldIssues } = validateRecord(rec.record_type, rec.fields);
    drafts.push({
      department: RECORD_TYPES[rec.record_type].department,
      record_type: rec.record_type,
      summary: rec.summary,
      confidence: rec.confidence,
      data,
      evidence: rec.evidence,
      issues: fieldIssues,
    });
    fieldIssues.forEach((issue) => issues.push(`records[${i}] (${rec.record_type}) ${issue}`));
  });

  // Gaps are fine as long as the agent is asking the sender to fill them.
  const asking = submission.follow_up_question.trim() !== '';
  if (issues.length && !asking) return { ok: false, issues, submission, drafts };
  return { ok: true, submission, drafts };
}
