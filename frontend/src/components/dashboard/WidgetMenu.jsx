import { useEffect, useId, useRef, useState } from 'react';

/**
 * Three-dot overflow for dashboard widgets.
 */
export default function WidgetMenu({
  title,
  onRename,
  onRemove,
  onOpen,
  onRefresh,
  filterOptions = null,
  filterValue = null,
  onFilterChange = null,
}) {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(title || '');
  const rootRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setRenaming(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    setDraft(title || '');
  }, [title]);

  const submitRename = () => {
    const next = draft.trim();
    if (next && next !== title) onRename?.(next);
    setRenaming(false);
    setOpen(false);
  };

  return (
    <div className="widget-menu" ref={rootRef}>
      <button
        type="button"
        className="widget-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        title="Widget options"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
          setRenaming(false);
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        ⋯
      </button>
      {open ? (
        <div className="widget-menu__panel" role="menu" id={menuId}>
          {renaming ? (
            <div className="widget-menu__rename" onMouseDown={(e) => e.stopPropagation()}>
              <label className="sr-only" htmlFor={`${menuId}-name`}>
                Widget name
              </label>
              <input
                id={`${menuId}-name`}
                className="widget-menu__input"
                value={draft}
                autoFocus
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitRename();
                }}
              />
              <button type="button" className="widget-menu__item" onClick={submitRename}>
                Save name
              </button>
            </div>
          ) : (
            <>
              {onOpen ? (
                <button
                  type="button"
                  role="menuitem"
                  className="widget-menu__item"
                  onClick={() => {
                    setOpen(false);
                    onOpen();
                  }}
                >
                  Open full view
                </button>
              ) : null}
              <button
                type="button"
                role="menuitem"
                className="widget-menu__item"
                onClick={() => setRenaming(true)}
              >
                Change name
              </button>
              {onRefresh ? (
                <button
                  type="button"
                  role="menuitem"
                  className="widget-menu__item"
                  onClick={() => {
                    setOpen(false);
                    onRefresh();
                  }}
                >
                  Refresh data
                </button>
              ) : null}
              {filterOptions?.length ? (
                <div className="widget-menu__section">
                  <p className="widget-menu__section-label">Filter</p>
                  {filterOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={filterValue === opt.value}
                      className={`widget-menu__item ${filterValue === opt.value ? 'is-on' : ''}`}
                      onClick={() => {
                        onFilterChange?.(opt.value);
                        setOpen(false);
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
              <button
                type="button"
                role="menuitem"
                className="widget-menu__item widget-menu__item--danger"
                onClick={() => {
                  setOpen(false);
                  onRemove?.();
                }}
              >
                Remove from Home
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
