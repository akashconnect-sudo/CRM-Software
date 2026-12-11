import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLayout } from '../context/LayoutContext';
import { canAccessFeatureForUser } from '../utils/planAccess';
import { WORKSPACE_NAV } from '../constants/workspaceNav';
import { NavIcons } from './nav/NavIcons';
import BrandLogo from './BrandLogo';
import Avatar from './Avatar';
import NavItemMenu from './nav/NavItemMenu';
import brand from '../config/brand';

function HideMenuIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="7" height="16" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M14 8h7M14 12h7M14 16h7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Sidebar() {
  const { user, isAdmin } = useAuth();
  const { sidebarOpen, closeSidebar, openSidebar } = useLayout();
  const navigate = useNavigate();
  const mark = (brand.shortName || 'P').charAt(0).toUpperCase();

  const handleNavClick = () => {
    if (window.innerWidth < 1024) closeSidebar();
  };

  const renderItem = (item, { rail } = {}) => {
    if (item.adminOnly && !isAdmin) return null;
    const enabled = !item.feature || canAccessFeatureForUser(user, item.feature);
    const className = (isActive) =>
      `crm-nav-link ${rail ? 'crm-nav-link--rail' : ''} ${
        !enabled ? 'crm-nav-link--locked' : isActive ? 'crm-nav-link--active' : 'crm-nav-link--idle'
      }`;

    if (!enabled) {
      return (
        <div key={item.to} className="crm-nav-row">
          <button
            type="button"
            className={className(false)}
            onClick={() => {
              handleNavClick();
              navigate(
                isAdmin
                  ? `/settings?focus=subscription&unlock=${encodeURIComponent(item.feature)}`
                  : `/locked?feature=${encodeURIComponent(item.feature)}`
              );
            }}
            title={`${item.label} — not in this plan`}
          >
            <span className="crm-nav-ico">{item.icon}</span>
            {!rail ? (
              <>
                <span className="truncate flex-1 text-left">{item.label}</span>
                <span className="crm-nav-lock">{NavIcons.lock}</span>
              </>
            ) : (
              <span className="sr-only">{item.label}</span>
            )}
          </button>
        </div>
      );
    }

    return (
      <div key={item.to} className={`crm-nav-row ${rail ? 'crm-nav-row--rail' : ''}`}>
        <NavLink
          to={item.to}
          end={item.to === '/dashboard'}
          onClick={handleNavClick}
          title={item.label}
          className={({ isActive }) => className(isActive)}
        >
          <span className="crm-nav-ico">{item.icon}</span>
          {!rail ? (
            <span className="truncate flex-1">{item.label}</span>
          ) : (
            <span className="sr-only">{item.label}</span>
          )}
        </NavLink>
        {!rail ? (
          <NavItemMenu label={item.label} path={item.to} onDone={handleNavClick} />
        ) : null}
      </div>
    );
  };

  const flatItems = WORKSPACE_NAV.flatMap((section) => section.items);

  return (
    <>
      <div
        className={`fixed inset-0 z-40 lg:hidden transition-opacity duration-300 ${
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        } bg-black/60`}
        onClick={closeSidebar}
        aria-hidden="true"
      />

      <aside
        className={`app-sidebar ${sidebarOpen ? 'is-expanded' : 'is-rail'}`}
        style={{ backgroundColor: 'var(--sidebar-bg)' }}
        aria-label="Main navigation"
      >
        <div className="app-sidebar__brand">
          {sidebarOpen ? (
            <>
              <div className="app-sidebar__brand-mark">
                <BrandLogo size="sm" variant="light" />
              </div>
              <button
                type="button"
                className="app-sidebar__hide-btn"
                onClick={closeSidebar}
                aria-label="Hide menu"
              >
                <HideMenuIcon />
                <span className="app-sidebar__fly-tip" role="tooltip">
                  Hide menu
                </span>
              </button>
              <button
                type="button"
                className="app-sidebar__mobile-close"
                onClick={closeSidebar}
                aria-label="Close menu"
              >
                ✕
              </button>
            </>
          ) : (
            <button
              type="button"
              className="app-sidebar__glyph"
              onClick={openSidebar}
              aria-label="Show menu"
            >
              <span className="app-sidebar__glyph-letter" aria-hidden="true">
                {mark}
              </span>
              <span className="app-sidebar__fly-tip" role="tooltip">
                Show menu
              </span>
            </button>
          )}
        </div>

        <nav className="app-sidebar__nav app-sidebar__nav--full" aria-label="Main">
          {WORKSPACE_NAV.map((section) => {
            const nodes = section.items.map((item) => renderItem(item)).filter(Boolean);
            if (!nodes.length) return null;
            return (
              <div key={section.id}>
                {section.label ? <p className="crm-nav-section">{section.label}</p> : null}
                <div className="space-y-0.5">{nodes}</div>
              </div>
            );
          })}
        </nav>

        <nav className="app-sidebar__nav app-sidebar__nav--rail" aria-label="Quick navigation">
          {flatItems.map((item) => renderItem(item, { rail: true })).filter(Boolean)}
        </nav>

        {sidebarOpen ? (
          <div className="app-sidebar__foot">
            <div className="app-sidebar__user-card">
              <Avatar
                id={user?.id}
                name={user?.name}
                gender={user?.gender}
                size="md"
                className="app-sidebar__avatar"
              />
              <div className="app-sidebar__user-meta">
                <p className="font-semibold text-sm text-main truncate">{user?.name}</p>
                <p className="text-muted text-xs truncate mt-0.5">
                  {user?.role?.replace(/_/g, ' ')}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="app-sidebar__foot app-sidebar__foot--rail">
            <button
              type="button"
              className="app-sidebar__rail-avatar"
              onClick={openSidebar}
              aria-label={user?.name || 'Show menu'}
              title={user?.name || 'Show menu'}
            >
              <Avatar id={user?.id} name={user?.name} gender={user?.gender} size="sm" />
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
