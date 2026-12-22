import { useMemo, useSyncExternalStore } from 'react';
import { USER_KEY } from '@/lib/session';
import type { User } from '@/lib/types';

const subscribe = (onChange: () => void) => {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
};

/** undefined while rendering on the server, null when signed out. */
export function useSessionUser(): User | null | undefined {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(USER_KEY),
    () => undefined,
  );
  return useMemo(() => (raw === undefined ? undefined : raw ? (JSON.parse(raw) as User) : null), [raw]);
}
