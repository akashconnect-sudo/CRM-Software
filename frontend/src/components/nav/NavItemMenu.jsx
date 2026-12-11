import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { pinNavItemToDashboard } from '../../hooks/useDashboardLayout';
import { useToast } from '../../context/ToastContext';

/**
 * Professional overflow on sidebar services — Move to Dashboard, Open, etc.
 */
export default function NavItemMenu({ label, path, onDone }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const menuId = useId();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="nav-item-menu" ref={rootRef}>
      <button
        type="button"
        className="nav-item-menu__trigger"
        aria-label={`${label} options`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        title="More"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        ⋯
      </button>
      {open ? (
        <div className="nav-item-menu__panel" role="menu" id={menuId}>
          <button
            type="button"
            role="menuitem"
            className="nav-item-menu__item"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
              navigate(path);
              onDone?.();
            }}
          >
            Open
          </button>
          <button
            type="button"
            role="menuitem"
            className="nav-item-menu__item"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const res = pinNavItemToDashboard({ title: label, path });
              setOpen(false);
              toast.success(
                res.already ? `${label} is already on Home` : `${label} added to Home`
              );
              onDone?.();
            }}
          >
            Move to Dashboard
          </button>
          <button
            type="button"
            role="menuitem"
            className="nav-item-menu__item"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
              navigate('/dashboard');
              onDone?.();
            }}
          >
            Go to Home
          </button>
        </div>
      ) : null}
    </div>
  );
}
