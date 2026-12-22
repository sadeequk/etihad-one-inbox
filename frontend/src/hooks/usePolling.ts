import { useEffect } from 'react';

/** Calls `fn` every `ms` while `active` is true. */
export function usePolling(fn: () => unknown, active: boolean, ms = 2500) {
  useEffect(() => {
    if (!active) return;
    const id = setInterval(fn, ms);
    return () => clearInterval(id);
  }, [fn, active, ms]);
}
