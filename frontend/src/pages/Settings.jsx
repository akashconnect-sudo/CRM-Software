import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { settingsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  getNotificationPrefs,
  saveNotificationPrefs,
  requestDesktopPermission,
} from '../utils/notificationPrefs';
import { playNotificationSound } from '../utils/notificationSound';
import SubscriptionCard from '../components/settings/SubscriptionCard';
import PexAiPlanCard from '../components/settings/PexAiPlanCard';
import AccountProfileCard from '../components/settings/AccountProfileCard';
import TeamNoticeCard from '../components/settings/TeamNoticeCard';
import IvrConnectionCard from '../components/settings/IvrConnectionCard';
import SeatTopUpCard from '../components/settings/SeatTopUpCard';
import OrgCustomizationCard from '../components/settings/OrgCustomizationCard';
import CompanyBrandLogoCard from '../components/settings/CompanyBrandLogoCard';
import { FEATURE_UNLOCK_HINT } from '../constants/workspaceNav';
import { getApiErrorMessage } from '../utils/apiError';

/** Developer-only keys stay in backend/env — never shown in the CRM UI. */
const AUTOMATION_FIELDS = [
  {
    key: 'automation_missed_followup',
    label: 'Missed follow-up alerts',
    type: 'toggle',
    hint: 'Notify when follow-ups are overdue',
  },
  { key: 'automation_followup_reminder', label: 'Follow-up reminders (2h before)', type: 'toggle' },
  {
    key: 'automation_stale_lead_enabled',
    label: 'Stale lead alerts',
    type: 'toggle',
    hint: 'No call on assigned lead for X days',
  },
  { key: 'automation_stale_lead_days', label: 'Stale lead after (days)', type: 'number' },
  {
    key: 'automation_unassigned_lead_alert',
    label: 'Unassigned leads alert (Managers)',
    type: 'toggle',
  },
];

const SECTION_IDS = {
  account: 'settings-account',
  plan: 'settings-plan',
  branding: 'settings-branding',
  calling: 'settings-calling',
  team: 'settings-team',
  alerts: 'settings-alerts',
};

export default function Settings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isSuperAdmin } = useAuth();
  const subscriptionRef = useRef(null);
  const [settings, setSettings] = useState({});
  const [superAdmin, setSuperAdmin] = useState(null);
  const [users, setUsers] = useState([]);
  const [saForm, setSaForm] = useState({
    mode: 'new',
    userId: '',
    name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saSaving, setSaSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saMessage, setSaMessage] = useState('');
  const [activeSection, setActiveSection] = useState('account');
  const [notifPrefs, setNotifPrefs] = useState(getNotificationPrefs());
  const [permStatus, setPermStatus] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const navItems = useMemo(() => {
    const items = [
      { id: 'account', label: 'Account', hash: SECTION_IDS.account },
      { id: 'plan', label: 'Plan', hash: SECTION_IDS.plan },
    ];
    if (isSuperAdmin) {
      items.push(
        { id: 'branding', label: 'Branding', hash: SECTION_IDS.branding },
        { id: 'calling', label: 'Calling', hash: SECTION_IDS.calling },
        { id: 'team', label: 'Team', hash: SECTION_IDS.team }
      );
    }
    items.push({ id: 'alerts', label: 'Alerts', hash: SECTION_IDS.alerts });
    return items;
  }, [isSuperAdmin]);

  const load = () => {
    settingsApi
      .get()
      .then((res) => {
        const d = res.data.data;
        setSuperAdmin(d.superAdmin || null);
        const { superAdmin: _a, hasSuperAdmin: _b, ...rest } = d;
        setSettings(rest);
      })
      .catch((err) => setMessage(getApiErrorMessage(err, 'Could not load settings')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    if (isSuperAdmin) {
      settingsApi
        .usersForPromotion()
        .then((res) => setUsers(res.data.data))
        .catch(() => {});
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    const focus = searchParams.get('focus');
    const unlock = searchParams.get('unlock');
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const wantPexAi = unlock === 'ai' || unlock === 'aiAdvisor' || hash === '#plan-pex-ai';
    if (focus !== 'subscription' && !unlock && !wantPexAi) return;
    setActiveSection('plan');
    const target =
      wantPexAi && document.getElementById('plan-pex-ai')
        ? document.getElementById('plan-pex-ai')
        : subscriptionRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      next.delete('focus');
      setSearchParams(next, { replace: true });
    }, 1200);
    return () => clearTimeout(timer);
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const nodes = navItems.map((item) => document.getElementById(item.hash)).filter(Boolean);
    if (!nodes.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible?.target?.id) return;
        const match = navItems.find((n) => n.hash === visible.target.id);
        if (match) setActiveSection(match.id);
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0.15, 0.4, 0.7] }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [navItems, loading]);

  const jumpTo = (item) => {
    setActiveSection(item.id);
    document.getElementById(item.hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const res = await settingsApi.update(settings);
      const d = res.data.data;
      setSuperAdmin(d.superAdmin || null);
      const { superAdmin: _a, hasSuperAdmin: _b, ...rest } = d;
      setSettings(rest);
      setMessage('Settings saved successfully');
    } catch (err) {
      setMessage(getApiErrorMessage(err, 'Could not save settings'));
    } finally {
      setSaving(false);
    }
  };

  const handleSuperAdmin = async (e) => {
    e.preventDefault();
    setSaSaving(true);
    setSaMessage('');
    try {
      const payload =
        saForm.mode === 'promote'
          ? { userId: saForm.userId }
          : {
              name: saForm.name,
              email: saForm.email,
              phone: saForm.phone,
              password: saForm.password,
            };
      const res = await settingsApi.assignSuperAdmin(payload);
      setSaMessage(res.data.message || 'Super Admin updated');
      setSaForm({ mode: 'new', userId: '', name: '', email: '', phone: '', password: '' });
      load();
      settingsApi.usersForPromotion().then((r) => setUsers(r.data.data));
    } catch (err) {
      setSaMessage(getApiErrorMessage(err, 'Could not update Super Admin'));
    } finally {
      setSaSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="page-enter settings-page">
      <header className="settings-page__hero">
        <h1 className="settings-page__title">Settings</h1>
        <p className="settings-page__lead">
          Account, plan, branding, and workspace controls in one place.
        </p>
      </header>

      {searchParams.get('unlock') ? (
        <div className="alert-info mb-4">
          {FEATURE_UNLOCK_HINT[searchParams.get('unlock')]?.title || 'This module'} needs{' '}
          {FEATURE_UNLOCK_HINT[searchParams.get('unlock')]?.need || 'a plan upgrade'}. Change
          modules or tier below.
        </div>
      ) : null}

      <nav className="settings-tabs" aria-label="Settings sections">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`settings-tabs__btn${activeSection === item.id ? ' is-active' : ''}`}
            onClick={() => jumpTo(item)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="settings-stack">
        <section id={SECTION_IDS.account} className="settings-section">
          <div className="settings-section__label">Account</div>
          <AccountProfileCard />
        </section>

        <section id={SECTION_IDS.plan} ref={subscriptionRef} className="settings-section">
          <div className="settings-section__label">Plan & billing</div>
          <SubscriptionCard />
          <PexAiPlanCard />
          {isSuperAdmin ? <SeatTopUpCard /> : null}
        </section>

        {isSuperAdmin ? (
          <section id={SECTION_IDS.branding} className="settings-section">
            <div className="settings-section__label">Branding & workspace</div>
            <CompanyBrandLogoCard />
            <OrgCustomizationCard />
          </section>
        ) : null}

        {isSuperAdmin ? (
          <section id={SECTION_IDS.calling} className="settings-section">
            <div className="settings-section__label">Calling</div>
            <IvrConnectionCard />
          </section>
        ) : null}

        {isSuperAdmin ? (
          <section id={SECTION_IDS.team} className="settings-section">
            <div className="settings-section__label">Team & access</div>
            <TeamNoticeCard />

            <div className="settings-block border-2 border-primary-500/30">
              <header className="settings-block__head">
                <div>
                  <h2 className="settings-block__title text-primary-500">Super Admin</h2>
                  <p className="settings-block__sub">
                    Only one Super Admin is allowed. Adding a new one will change the current Super
                    Admin to Manager.
                  </p>
                </div>
              </header>

              {superAdmin && (
                <div
                  className="rounded-xl p-3 mb-4 text-sm text-main"
                  style={{ backgroundColor: 'var(--surface-hover)' }}
                >
                  <span className="text-muted">Current: </span>
                  <strong>{superAdmin.name}</strong> ({superAdmin.email})
                </div>
              )}

              {saMessage && (
                <div
                  className={`mb-4 ${saMessage.toLowerCase().includes('updated') || saMessage.toLowerCase().includes('success') ? 'alert-success' : 'alert-error'}`}
                >
                  {saMessage}
                </div>
              )}

              <form onSubmit={handleSuperAdmin} className="space-y-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={
                      saForm.mode === 'new'
                        ? 'tab-pill-active text-sm !py-1.5 !px-3'
                        : 'tab-pill text-sm !py-1.5 !px-3'
                    }
                    onClick={() => setSaForm({ ...saForm, mode: 'new' })}
                  >
                    New Super Admin
                  </button>
                  <button
                    type="button"
                    className={
                      saForm.mode === 'promote'
                        ? 'tab-pill-active text-sm !py-1.5 !px-3'
                        : 'tab-pill text-sm !py-1.5 !px-3'
                    }
                    onClick={() => setSaForm({ ...saForm, mode: 'promote' })}
                  >
                    Promote Existing User
                  </button>
                </div>

                {saForm.mode === 'promote' ? (
                  <select
                    className="input"
                    value={saForm.userId}
                    onChange={(e) => setSaForm({ ...saForm, userId: e.target.value })}
                    required
                  >
                    <option value="">Select user</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} — {u.email} ({u.role})
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <input
                      className="input"
                      placeholder="Full name"
                      value={saForm.name}
                      onChange={(e) => setSaForm({ ...saForm, name: e.target.value })}
                      required
                    />
                    <input
                      className="input"
                      type="email"
                      placeholder="Email"
                      value={saForm.email}
                      onChange={(e) => setSaForm({ ...saForm, email: e.target.value })}
                      required
                    />
                    <input
                      className="input"
                      placeholder="Phone"
                      value={saForm.phone}
                      onChange={(e) => setSaForm({ ...saForm, phone: e.target.value })}
                    />
                    <input
                      className="input"
                      type="password"
                      placeholder="Password"
                      value={saForm.password}
                      onChange={(e) => setSaForm({ ...saForm, password: e.target.value })}
                      required
                    />
                  </>
                )}

                <button type="submit" className="btn-primary" disabled={saSaving}>
                  {saSaving ? 'Saving...' : 'Add / Replace Super Admin'}
                </button>
              </form>
            </div>

            <form onSubmit={handleSave} className="settings-block space-y-4">
              <header className="settings-block__head">
                <div>
                  <h2 className="settings-block__title">Lead assignment</h2>
                  <p className="settings-block__sub">
                    Choose how new leads are shared across your sales team.
                  </p>
                </div>
              </header>
              {message && (
                <div className={message.includes('success') ? 'alert-success' : 'alert-error'}>
                  {message}
                </div>
              )}
              <label className="block text-sm font-medium text-main mb-1">Assignment method</label>
              <select
                className="input max-w-md"
                value={settings.lead_assignment_method || 'ROUND_ROBIN'}
                onChange={(e) =>
                  setSettings({ ...settings, lead_assignment_method: e.target.value })
                }
              >
                <option value="ROUND_ROBIN">Auto rotate (fair share)</option>
                <option value="MANUAL">Manual assign only</option>
              </select>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save assignment'}
              </button>
            </form>
          </section>
        ) : null}

        <section id={SECTION_IDS.alerts} className="settings-section">
          <div className="settings-section__label">Alerts & automation</div>

          <div className="settings-block">
            <header className="settings-block__head">
              <div>
                <h2 className="settings-block__title">Notifications & alerts</h2>
                <p className="settings-block__sub">
                  Ring sound + on-screen toast + desktop/mobile browser notifications. Click any
                  alert to open the related lead or page.
                </p>
              </div>
            </header>

            <div className="space-y-4">
              {[
                {
                  key: 'soundEnabled',
                  label: 'Notification sound',
                  desc: 'Play tone when new alert arrives',
                },
                {
                  key: 'toastEnabled',
                  label: 'On-screen popup',
                  desc: 'Toast card top-right while CRM is open',
                },
                {
                  key: 'desktopEnabled',
                  label: 'Desktop / mobile push',
                  desc: 'System notification when tab in background',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-4 p-3 rounded-xl border border-default cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-hover)' }}
                >
                  <div>
                    <p className="font-medium text-main text-sm">{item.label}</p>
                    <p className="text-xs text-muted">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={!!notifPrefs[item.key]}
                    onChange={(e) => {
                      const next = { ...notifPrefs, [item.key]: e.target.checked };
                      setNotifPrefs(next);
                      saveNotificationPrefs(next);
                    }}
                    className="w-5 h-5 accent-primary-600"
                  />
                </label>
              ))}

              <div>
                <label className="block text-sm font-medium text-main mb-2">
                  Check for new alerts every (seconds)
                </label>
                <input
                  type="number"
                  min={15}
                  max={120}
                  className="input max-w-[120px]"
                  value={notifPrefs.pollIntervalSec}
                  onChange={(e) => {
                    const next = {
                      ...notifPrefs,
                      pollIntervalSec: parseInt(e.target.value, 10) || 30,
                    };
                    setNotifPrefs(next);
                    saveNotificationPrefs(next);
                  }}
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={async () => {
                    const p = await requestDesktopPermission();
                    setPermStatus(p);
                  }}
                >
                  Enable browser notifications
                </button>
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => playNotificationSound()}
                >
                  Test sound
                </button>
              </div>
              <p className="text-xs text-muted">
                Browser permission: <strong className="text-main">{permStatus}</strong>
                {permStatus === 'denied' && '. Allow notifications in your browser site settings.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} className="settings-block space-y-5">
            <header className="settings-block__head">
              <div>
                <h2 className="settings-block__title">Smart automation</h2>
                <p className="settings-block__sub">
                  Automatic reminders and alerts so the team does not miss follow-ups.
                </p>
              </div>
            </header>

            {AUTOMATION_FIELDS.map((f) => (
              <div key={f.key}>
                {f.type === 'toggle' ? (
                  <label
                    className="flex items-center justify-between gap-4 p-3 rounded-xl border border-default cursor-pointer"
                    style={{ backgroundColor: 'var(--surface-hover)' }}
                  >
                    <div>
                      <p className="font-medium text-main text-sm">{f.label}</p>
                      {f.hint && <p className="text-xs text-muted">{f.hint}</p>}
                    </div>
                    <input
                      type="checkbox"
                      checked={settings[f.key] !== 'false'}
                      onChange={(e) =>
                        setSettings({ ...settings, [f.key]: e.target.checked ? 'true' : 'false' })
                      }
                      className="w-5 h-5 accent-primary-600"
                    />
                  </label>
                ) : (
                  <>
                    <label className="block text-sm font-medium text-main mb-1">{f.label}</label>
                    <input
                      type="number"
                      min={1}
                      className="input max-w-[120px]"
                      value={settings[f.key] || '3'}
                      onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}
                    />
                  </>
                )}
              </div>
            ))}
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save automation'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
