import { Link } from 'react-router-dom';
import { AI_ASSISTANT_NAME } from '../../constants/modularPricing';

const UNLOCK_TO = '/settings?unlock=ai#plan-pex-ai';

export default function PexAiUnlockModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div
      className="pex-ai-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pex-ai-unlock-title"
      onClick={onClose}
    >
      <div className="pex-ai-modal__card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="pex-ai-modal__close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>

        <div className="pex-ai-modal__avatar" aria-hidden="true">
          <svg className="pex-ai-modal__face" viewBox="0 0 32 32">
            <circle cx="16" cy="16" r="14" className="pex-ai-modal__skin" />
            <ellipse cx="11" cy="14" rx="3.2" ry="3.6" className="pex-ai-modal__eye-white" />
            <ellipse cx="21" cy="14" rx="3.2" ry="3.6" className="pex-ai-modal__eye-white" />
            <circle cx="11" cy="14" r="1.45" className="pex-ai-modal__pupil" />
            <circle cx="21" cy="14" r="1.45" className="pex-ai-modal__pupil" />
            <path
              d="M12.5 21.5c1.4 1.2 5.6 1.2 7 0"
              className="pex-ai-modal__smile"
              fill="none"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          <span className="pex-ai-modal__lock">
            <span className="pex-ai-modal__shackle" />
            <span className="pex-ai-modal__bolt" />
          </span>
        </div>

        <p className="pex-ai-modal__eyebrow">Workspace add on</p>
        <h2 id="pex-ai-unlock-title" className="pex-ai-modal__title">
          Unlock {AI_ASSISTANT_NAME}
        </h2>
        <p className="pex-ai-modal__body">
          A private desk assistant that already knows your company records. Super Admin turns it
          on once and every seat can use it right away.
        </p>
        <div className="pex-ai-modal__actions">
          <Link
            to={UNLOCK_TO}
            className="btn-primary font-bold no-underline pex-ai-modal__cta"
            onClick={onClose}
          >
            View plan and unlock
          </Link>
          <button type="button" className="pex-ai-modal__ghost" onClick={onClose}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
