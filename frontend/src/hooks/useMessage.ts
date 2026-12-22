import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Message } from '@/lib/types';
import { usePolling } from './usePolling';

/** Loads one message, polls while the agent is reading it, and runs message-level actions. */
export function useMessage(id: number) {
  const [message, setMessage] = useState<Message | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const reload = useCallback(async () => {
    try {
      setMessage(await api<Message>(`messages/${id}`));
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    const id = setTimeout(reload, 0);
    return () => clearTimeout(id);
  }, [reload]);
  usePolling(reload, message?.status === 'processing', 2000);

  const run = async (action: 'reprocess' | 'close' | 'answer', body: unknown = {}) => {
    setBusy(action);
    try {
      setMessage(await api<Message>(`messages/${id}/${action}`, { method: 'POST', json: body }));
      setRevision((r) => r + 1);
      setError('');
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const refresh = async () => {
    await reload();
    setRevision((r) => r + 1);
  };

  return { message, error, busy, revision, run, refresh };
}
