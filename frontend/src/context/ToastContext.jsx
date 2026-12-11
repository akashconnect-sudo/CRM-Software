import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(null);

let toastId = 0;

const SUCCESS_MS = 3000;
const ERROR_MS = 5000;
/** Never stack more than this — oldest drops as new ones arrive. */
const MAX_TOASTS = 3;
/** Same message within this window reuses the visible toast (no screen flood). */
const DEDUPE_MS = 1800;

function SuccessIcon() {
  return (
    <span className="crm-toast__icon crm-toast__icon--success" aria-hidden="true">
      <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
          clipRule="evenodd"
        />
      </svg>
    </span>
  );
}

function ErrorIcon() {
  return (
    <span className="crm-toast__icon crm-toast__icon--error" aria-hidden="true">
      <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
          clipRule="evenodd"
        />
      </svg>
    </span>
  );
}

function normalizeMsg(message) {
  return String(message || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const lastPushRef = useRef(new Map()); // key -> { id, at }

  const clearTimer = useCallback((id) => {
    const t = timersRef.current.get(id);
    if (t) {
      window.clearTimeout(t);
      timersRef.current.delete(id);
    }
  }, []);

  const dismiss = useCallback(
    (id) => {
      clearTimer(id);
      setToasts((t) => t.filter((x) => x.id !== id));
      for (const [key, meta] of lastPushRef.current.entries()) {
        if (meta.id === id) lastPushRef.current.delete(key);
      }
    },
    [clearTimer]
  );

  const scheduleDismiss = useCallback(
    (id, type) => {
      clearTimer(id);
      const ttl = type === 'error' ? ERROR_MS : SUCCESS_MS;
      const handle = window.setTimeout(() => dismiss(id), ttl);
      timersRef.current.set(id, handle);
    },
    [clearTimer, dismiss]
  );

  const push = useCallback(
    (message, type = 'success') => {
      const text = String(message || '').trim();
      if (!text) return null;

      const kind = type === 'error' ? 'error' : 'success';
      const key = `${kind}:${normalizeMsg(text)}`;
      const now = Date.now();
      const recent = lastPushRef.current.get(key);

      // Same toast again quickly → refresh timer, do not add another card.
      if (recent && now - recent.at < DEDUPE_MS) {
        scheduleDismiss(recent.id, kind);
        lastPushRef.current.set(key, { id: recent.id, at: now });
        setToasts((list) => {
          const idx = list.findIndex((x) => x.id === recent.id);
          if (idx < 0) return list;
          const next = [...list];
          const [item] = next.splice(idx, 1);
          next.push({ ...item, message: text, type: kind });
          return next.slice(-MAX_TOASTS);
        });
        return recent.id;
      }

      const id = ++toastId;
      lastPushRef.current.set(key, { id, at: now });

      setToasts((list) => {
        const next = [...list, { id, message: text, type: kind }];
        // Cap at 3: drop oldest one-by-one as new arrive.
        while (next.length > MAX_TOASTS) {
          const dropped = next.shift();
          if (dropped) clearTimer(dropped.id);
        }
        return next;
      });

      scheduleDismiss(id, kind);
      return id;
    },
    [clearTimer, scheduleDismiss]
  );

  const success = useCallback((msg) => push(msg, 'success'), [push]);
  const error = useCallback((msg) => push(msg, 'error'), [push]);

  return (
    <ToastContext.Provider value={{ success, error, dismiss, push }}>
      {children}
      <div className="crm-toast-stack" aria-live="polite" aria-relevant="additions">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            data-testid={`toast-${t.type === 'error' ? 'error' : 'success'}`}
            className={`crm-toast crm-toast--${t.type === 'error' ? 'error' : 'success'}`}
          >
            {t.type === 'error' ? <ErrorIcon /> : <SuccessIcon />}
            <p className="crm-toast__msg" data-testid="toast-message">
              {t.message}
            </p>
            <button
              type="button"
              className="crm-toast__close"
              aria-label="Dismiss"
              onClick={() => dismiss(t.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};
