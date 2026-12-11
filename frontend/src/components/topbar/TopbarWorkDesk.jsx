import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { followUpsApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDeskShelf } from '../../hooks/useDeskShelf';
import { userCanAccessLeads, userCanAccessIVR } from '../../utils/planAccess';
import { formatDate } from '../../utils/constants';

/**
 * Zoho-style topbar work desk — Quick Create, Recents, Favorites, Today, Scratch Pad.
 * Features not previously in this CRM topbar; company-scoped shelf storage.
 */
export default function TopbarWorkDesk() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const scope = user?.companyId || user?.company?.id || user?.companyName || user?.id || 'local';
  const shelf = useDeskShelf(scope);
  const hasLeads = userCanAccessLeads(user);
  const hasIvr = userCanAccessIVR(user);

  const [open, setOpen] = useState(null); // create | recents | pins | today | scratch
  const [todayRows, setTodayRows] = useState([]);
  const [todayLoading, setTodayLoading] = useState(false);
  const [todayCount, setTodayCount] = useState(null);
  const rootRef = useRef(null);

  useEffect(() => {
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(null);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!hasLeads) return undefined;
    let cancelled = false;
    followUpsApi
      .dashboard()
      .then((res) => {
        if (cancelled) return;
        const d = res.data?.data || {};
        setTodayCount((d.today ?? 0) + (d.missed ?? 0));
      })
      .catch(() => {
        if (!cancelled) setTodayCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [hasLeads]);

  const toggle = (id) => setOpen((v) => (v === id ? null : id));

  const loadToday = async () => {
    if (!hasLeads) return;
    setTodayLoading(true);
    try {
      const [todayRes, missedRes] = await Promise.all([
        followUpsApi.list({ type: 'today' }),
        followUpsApi.list({ type: 'missed', limit: 8 }),
      ]);
      const rows = [
        ...(missedRes.data.data || []).map((r) => ({ ...r, _late: true })),
        ...(todayRes.data.data || []).map((r) => ({ ...r, _late: false })),
      ].slice(0, 6);
      setTodayRows(rows);
      setTodayCount(rows.length);
    } catch {
      toast.error('Could not load today agenda');
      setTodayRows([]);
    } finally {
      setTodayLoading(false);
    }
  };

  const openToday = () => {
    toggle('today');
    if (open !== 'today') loadToday();
  };

  const createItems = [
    hasLeads && isAdmin
      ? {
          id: 'customer',
          label: 'New customer',
          hint: 'Add one lead',
          to: '/add-import?action=new',
        }
      : null,
    hasLeads
      ? { id: 'followup', label: 'Follow-ups desk', hint: 'Today & overdue', to: '/follow-ups' }
      : null,
    hasLeads
      ? { id: 'calendar', label: 'Book on calendar', hint: 'Pick a slot', to: '/calendar' }
      : null,
    hasIvr ? { id: 'calls', label: 'Call logs', hint: 'IVR history', to: '/calls' } : null,
    {
      id: 'whatsapp',
      label: 'WhatsApp template',
      hint: 'Quick message',
      to: '/templates/whatsapp',
    },
    { id: 'email', label: 'Email template', hint: 'Draft desk', to: '/templates/email' },
  ].filter(Boolean);

  if (!hasLeads && createItems.length === 0) return null;

  return (
    <div className="work-desk" ref={rootRef} aria-label="Work desk">
      <div className="work-desk__rail">
        {createItems.length > 0 ? (
          <div className="work-desk__slot">
            <button
              type="button"
              className={`work-desk__chip work-desk__chip--create${open === 'create' ? ' is-on' : ''}`}
              aria-expanded={open === 'create'}
              aria-haspopup="menu"
              onClick={() => toggle('create')}
              title="Quick create"
            >
              <span className="work-desk__plus" aria-hidden="true">
                +
              </span>
              <span className="work-desk__chip-label">Create</span>
            </button>
            {open === 'create' ? (
              <div className="work-desk__panel" role="menu">
                <p className="work-desk__panel-title">Quick create</p>
                <ul className="work-desk__menu">
                  {createItems.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="work-desk__menu-item"
                        role="menuitem"
                        onClick={() => {
                          setOpen(null);
                          navigate(item.to);
                        }}
                      >
                        <span className="work-desk__menu-label">{item.label}</span>
                        <span className="work-desk__menu-hint">{item.hint}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {hasLeads ? (
          <div className="work-desk__slot">
            <button
              type="button"
              className={`work-desk__chip${open === 'recents' ? ' is-on' : ''}`}
              aria-expanded={open === 'recents'}
              onClick={() => toggle('recents')}
              title="Recent records"
            >
              Recent
              {shelf.recents.length > 0 ? (
                <span className="work-desk__count">{shelf.recents.length}</span>
              ) : null}
            </button>
            {open === 'recents' ? (
              <div className="work-desk__panel">
                <div className="work-desk__panel-head">
                  <p className="work-desk__panel-title">Recent records</p>
                  {shelf.recents.length > 0 ? (
                    <button
                      type="button"
                      className="work-desk__text-btn"
                      onClick={() => shelf.clearRecents()}
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
                {shelf.recents.length === 0 ? (
                  <p className="work-desk__empty">Open a customer — they land here.</p>
                ) : (
                  <ul className="work-desk__list">
                    {shelf.recents.map((row) => (
                      <li key={row.id}>
                        <Link
                          to={`/leads/${row.id}`}
                          className="work-desk__row"
                          onClick={() => setOpen(null)}
                        >
                          <span className="work-desk__row-name">{row.name}</span>
                          <span className="work-desk__row-meta">
                            {row.status || 'Open'}
                            {row.phone ? ` · ${row.phone}` : ''}
                          </span>
                        </Link>
                        <button
                          type="button"
                          className={`work-desk__star${shelf.isPinned(row.id) ? ' is-on' : ''}`}
                          title={shelf.isPinned(row.id) ? 'Unpin' : 'Pin favorite'}
                          aria-label={shelf.isPinned(row.id) ? 'Unpin' : 'Pin favorite'}
                          onClick={() => {
                            const on = shelf.togglePin(row);
                            toast.success(on ? 'Pinned to favorites' : 'Removed from favorites');
                          }}
                        >
                          ★
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {hasLeads ? (
          <div className="work-desk__slot">
            <button
              type="button"
              className={`work-desk__chip${open === 'pins' ? ' is-on' : ''}`}
              aria-expanded={open === 'pins'}
              onClick={() => toggle('pins')}
              title="Favorites"
            >
              Favorites
              {shelf.pins.length > 0 ? (
                <span className="work-desk__count">{shelf.pins.length}</span>
              ) : null}
            </button>
            {open === 'pins' ? (
              <div className="work-desk__panel">
                <p className="work-desk__panel-title">Favorites</p>
                {shelf.pins.length === 0 ? (
                  <p className="work-desk__empty">Star a recent customer to pin them here.</p>
                ) : (
                  <ul className="work-desk__list">
                    {shelf.pins.map((row) => (
                      <li key={row.id}>
                        <Link
                          to={`/leads/${row.id}`}
                          className="work-desk__row"
                          onClick={() => setOpen(null)}
                        >
                          <span className="work-desk__row-name">{row.name}</span>
                          <span className="work-desk__row-meta">{row.status || 'Open'}</span>
                        </Link>
                        <button
                          type="button"
                          className="work-desk__star is-on"
                          title="Unpin"
                          aria-label="Unpin"
                          onClick={() => {
                            shelf.togglePin(row);
                            toast.success('Removed from favorites');
                          }}
                        >
                          ★
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {hasLeads ? (
          <div className="work-desk__slot">
            <button
              type="button"
              className={`work-desk__chip${open === 'today' ? ' is-on' : ''}`}
              aria-expanded={open === 'today'}
              onClick={openToday}
              title="Today agenda"
            >
              Today
              {todayCount != null && todayCount > 0 ? (
                <span className="work-desk__count work-desk__count--hot">{todayCount}</span>
              ) : null}
            </button>
            {open === 'today' ? (
              <div className="work-desk__panel">
                <div className="work-desk__panel-head">
                  <p className="work-desk__panel-title">Today agenda</p>
                  <Link
                    to="/follow-ups"
                    className="work-desk__text-btn no-underline"
                    onClick={() => setOpen(null)}
                  >
                    Open desk →
                  </Link>
                </div>
                {todayLoading ? (
                  <p className="work-desk__empty">Loading…</p>
                ) : todayRows.length === 0 ? (
                  <p className="work-desk__empty">No due follow-ups — floor is clear.</p>
                ) : (
                  <ul className="work-desk__list">
                    {todayRows.map((row) => (
                      <li key={row.id}>
                        <Link
                          to={
                            row.leadId || row.lead?.id
                              ? `/leads/${row.leadId || row.lead.id}`
                              : '/follow-ups'
                          }
                          className="work-desk__row"
                          onClick={() => setOpen(null)}
                        >
                          <span className="work-desk__row-name">
                            {row.lead?.customerName ||
                              row.customerName ||
                              row.remarks ||
                              'Follow-up'}
                            {row._late ? <span className="work-desk__late"> overdue</span> : null}
                          </span>
                          <span className="work-desk__row-meta">
                            {row.scheduledAt ? formatDate(row.scheduledAt) : 'Today'}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="work-desk__slot">
          <button
            type="button"
            className={`work-desk__chip${open === 'scratch' ? ' is-on' : ''}`}
            aria-expanded={open === 'scratch'}
            onClick={() => toggle('scratch')}
            title="Scratch pad"
          >
            Pad
            {shelf.scratch?.trim() ? <span className="work-desk__dot" aria-hidden="true" /> : null}
          </button>
          {open === 'scratch' ? (
            <div className="work-desk__panel work-desk__panel--scratch">
              <p className="work-desk__panel-title">Scratch pad</p>
              <p className="work-desk__panel-sub">
                Private notes for this company login — not shared with the team.
              </p>
              <textarea
                className="work-desk__scratch"
                value={shelf.scratch}
                onChange={(e) => shelf.setScratch(e.target.value)}
                placeholder="Call scripts, numbers, reminders…"
                rows={5}
                aria-label="Scratch pad notes"
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
