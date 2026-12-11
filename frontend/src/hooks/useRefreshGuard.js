import { useCallback, useRef, useState } from 'react';

/**
 * Shared refresh guard for the whole CRM — ignores repeat clicks while busy
 * and rate-limits bursts so screens / toasts do not flood.
 */
export function useRefreshGuard({ cooldownMs = 1200 } = {}) {
  const [busy, setBusy] = useState(false);
  const lastAt = useRef(0);
  const inFlight = useRef(false);

  const run = useCallback(
    async (fn) => {
      const now = Date.now();
      if (inFlight.current || busy) return false;
      if (now - lastAt.current < cooldownMs) return false;
      inFlight.current = true;
      lastAt.current = now;
      setBusy(true);
      try {
        await fn();
        return true;
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [busy, cooldownMs]
  );

  return { busy, run };
}
