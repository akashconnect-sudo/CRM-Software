import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLayout } from '../context/LayoutContext';
import { useOrgSettings } from '../context/OrgSettingsContext';
import NotificationBell from './NotificationBell';
import { CommandPaletteHint } from './CommandPalette';
import Avatar from './Avatar';
import ProfileDrawer from './ProfileDrawer';
import TopbarWorkDesk from './topbar/TopbarWorkDesk';
import PexAiTopbarHost from './pexai/PexAiTopbarHost';
import DeskRangeFilter from './dashboard/DeskRangeFilter';
import TopbarLiveClock from './topbar/TopbarLiveClock';

export default function Navbar() {
  const { user } = useAuth();
  const { sidebarOpen, openSidebar } = useLayout();
  const org = useOrgSettings();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);

  const companyLogo = org?.logoUrl || null;

  const onSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/leads?search=${encodeURIComponent(q)}` : '/leads');
  };

  return (
    <>
      <header className="app-topbar">
        <div className="app-topbar__left">
          {!sidebarOpen && (
            <button
              type="button"
              onClick={openSidebar}
              className="app-topbar__icon-btn lg:hidden"
              aria-label="Open menu"
              title="Open sidebar"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
          )}

          <form className="app-topbar__search" onSubmit={onSearch} role="search">
            <svg
              className="app-topbar__search-ico"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M21 21l-4.3-4.3M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search records"
              aria-label="Search customers"
            />
            <CommandPaletteHint variant="search" />
          </form>
        </div>

        <div className="app-topbar__center">
          <TopbarWorkDesk />
        </div>

        <div className="app-topbar__right">
          <div className="app-topbar__rail" aria-label="Live clock">
            <TopbarLiveClock />
          </div>
          <div className="app-topbar__actions" aria-label="Quick actions">
            <DeskRangeFilter variant="topbar" />
            <PexAiTopbarHost />
            <NotificationBell />
          </div>
          <button
            type="button"
            className="app-topbar__profile-btn"
            onClick={() => setProfileOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={profileOpen}
            title={user?.email || user?.name || 'Profile'}
          >
            <span className="app-topbar__user-text">
              <span className="app-topbar__user-name">{user?.name}</span>
              {user?.companyName ? (
                <span className="app-topbar__user-co">{user.companyName}</span>
              ) : null}
            </span>
            <Avatar
              id={user?.id}
              name={user?.name}
              gender={user?.gender}
              size="sm"
              className="app-topbar__avatar-crm"
            />
            {companyLogo ? (
              <img
                src={companyLogo}
                alt={user?.companyName ? `${user.companyName} logo` : 'Company logo'}
                className="app-topbar__company-logo"
              />
            ) : null}
          </button>
        </div>
      </header>

      <ProfileDrawer open={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
}
