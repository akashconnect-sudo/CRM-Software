import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { canAccessFeatureForUser } from '../utils/planAccess';

const BASE_ACTIONS = [
  { id: 'dashboard', label: 'Go to Dashboard', path: '/dashboard', keys: ['home', 'dash'] },
  { id: 'leads', label: 'Open Customers', path: '/leads', keys: ['lead', 'pipeline', 'customer'] },
  { id: 'followups', label: 'Follow-ups', path: '/follow-ups', keys: ['task', 'today'] },
  { id: 'calendar', label: 'Calendar', path: '/calendar', keys: ['cal', 'schedule'] },
  { id: 'interactions', label: 'Interactions', path: '/interactions', keys: ['timeline'] },
  { id: 'gmail', label: 'Gmail Inbox', path: '/inbox/gmail', keys: ['google', 'inbox'] },
  { id: 'rechurn', label: 'Rechurn Customers', path: '/rechurn', keys: ['lost', 'rechurn'] },
  {
    id: 'whatsapp',
    label: 'WhatsApp templates',
    path: '/templates/whatsapp',
    keys: ['wa', 'template'],
  },
  { id: 'calls', label: 'Call Logs', path: '/calls', keys: ['ivr', 'phone', 'recording'] },
  {
    id: 'new-lead',
    label: 'Create new customer',
    path: '/add-import?action=new',
    keys: ['add', 'create'],
  },
  { id: 'help', label: 'Help & Support', path: '/help', keys: ['support', 'faq', 'contact'] },
];

const ADMIN_ACTIONS = [
  { id: 'allocations', label: 'Allocations', path: '/allocations', keys: ['assign'] },
  {
    id: 'add-import',
    label: 'Add / Import Data',
    path: '/add-import',
    keys: ['import', 'upload', 'csv'],
  },
  { id: 'employees', label: 'Team', path: '/employees', keys: ['team', 'staff'] },
  { id: 'bin', label: 'Bin', path: '/bin', keys: ['trash', 'deleted', 'recycle'] },
  { id: 'reports', label: 'Request Reports', path: '/reports', keys: ['export'] },
  { id: 'analytics', label: 'Analytics', path: '/analytics', keys: ['analytics', 'charts'] },
  { id: 'email', label: 'Email templates', path: '/templates/email', keys: ['email', 'template'] },
  { id: 'settings', label: 'Settings', path: '/settings', keys: ['config', 'webhook'] },
];

function openPalette() {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const actions = useMemo(() => {
    const list = [...BASE_ACTIONS];
    if (isAdmin) list.push(...ADMIN_ACTIONS);
    return list.filter((a) => {
      const featureMap = {
        dashboard: 'dashboard',
        leads: 'leads',
        followups: 'follow-ups',
        calendar: 'calendar',
        interactions: 'interactions',
        gmail: 'gmailInbox',
        rechurn: 'rechurn',
        whatsapp: 'whatsappTemplates',
        'new-lead': 'leads',
        help: 'dashboard',
        allocations: 'allocations',
        'add-import': 'leads',
        employees: 'employees',
        bin: 'leads',
        calls: 'callBridge',
        reports: 'reports',
        analytics: 'analytics',
        email: 'emailTemplates',
        settings: 'settings',
      };
      const feat = featureMap[a.id];
      if (feat && !canAccessFeatureForUser(user, feat)) return false;
      return true;
    });
  }, [isAdmin, user]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        setQuery('');
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.keys.some((k) => k.includes(q)) ||
        a.path.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!open) return null;

  return (
    <div className="cmd-palette-backdrop" onClick={() => setOpen(false)} role="presentation">
      <div
        className="cmd-palette"
        role="dialog"
        aria-label="Command palette"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cmd-palette__head">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or action…"
            aria-label="Filter commands"
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="cmd-palette__list">
          {filtered.length === 0 ? (
            <li className="cmd-palette__empty">No matches</li>
          ) : (
            filtered.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(a.path);
                  }}
                >
                  {a.label}
                </button>
              </li>
            ))
          )}
        </ul>
        <p className="cmd-palette__hint">Ctrl+K anywhere in the CRM</p>
      </div>
    </div>
  );
}

/** Compact search-bar chip — lives inside the topbar search field. */
export function CommandPaletteHint({ variant = 'search' }) {
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || '');

  if (variant === 'icon') {
    return (
      <button
        type="button"
        className="topbar-tool"
        onClick={openPalette}
        title="Command palette (Ctrl+K)"
        aria-label="Open command palette"
      >
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M8.5 14.5a6 6 0 1 1 0-12 6 6 0 0 1 0 12ZM17 17l-3.2-3.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      </button>
    );
  }

  return (
    <button
      type="button"
      className="cmd-palette-chip"
      onClick={openPalette}
      title="Command palette (Ctrl+K)"
      aria-label="Open command palette"
    >
      <kbd>{isMac ? '⌘' : 'Ctrl'}</kbd>
      <kbd>K</kbd>
    </button>
  );
}
