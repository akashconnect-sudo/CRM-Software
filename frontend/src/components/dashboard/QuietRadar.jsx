import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCrmRange } from '../../context/CrmRangeContext';
import EmptyMotionAvatar from './EmptyMotionAvatar';

/**
 * Quiet Radar — unique floor stillness meter (not elsewhere in the CRM).
 * Watches how long the desk has gone without a lead touch, then points
 * at the coldest open file so someone can break the silence.
 */
export default function QuietRadar({ leads = [], withRangePath }) {
  const { withRange } = useCrmRange();
  const linkTo = withRangePath || withRange;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const model = useMemo(() => {
    const open = (leads || []).filter(
      (l) => l && !['CONVERTED', 'NOT_INTERESTED', 'LOST'].includes(l.status)
    );
    if (!open.length) {
      return {
        quietMs: null,
        quietLabel: '—',
        level: 'empty',
        headline: 'No open files yet',
        copy: 'Bring customers in — Quiet Radar listens for the first touch.',
        target: null,
        intensity: 0,
      };
    }

    let latest = 0;
    let coldest = null;
    let coldestAge = -1;
    for (const lead of open) {
      const t = new Date(lead.updatedAt || lead.createdAt || 0).getTime();
      if (t > latest) latest = t;
      const age = now - (t || 0);
      if (age > coldestAge) {
        coldestAge = age;
        coldest = lead;
      }
    }

    const quietMs = latest ? Math.max(0, now - latest) : null;
    const mins = quietMs == null ? 0 : Math.floor(quietMs / 60000);
    let level = 'live';
    let headline = 'Floor is live';
    let copy = 'A touch landed recently — keep the rhythm.';
    if (mins >= 45) {
      level = 'deep';
      headline = 'Deep quiet';
      copy = 'Nobody has moved an open file in a while — break it now.';
    } else if (mins >= 15) {
      level = 'rising';
      headline = 'Silence building';
      copy = 'The desk is cooling — one call resets the radar.';
    } else if (mins >= 5) {
      level = 'soft';
      headline = 'Soft quiet';
      copy = 'A short lull — good moment to clear a waiting file.';
    }

    const quietLabel =
      quietMs == null
        ? '—'
        : mins < 1
          ? 'just now'
          : mins < 60
            ? `${mins}m quiet`
            : `${Math.floor(mins / 60)}h ${mins % 60}m`;

    return {
      quietMs,
      quietLabel,
      level,
      headline,
      copy,
      target: coldest,
      intensity: Math.min(1, mins / 45),
    };
  }, [leads, now]);

  const rings = [1, 2, 3];

  if (model.level === 'empty') {
    return (
      <div className="quiet-radar quiet-radar--empty">
        <p className="quiet-radar__kicker">Quiet radar</p>
        <EmptyMotionAvatar label={model.headline} hint={model.copy} />
      </div>
    );
  }

  return (
    <div className={`quiet-radar quiet-radar--${model.level}`} data-intensity={model.intensity}>
      <div className="dash-drag-handle-row quiet-radar__head-row">
        <p className="quiet-radar__kicker">Quiet radar</p>
      </div>

      <div className="quiet-radar__stage" aria-hidden="true">
        {rings.map((r) => (
          <span
            key={r}
            className="quiet-radar__ring"
            style={{
              animationDelay: `${(r - 1) * 0.45}s`,
              opacity: 0.2 + model.intensity * 0.35,
            }}
          />
        ))}
        <div className="quiet-radar__core">
          <span className="quiet-radar__core-label">Still</span>
          <strong className="quiet-radar__core-value">{model.quietLabel}</strong>
        </div>
      </div>

      <div className="quiet-radar__copy">
        <h3 className="quiet-radar__title">{model.headline}</h3>
        <p className="quiet-radar__text">{model.copy}</p>
      </div>

      {model.target ? (
        <div className="quiet-radar__action">
          <div className="quiet-radar__target">
            <span className="quiet-radar__target-label">Break with</span>
            <span className="quiet-radar__target-name">{model.target.customerName || 'Customer'}</span>
          </div>
          <Link
            to={linkTo(`/leads/${model.target.id}`)}
            className="btn-primary text-xs no-underline font-bold quiet-radar__cta"
          >
            Break silence
          </Link>
        </div>
      ) : null}
    </div>
  );
}
