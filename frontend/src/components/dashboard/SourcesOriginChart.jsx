import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCrmRange } from '../../context/CrmRangeContext';

/**
 * Unique source breakdown — ring + ranked rows (replaces plain Recharts hover).
 */
export default function SourcesOriginChart({ rows = [], filter = 'ALL' }) {
  const navigate = useNavigate();
  const { withRange } = useCrmRange();
  const [active, setActive] = useState(null);

  const filtered = useMemo(() => {
    if (filter === 'ALL') return rows;
    return rows.filter(
      (r) => String(r.key || r.name).toUpperCase() === String(filter).toUpperCase()
    );
  }, [rows, filter]);

  const total = useMemo(() => filtered.reduce((s, r) => s + (Number(r.value) || 0), 0), [filtered]);

  const slices = useMemo(() => {
    let cursor = 0;
    return filtered.map((r, i) => {
      const value = Number(r.value) || 0;
      const pct = total > 0 ? value / total : 0;
      const start = cursor;
      cursor += pct;
      return {
        ...r,
        value,
        pct,
        start,
        end: cursor,
        color: SOURCE_COLORS[i % SOURCE_COLORS.length],
      };
    });
  }, [filtered, total]);

  if (!filtered.length) return null;

  const activeSlice = slices.find((s) => s.name === active) || null;
  const gradient = buildConic(slices);

  return (
    <div className="source-origin">
      <div className="source-origin__visual">
        <button
          type="button"
          className="source-origin__ring"
          style={{ background: gradient }}
          aria-label="Customer sources"
          onMouseLeave={() => setActive(null)}
        >
          <span className="source-origin__hole">
            <strong>{activeSlice ? activeSlice.value : total}</strong>
            <em>{activeSlice ? activeSlice.name : 'Total'}</em>
          </span>
        </button>
      </div>
      <ul className="source-origin__list">
        {slices.map((s) => {
          const pctLabel = total > 0 ? Math.round(s.pct * 100) : 0;
          return (
            <li key={s.name}>
              <button
                type="button"
                className={`source-origin__row ${active === s.name ? 'is-on' : ''}`}
                onMouseEnter={() => setActive(s.name)}
                onFocus={() => setActive(s.name)}
                onMouseLeave={() => setActive(null)}
                onClick={() =>
                  navigate(withRange(`/leads?source=${encodeURIComponent(s.key || s.name)}`))
                }
              >
                <span className="source-origin__swatch" style={{ background: s.color }} />
                <span className="source-origin__name">{s.name}</span>
                <span className="source-origin__bar" aria-hidden="true">
                  <i
                    style={{
                      width: `${Math.max(pctLabel, s.value ? 8 : 0)}%`,
                      background: s.color,
                    }}
                  />
                </span>
                <span className="source-origin__meta">
                  <strong>{s.value}</strong>
                  <em>{pctLabel}%</em>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const SOURCE_COLORS = [
  '#a100ff',
  '#c44dff',
  '#7a00c2',
  '#22c55e',
  '#f59e0b',
  '#3b82f6',
  '#ec4899',
  '#14b8a6',
];

function buildConic(slices) {
  if (!slices.length) return 'var(--dash-surface-2)';
  if (slices.length === 1) return slices[0].color;
  const parts = slices.map((s) => {
    const a = Math.round(s.start * 360);
    const b = Math.round(s.end * 360);
    return `${s.color} ${a}deg ${b}deg`;
  });
  return `conic-gradient(from -90deg, ${parts.join(', ')})`;
}
