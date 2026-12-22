export interface User {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'staff';
  department: string | null;
}

export interface Check {
  level: 'ok' | 'warn' | 'error';
  text: string;
}

export interface Draft {
  id: number;
  message_id: number;
  department: string;
  record_type: string;
  data: Record<string, unknown>;
  summary: string | null;
  confidence: number | null;
  evidence: string[];
  checks: Check[];
  status: 'pending' | 'approved' | 'rejected' | 'superseded';
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
}

export interface TraceStep {
  kind: 'tool' | 'rejected' | 'submit';
  name?: string;
  args?: unknown;
  result?: unknown;
  issues?: string[];
  ms?: number;
}

export interface Message {
  id: number;
  channel: string;
  kind: 'text' | 'voice' | 'image';
  sender_name: string | null;
  sender_phone: string | null;
  body: string | null;
  media_mime: string | null;
  media_name: string | null;
  has_media: boolean;
  extracted_text: string | null;
  extraction: Record<string, unknown> | null;
  status: 'processing' | 'needs_info' | 'review' | 'done' | 'failed';
  follow_up_question: string | null;
  clarifications: { question: string; answer: string; by?: string; at?: string }[];
  summary: string | null;
  language: string | null;
  injection_flag: boolean;
  injection_note: string | null;
  error: string | null;
  created_at: string;
  trace: TraceStep[];
  drafts: Draft[];
}

export interface MessageListItem {
  id: number;
  channel: string;
  kind: 'text' | 'voice' | 'image';
  sender_name: string | null;
  sender_phone: string | null;
  status: Message['status'];
  summary: string | null;
  injection_flag: boolean;
  follow_up_question: string | null;
  created_at: string;
  preview: string;
  drafts: { id: number; department: string; record_type: string; status: Draft['status'] }[];
}

export interface FieldSpec {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'enum' | 'longtext';
  options?: string[];
  required: boolean;
  hint?: string;
}

export interface Meta {
  today: string;
  model: string;
  aiConfigured: boolean;
  recordTypes: Record<string, { department: string; label: string; description: string; fields: FieldSpec[] }>;
}

export interface ApprovedRecord {
  id: number;
  draft_id: number;
  message_id: number;
  department: string;
  record_type: string;
  data: Record<string, unknown>;
  approved_by_name: string;
  summary: string | null;
  created_at: string;
}

export interface DemoAccounts {
  password: string;
  users: { email: string; name: string; role: string; department: string | null }[];
}
