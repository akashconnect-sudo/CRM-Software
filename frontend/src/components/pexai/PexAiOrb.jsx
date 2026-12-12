import { useEffect, useRef, useState } from 'react';
import { AI_ASSISTANT_NAME } from '../../constants/modularPricing';

/**
 * Compact topbar logo — pupils track the pointer.
 */
export default function PexAiOrb({ locked = false, active = false, onClick }) {
  const rootRef = useRef(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e) => {
      const el = rootRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = (e.clientX - cx) / Math.max(r.width, 1);
      const dy = (e.clientY - cy) / Math.max(r.height, 1);
      setGaze({
        x: Math.max(-1, Math.min(1, dx)) * 2.2,
        y: Math.max(-1, Math.min(1, dy)) * 1.8,
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <button
      ref={rootRef}
      type="button"
      className={`pex-ai-orb${locked ? ' is-locked' : ''}${active ? ' is-active' : ''}`}
      onClick={onClick}
      title={locked ? `Unlock ${AI_ASSISTANT_NAME}` : `Open ${AI_ASSISTANT_NAME}`}
      aria-label={locked ? `${AI_ASSISTANT_NAME} locked` : AI_ASSISTANT_NAME}
      aria-haspopup={locked ? 'dialog' : 'dialog'}
      aria-expanded={active}
    >
      <svg className="pex-ai-orb__face" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="14" className="pex-ai-orb__skin" />
        <ellipse cx="11" cy="14" rx="3.2" ry="3.6" className="pex-ai-orb__eye-white" />
        <ellipse cx="21" cy="14" rx="3.2" ry="3.6" className="pex-ai-orb__eye-white" />
        <circle
          cx={11 + gaze.x}
          cy={14 + gaze.y}
          r="1.45"
          className="pex-ai-orb__pupil"
        />
        <circle
          cx={21 + gaze.x}
          cy={14 + gaze.y}
          r="1.45"
          className="pex-ai-orb__pupil"
        />
        <path
          d="M12.5 21.5c1.4 1.2 5.6 1.2 7 0"
          className="pex-ai-orb__smile"
          fill="none"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
      {locked ? (
        <span className="pex-ai-orb__lock" aria-hidden="true">
          <span className="pex-ai-orb__shackle" />
          <span className="pex-ai-orb__bolt" />
        </span>
      ) : (
        <span className="pex-ai-orb__pulse" aria-hidden="true" />
      )}
    </button>
  );
}
