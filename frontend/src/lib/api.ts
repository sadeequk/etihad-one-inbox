import { session } from './session';
import type { Check } from './types';

export interface ApiErrorBody {
  message?: string | string[];
  checks?: Check[];
  issues?: string[];
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: ApiErrorBody | null,
  ) {
    super(message);
  }
}

type RequestOptions = RequestInit & { json?: unknown };

export async function api<T = unknown>(path: string, { json, ...init }: RequestOptions = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = session.token();
  if (token) headers.set('authorization', `Bearer ${token}`);

  let body = init.body;
  if (json !== undefined) {
    headers.set('content-type', 'application/json');
    body = JSON.stringify(json);
  }

  const res = await fetch(`/api/${path.replace(/^\//, '')}`, { ...init, headers, body });
  const data = parseBody(await res.text());

  if (res.status === 401 && !path.startsWith('auth/login')) {
    session.clear();
    window.location.replace('/login');
  }
  if (!res.ok) {
    const msg = data?.message;
    throw new ApiError(res.status, Array.isArray(msg) ? msg.join(', ') : (msg ?? `Request failed (${res.status})`), data);
  }
  return data as T;
}

function parseBody(text: string): (ApiErrorBody & Record<string, unknown>) | null {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

export const mediaUrl = (messageId: number) =>
  `/api/messages/${messageId}/media?token=${encodeURIComponent(session.token() ?? '')}`;

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : String(err));
