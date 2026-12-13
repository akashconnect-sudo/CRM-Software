import { useEffect, useRef } from 'react';

export const LIVE_SYNC_EVENT = 'crm:live-refresh';
/** Soft poll cadence for floor-wide freshness (ms). */
export const LIVE_SYNC_INTERVAL_MS = 20000;

/**
 * Start a single tab-wide soft refresh broadcaster.
 * Returns a cleanup function. Safe to call once from Layout.
 */
export function startLiveSyncBroadcast(intervalMs = LIVE_SYNC_INTERVAL_MS) {
  const fire = () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    window.dispatchEvent(
      new CustomEvent(LIVE_SYNC_EVENT, { detail: { at: Date.now(), soft: true } })
    );
  };

  const id = window.setInterval(fire, Math.max(8000, intervalMs));
  const onVis = () => {
    if (!document.hidden) fire();
  };
  document.addEventListener('visibilitychange', onVis);

  return () => {
    window.clearInterval(id);
    document.removeEventListener('visibilitychange', onVis);
  };
}

/**
 * Subscribe a page/data loader to CRM-wide soft refresh ticks.
 * `onTick` should be soft/no-spinner when possible.
 */
export function useLiveSync(onTick, { enabled = true } = {}) {
  const cbRef = useRef(onTick);
  cbRef.current = onTick;

  useEffect(() => {
    if (!enabled) return undefined;
    const handler = (e) => {
      try {
        cbRef.current?.(e?.detail || { soft: true });
      } catch {
        /* ignore listener errors */
      }
    };
    window.addEventListener(LIVE_SYNC_EVENT, handler);
    return () => window.removeEventListener(LIVE_SYNC_EVENT, handler);
  }, [enabled]);
}
