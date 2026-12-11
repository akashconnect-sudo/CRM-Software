import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { canAccessFeatureForUser } from '../utils/planAccess';
import Avatar from './Avatar';

const QUICK_LINKS = [
  { to: '/dashboard', label: 'Home' },
  {
    id: 'customers',
    label: 'Customers',
    children: [
      { to: '/leads', label: 'All customers', feature: 'leads' },
      { to: '/add-import', label: 'Add / Import', feature: 'leads', adminOnly: true },
      { to: '/allocations', label: 'Allocations', feature: 'allocations', adminOnly: true },
      { to: '/rechurn', label: 'Rechurn', feature: 'rechurn' },
      { to: '/bin', label: 'Bin', feature: 'leads', adminOnly: true },
    ],
  },
  {
    id: 'work',
    label: 'Work desk',
    children: [
      { to: '/follow-ups', label: 'Follow-ups', feature: 'follow-ups' },
      { to: '/recurring-follow-ups', label: 'Recurring follow-ups', feature: 'recurringFollowUps' },
      { to: '/calendar', label: 'Calendar', feature: 'calendar' },
      { to: '/calls', label: 'Call logs', feature: 'callBridge' },
      { to: '/interactions', label: 'Interactions', feature: 'interactions' },
    ],
  },
  {
    id: 'messages',
    label: 'Messages',
    children: [
      { to: '/inbox/gmail', label: 'Gmail Inbox', feature: 'gmailInbox' },
      { to: '/templates/whatsapp', label: 'WhatsApp templates', feature: 'whatsappTemplates' },
      { to: '/templates/email', label: 'Email templates', feature: 'emailTemplates' },
    ],
  },
  {
    id: 'insights',
    label: 'Insights',
    children: [
      { to: '/analytics', label: 'Analytics', feature: 'analytics', adminOnly: true },
      { to: '/reports', label: 'Reports', feature: 'reports', adminOnly: true },
      { to: '/employees', label: 'Team', feature: 'employees', adminOnly: true },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    children: [
      { to: '/settings', label: 'Settings', feature: 'settings', adminOnly: true },
      { to: '/help', label: 'Help & Support', feature: 'dashboard' },
    ],
  },
];

/**
 * Right-side profile flyout: identity, theme, nested shortcuts, sign out.
 */
export default function ProfileDrawer({ open, onClose }) {
  const { user, logout, isAdmin, isSuperAdmin } = useAuth();
  const { theme, setTheme } = useTheme();
  const titleId = useId();
  const [openSection, setOpenSection] = useState(null);

  useEffect(() => {
    if (!open) {
      setOpenSection(null);
      return undefined;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const planLabel = user?.plan ? String(user.plan).replace(/_/g, ' ') : null;
  const roleLabel = user?.role ? String(user.role).replace(/_/g, ' ') : '';
  const admin = isAdmin || isSuperAdmin;

  const canSee = (item) => {
    if (item.adminOnly && !admin) return false;
    if (!item.feature) return true;
    return canAccessFeatureForUser(user, item.feature);
  };

  return (
    <div className="profile-drawer" role="presentation">
      <button
        type="button"
        className="profile-drawer__backdrop"
        aria-label="Close profile"
        onClick={onClose}
      />
      <aside
        className="profile-drawer__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="profile-drawer__hero">
          <button
            type="button"
            className="profile-drawer__close"
            onClick={onClose}
            aria-label="Close"
            title="Close"
          >
            ×
          </button>
          <div className="profile-drawer__hero-row">
            <Avatar
              id={user?.id}
              name={user?.name}
              gender={user?.gender}
              size="lg"
              className="profile-drawer__avatar"
            />
            <div className="min-w-0">
              <h2 id={titleId} className="profile-drawer__name">
                {user?.name || 'Account'}
              </h2>
              <p className="profile-drawer__email">{user?.email || ''}</p>
              {user?.companyName ? <p className="profile-drawer__co">{user.companyName}</p> : null}
            </div>
          </div>
          <div className="profile-drawer__chips">
            {roleLabel ? <span className="profile-drawer__chip">{roleLabel}</span> : null}
            {planLabel ? <span className="profile-drawer__chip is-plan">{planLabel}</span> : null}
          </div>
        </header>

        <div className="profile-drawer__body">
          <section className="profile-drawer__block" aria-labelledby="profile-theme-label">
            <h3 id="profile-theme-label" className="profile-drawer__label">
              Appearance
            </h3>
            <div className="profile-drawer__theme" role="group" aria-label="Theme">
              <button
                type="button"
                className={`profile-drawer__theme-btn${theme === 'light' ? ' is-active' : ''}`}
                onClick={() => setTheme('light')}
              >
                Day
              </button>
              <button
                type="button"
                className={`profile-drawer__theme-btn${theme === 'dark' ? ' is-active' : ''}`}
                onClick={() => setTheme('dark')}
              >
                Night
              </button>
            </div>
          </section>

          <nav className="profile-drawer__links" aria-label="Account links">
            {admin ? (
              <Link to="/settings" className="profile-drawer__link" onClick={onClose}>
                <span>My account & settings</span>
                <span aria-hidden="true">→</span>
              </Link>
            ) : null}

            {QUICK_LINKS.map((entry) => {
              if (entry.to) {
                return (
                  <Link
                    key={entry.to}
                    to={entry.to}
                    className="profile-drawer__link"
                    onClick={onClose}
                  >
                    <span>{entry.label}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                );
              }

              const kids = (entry.children || []).filter(canSee);
              if (!kids.length) return null;
              const expanded = openSection === entry.id;

              return (
                <div
                  key={entry.id}
                  className={`profile-drawer__group${expanded ? ' is-open' : ''}`}
                >
                  <button
                    type="button"
                    className="profile-drawer__link profile-drawer__link--toggle"
                    aria-expanded={expanded}
                    onClick={() => setOpenSection((cur) => (cur === entry.id ? null : entry.id))}
                  >
                    <span>{entry.label}</span>
                    <span className="profile-drawer__chevron" aria-hidden="true">
                      {expanded ? '▾' : '→'}
                    </span>
                  </button>
                  {expanded ? (
                    <div className="profile-drawer__sub" role="group" aria-label={entry.label}>
                      {kids.map((child) => (
                        <Link
                          key={child.to}
                          to={child.to}
                          className="profile-drawer__sub-link"
                          onClick={onClose}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>
        </div>

        <footer className="profile-drawer__foot">
          <button
            type="button"
            className="profile-drawer__signout"
            onClick={() => {
              onClose?.();
              logout();
            }}
          >
            Sign out
          </button>
        </footer>
      </aside>
    </div>
  );
}
