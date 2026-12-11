import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(null);

let toastId = 0;

const SUCCESS_MS = 3000;
const ERROR_MS = 5000;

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

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (message, type = 'success') => {
      const id = ++toastId;
      setToasts((t) => [...t, { id, message, type }]);
      const ttl = type === 'error' ? ERROR_MS : SUCCESS_MS;
      window.setTimeout(() => dismiss(id), ttl);
      return id;
    },
    [dismiss]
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
