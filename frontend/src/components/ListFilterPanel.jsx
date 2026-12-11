import { useEffect, useId, useState } from 'react';

/**
 * Collapsible filter rail for list pages (Leads / Calls).
 * Chrome only — parent owns filter state and apply logic.
 */
export default function ListFilterPanel({
  title = 'Filters',
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  onApply,
  onClear,
  activeCount = 0,
  children,
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = openProp != null ? openProp : internalOpen;
  const panelId = useId();

  const setOpen = (next) => {
    if (openProp == null) setInternalOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onResize = () => {
      if (window.innerWidth < 900 && openProp == null) {
        /* keep mobile overlay controlled by toggle only */
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, openProp]);

  return (
    <div className={`list-filter${open ? ' is-open' : ''}`}>
      <div className="list-filter__toolbar">
        <button
          type="button"
          className={`list-filter__toggle${open ? ' is-active' : ''}`}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 6h16M7 12h10M10 18h4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          Filter
          {activeCount > 0 ? <span className="list-filter__count">{activeCount}</span> : null}
        </button>
      </div>

      {open ? (
        <button
          type="button"
          className="list-filter__scrim"
          aria-label="Close filters"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside
        id={panelId}
        className={`list-filter__rail${open ? ' is-open' : ''}`}
        aria-hidden={!open}
      >
        <div className="list-filter__rail-head">
          <h2 className="list-filter__rail-title">{title}</h2>
          <button
            type="button"
            className="list-filter__rail-close"
            aria-label="Close filters"
            onClick={() => setOpen(false)}
          >
            ×
          </button>
        </div>
        <div className="list-filter__rail-body">{children}</div>
        <div className="list-filter__rail-foot">
          {onClear ? (
            <button type="button" className="btn-secondary text-sm" onClick={onClear}>
              Clear
            </button>
          ) : null}
          {onApply ? (
            <button type="button" className="btn-primary text-sm" onClick={onApply}>
              Apply
            </button>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

export function FilterField({ label, children }) {
  return (
    <label className="list-filter__field">
      <span className="list-filter__field-label">{label}</span>
      {children}
    </label>
  );
}

export function FilterGroup({ title, children }) {
  return (
    <div className="list-filter__group">
      {title ? <p className="list-filter__group-title">{title}</p> : null}
      <div className="list-filter__group-body">{children}</div>
    </div>
  );
}
