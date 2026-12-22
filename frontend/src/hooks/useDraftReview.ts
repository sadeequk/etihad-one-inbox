import { useState } from 'react';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { Check, Draft } from '@/lib/types';

type Action = 'save' | 'approve' | 'reject';

/** Local edit state for one draft plus the save / approve / reject calls. */
export function useDraftReview(draft: Draft, onChanged: () => void) {
  const [data, setData] = useState<Record<string, unknown>>(draft.data);
  const [checks, setChecks] = useState<Check[]>(draft.checks);
  const [busy, setBusy] = useState<Action | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [needsOverride, setNeedsOverride] = useState(false);

  const dirty = JSON.stringify(data) !== JSON.stringify(draft.data);

  function setField(key: string, raw: string, numeric: boolean) {
    // New values make the earlier failed-check result stale.
    setNeedsOverride(false);
    setErrors([]);
    setData((current) => {
      const next = { ...current };
      if (raw === '') delete next[key];
      else next[key] = numeric ? Number(raw.replace(/[,\s]/g, '')) : raw;
      return next;
    });
  }

  async function perform(action: Action, request: () => Promise<unknown>) {
    setBusy(action);
    setErrors([]);
    try {
      await request();
      onChanged();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.body?.checks) {
        setNeedsOverride(true);
        setChecks(err.body.checks);
      }
      const extra = err instanceof ApiError ? (err.body?.issues ?? []) : [];
      setErrors([errorMessage(err), ...extra]);
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    perform('save', async () => {
      const res = await api<Draft & { issues: string[] }>(`drafts/${draft.id}`, { method: 'PATCH', json: { data } });
      setChecks(res.checks);
      if (res.issues?.length) setErrors(res.issues);
    });

  const approve = (overrideReason?: string) =>
    perform('approve', () =>
      api(`drafts/${draft.id}/approve`, { method: 'POST', json: { data, override_reason: needsOverride ? overrideReason : undefined } }),
    );

  const reject = (note?: string) => perform('reject', () => api(`drafts/${draft.id}/reject`, { method: 'POST', json: { note: note || undefined } }));

  return { data, checks, busy, errors, needsOverride, dirty, setField, save, approve, reject };
}
