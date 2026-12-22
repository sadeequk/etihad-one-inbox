import type { Department, RecordType } from '../domain/records.js';
import type { Check } from './checks.js';

export interface AgentInput {
  channel: string;
  kind: 'text' | 'voice' | 'image';
  senderName?: string | null;
  senderPhone?: string | null;
  text?: string | null;
  extractedText?: string | null;
  clarifications?: { question: string; answer: string }[];
  messageId?: number;
}

export interface DraftOut {
  department: Department;
  record_type: RecordType;
  summary: string;
  confidence: number;
  data: Record<string, unknown>;
  evidence: string[];
  issues: string[];
  checks: Check[];
}

export type TraceStep =
  | { kind: 'tool'; name: string; args: unknown; result: unknown; ms: number }
  | { kind: 'rejected'; issues: string[] }
  | { kind: 'submit'; args: unknown };

export interface AgentResult {
  summary: string;
  language: string;
  followUpQuestion: string | null;
  missingInfo: string[];
  drafts: DraftOut[];
  injection: { flag: boolean; notes: string[] };
  trace: TraceStep[];
  model: string;
}

export const MAX_STEPS = 8;
export const MAX_REJECTIONS = 2;
