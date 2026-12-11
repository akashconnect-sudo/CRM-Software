import { useEffect, useId, useRef } from 'react';

/**
 * Shared destructive-action confirm. Esc / backdrop = cancel.
 * Focus lands on Cancel by default.
 */
export default function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Yes, continue',
  cancelLabel = 'Cancel',
  confirming = false,
  danger = true,
  onConfirm,
  onCancel,
}) {
  const titleId = useId();
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(() => cancelRef.current?.focus(), 0);
    const onKey = (e) => {
      if (e.key === 'Escape' && !confirming) onCancel?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, confirming, onCancel]);

  if (!open) return null;

  return (
    <div className="crm-confirm" role="presentation" data-testid="confirm-dialog">
      <button
        type="button"
        className="crm-confirm__backdrop"
        aria-label="Close dialog"
        disabled={confirming}
        onClick={() => !confirming && onCancel?.()}
      />
      <div
        className="crm-confirm__panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="confirm-panel"
      >
        <h3 id={titleId} className="crm-confirm__title" data-testid="confirm-title">
          {title}
        </h3>
        {typeof body === 'string' ? (
          <p className="crm-confirm__body" data-testid="confirm-body">
            {body}
          </p>
        ) : (
          <div className="crm-confirm__body" data-testid="confirm-body">
            {body}
          </div>
        )}
        <div className="crm-confirm__actions">
          <button
            ref={cancelRef}
            type="button"
            className="btn-secondary"
            data-testid="confirm-cancel"
            disabled={confirming}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={danger ? 'btn-danger' : 'btn-primary'}
            data-testid="confirm-ok"
            disabled={confirming}
            onClick={onConfirm}
          >
            {confirming ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
