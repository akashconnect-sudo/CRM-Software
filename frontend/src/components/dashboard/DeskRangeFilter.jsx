import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { employeesApi, teamsApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import {
  DESK_FOCUS_OPTIONS,
  RANGE_PRESETS,
  resolvePreset,
  useCrmRange,
} from '../../context/CrmRangeContext';

/**
 * Topbar filter trigger + full slide-over desk filter slider.
 * Responsive: full-height sheet on phone, right drawer on tablet/desktop.
 */
export default function DeskRangeFilter({ variant = 'topbar' }) {
  const { isAdmin } = useAuth();
  const {
    active,
    preset,
    customFrom,
    customTo,
    teamId,
    employeeId,
    focuses,
    filterSummary,
    filterCount,
    applyDeskFilters,
    clearRange,
  } = useCrmRange();

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [teams, setTeams] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const rootRef = useRef(null);
  const topbar = variant === 'topbar';

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.documentElement.classList.add('desk-filter-open');
    document.body.classList.add('desk-filter-open');
    const prev = document.body.style.overflow;
    const narrow = window.matchMedia('(max-width: 900px)').matches;
    if (narrow) document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('desk-filter-open');
      document.body.classList.remove('desk-filter-open');
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    setDraft({
      preset,
      customFrom,
      customTo,
      active,
      teamId,
      employeeId,
      focuses: [...focuses],
    });
    return undefined;
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- snapshot when opened

  useEffect(() => {
    if (!open || !isAdmin) return undefined;
    let cancelled = false;
    setLoadingLists(true);
    Promise.all([
      teamsApi.list().catch(() => ({ data: { data: [] } })),
      employeesApi.list({ status: 'ACTIVE' }).catch(() => ({ data: { data: [] } })),
    ])
      .then(([tRes, eRes]) => {
        if (cancelled) return;
        setTeams(Array.isArray(tRes?.data?.data) ? tRes.data.data : []);
        setEmployees(Array.isArray(eRes?.data?.data) ? eRes.data.data : []);
      })
      .finally(() => {
        if (!cancelled) setLoadingLists(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isAdmin]);

  const seatOptions = useMemo(() => {
    const list = employees || [];
    if (!draft?.teamId) return list;
    const team = teams.find((t) => t.id === draft.teamId);
    if (!team?.members?.length) return list;
    const ids = new Set(team.members.map((m) => m.id || m.userId).filter(Boolean));
    return list.filter((e) => ids.has(e.id));
  }, [employees, teams, draft?.teamId]);

  const openSlider = () => setOpen(true);
  const closeSlider = () => setOpen(false);

  const patchDraft = (partial) => setDraft((d) => ({ ...(d || {}), ...partial }));

  const toggleDraftFocus = (id) => {
    setDraft((d) => {
      const cur = Array.isArray(d?.focuses) ? d.focuses : [];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return { ...d, focuses: next };
    });
  };

  const apply = () => {
    if (!draft) {
      closeSlider();
      return;
    }
    applyDeskFilters({
      preset: draft.preset,
      customFrom: draft.customFrom,
      customTo: draft.customTo,
      active: true,
      teamId: draft.teamId || '',
      employeeId: draft.employeeId || '',
      focuses: draft.focuses || [],
    });
    closeSlider();
  };

  const clearAll = () => {
    clearRange();
    closeSlider();
  };

  const slider =
    open && draft
      ? createPortal(
          <div className="desk-filter-root" role="presentation">
            <button
              type="button"
              className="desk-filter-backdrop"
              aria-label="Close filter"
              onClick={closeSlider}
            />
            <aside
              className="desk-filter-slider"
              role="dialog"
              aria-modal="true"
              aria-label="Desk filters"
            >
              <header className="desk-filter-slider__head">
                <div>
                  <p className="desk-filter-slider__kicker">Desk filter</p>
                  <h2 className="desk-filter-slider__title">Slice this floor</h2>
                </div>
                <button
                  type="button"
                  className="desk-filter-slider__close"
                  aria-label="Close"
                  onClick={closeSlider}
                >
                  ×
                </button>
              </header>

              <div className="desk-filter-slider__body">
                <section className="desk-filter-block">
                  <h3 className="desk-filter-block__title">Date range</h3>
                  <div className="desk-filter-chips">
                    {RANGE_PRESETS.filter((p) => p.id !== 'custom').map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`desk-filter-chip${
                          draft.preset === p.id ? ' is-active' : ''
                        }`}
                        onClick={() => {
                          const r = resolvePreset(p.id);
                          patchDraft({
                            preset: p.id,
                            active: true,
                            customFrom: r.from,
                            customTo: r.to,
                          });
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="desk-filter-dates">
                    <label className="desk-filter-field">
                      <span>From</span>
                      <input
                        type="date"
                        value={draft.customFrom}
                        max={draft.customTo}
                        onChange={(e) =>
                          patchDraft({
                            customFrom: e.target.value,
                            preset: 'custom',
                            active: true,
                          })
                        }
                      />
                    </label>
                    <label className="desk-filter-field">
                      <span>To</span>
                      <input
                        type="date"
                        value={draft.customTo}
                        min={draft.customFrom}
                        onChange={(e) =>
                          patchDraft({
                            customTo: e.target.value,
                            preset: 'custom',
                            active: true,
                          })
                        }
                      />
                    </label>
                  </div>
                </section>

                {isAdmin ? (
                  <section className="desk-filter-block">
                    <h3 className="desk-filter-block__title">Team &amp; seat</h3>
                    {loadingLists ? (
                      <p className="desk-filter-muted">Loading seats…</p>
                    ) : (
                      <div className="desk-filter-selects">
                        <label className="desk-filter-field">
                          <span>Team</span>
                          <select
                            value={draft.teamId || ''}
                            onChange={(e) =>
                              patchDraft({
                                teamId: e.target.value,
                                employeeId: '',
                              })
                            }
                          >
                            <option value="">All teams</option>
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="desk-filter-field">
                          <span>Employee</span>
                          <select
                            value={draft.employeeId || ''}
                            onChange={(e) => patchDraft({ employeeId: e.target.value })}
                          >
                            <option value="">Everyone</option>
                            {seatOptions.map((e) => (
                              <option key={e.id} value={e.id}>
                                {e.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}
                  </section>
                ) : null}

                <section className="desk-filter-block">
                  <h3 className="desk-filter-block__title">What to show</h3>
                  <p className="desk-filter-muted">
                    Pick follow-ups, calls, pending / completed, and hot–cold pulse.
                  </p>
                  <div className="desk-filter-chips desk-filter-chips--wrap">
                    {DESK_FOCUS_OPTIONS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`desk-filter-chip${
                          draft.focuses?.includes(f.id) ? ' is-active' : ''
                        }`}
                        onClick={() => toggleDraftFocus(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              <footer className="desk-filter-slider__foot">
                <button type="button" className="desk-filter-clear" onClick={clearAll}>
                  Clear all
                </button>
                <button type="button" className="btn-primary text-sm font-bold" onClick={apply}>
                  Apply filter
                </button>
              </footer>
            </aside>
          </div>,
          document.body
        )
      : null;

  return (
    <div
      className={`desk-range${topbar ? ' desk-range--topbar' : ''}${
        filterCount > 0 ? ' is-on' : ''
      }${open ? ' is-open' : ''}`}
      ref={rootRef}
    >
      <button
        type="button"
        className="desk-range__trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Desk filter: ${filterSummary}`}
        onClick={openSlider}
      >
        <span className="desk-range__cal" aria-hidden="true">
          <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
            <rect
              x="2.5"
              y="4"
              width="15"
              height="13"
              rx="2.2"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <path
              d="M2.5 8h15M7 2.5v3M13 2.5v3"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
        {topbar ? (
          <span className="desk-range__inline">
            <span className="desk-range__inline-label">Filter</span>
            <span className="desk-range__inline-value">
              {filterCount > 0 ? filterSummary : 'All time'}
            </span>
          </span>
        ) : (
          <span className="desk-range__meta">
            <span className="desk-range__kicker">Desk range</span>
            <span className="desk-range__value">
              {filterCount > 0 ? filterSummary : 'All time'}
            </span>
          </span>
        )}
        {filterCount > 0 ? (
          <span className="desk-range__badge" aria-hidden="true">
            {filterCount}
          </span>
        ) : (
          <span className="desk-range__chev" aria-hidden="true">
            ▾
          </span>
        )}
      </button>
      {slider}
    </div>
  );
}
