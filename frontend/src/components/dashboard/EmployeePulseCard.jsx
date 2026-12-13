import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi, teamsApi } from '../../api';
import { getApiErrorMessage } from '../../utils/apiError';
import EmptyMotionAvatar from './EmptyMotionAvatar';

const PRESENCE_LABEL = {
  AVAILABLE: 'Available',
  ON_CALL: 'On call',
  AWAY: 'Away',
};

const ALL_TEAM = '__all__';
const NO_TEAM = '__none__';

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatTalkTime(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

/**
 * Dashboard shortcut for Super Admin / Manager —
 * filter by team (whole team) or one employee inside that team.
 */
export default function EmployeePulseCard({ employees = [], variant = 'rail' }) {
  const [teams, setTeams] = useState([]);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [teamId, setTeamId] = useState('');
  const [employeeId, setEmployeeId] = useState(ALL_TEAM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pulse, setPulse] = useState(null);

  const flatEmployees = useMemo(
    () =>
      (employees || [])
        .filter((e) => e?.status === 'ACTIVE' && e.role !== 'SUPER_ADMIN')
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
    [employees]
  );

  useEffect(() => {
    let cancelled = false;
    setTeamsLoading(true);
    teamsApi
      .list()
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.data?.teams || res.data?.data || [];
        setTeams(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setTeams([]);
      })
      .finally(() => {
        if (!cancelled) setTeamsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (teamId || teamsLoading) return;
    if (teams.length) setTeamId(teams[0].id);
    else if (flatEmployees.length) setTeamId(NO_TEAM);
  }, [teams, teamsLoading, teamId, flatEmployees.length]);

  const memberOptions = useMemo(() => {
    if (teamId && teamId !== NO_TEAM) {
      const team = teams.find((t) => t.id === teamId);
      return (team?.members || [])
        .filter((m) => m?.status === 'ACTIVE')
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    }
    return flatEmployees;
  }, [teamId, teams, flatEmployees]);

  useEffect(() => {
    setEmployeeId(ALL_TEAM);
  }, [teamId]);

  useEffect(() => {
    if (!teamId) {
      setPulse(null);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    const date = todayStr();
    const run =
      teamId === NO_TEAM
        ? employeeId && employeeId !== ALL_TEAM
          ? reportsApi.employeePerformance(employeeId, { date }).then((res) => {
              const data = res.data.data;
              return {
                team: { id: NO_TEAM, name: 'All seats' },
                scope: 'employee',
                employee: data.employee,
                members: data.employee ? [data.employee] : [],
                selectedDate: data.selectedDate,
                daily: {
                  calls: data.daily?.calls || {},
                  followUps: data.daily?.followUps || {},
                  openLeads: data.daily?.openLeads || 0,
                  presence: null,
                },
              };
            })
          : Promise.resolve(null)
        : reportsApi
            .teamPerformance(teamId, {
              date,
              ...(employeeId && employeeId !== ALL_TEAM ? { employeeId } : {}),
            })
            .then((res) => res.data.data);

    run
      .then((data) => {
        if (!cancelled) setPulse(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setPulse(null);
          setError(getApiErrorMessage(err, 'Could not load team pulse'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [teamId, employeeId]);

  const isTeamScope = !employeeId || employeeId === ALL_TEAM;
  const daily = pulse?.daily;
  const calls = daily?.calls || {};
  const followUps = daily?.followUps || {};
  const emp = pulse?.employee;
  const presenceKey = isTeamScope
    ? null
    : emp?.presenceStatus ||
      memberOptions.find((m) => m.id === employeeId)?.presenceStatus ||
      'AVAILABLE';
  const presence = presenceKey ? PRESENCE_LABEL[presenceKey] || 'Available' : null;
  const teamPresence = daily?.presence;

  const showEmpty = !teamsLoading && teams.length === 0 && flatEmployees.length === 0;

  const wrapClass =
    variant === 'side'
      ? 'dash-v2__card emp-pulse emp-pulse--side'
      : variant === 'band'
        ? 'dash-v2__card emp-pulse emp-pulse--band'
        : 'dash-v2__card emp-pulse';

  return (
    <div className={wrapClass} aria-label="Team pulse filter">
      <div className="dash-v2__card-head">
        <h2>Team pulse</h2>
        {teamId && teamId !== NO_TEAM ? (
          <Link to="/employees" className="dash-link no-underline text-xs">
            Manage teams →
          </Link>
        ) : employeeId && employeeId !== ALL_TEAM ? (
          <Link
            to={`/employees/${employeeId}/performance`}
            className="dash-link no-underline text-xs"
          >
            Full desk →
          </Link>
        ) : (
          <Link to="/employees" className="dash-link no-underline text-xs">
            Team →
          </Link>
        )}
      </div>
      <p className="emp-pulse__intro">
        {variant === 'side'
          ? 'Team or one seat — talk time, remaining work, status.'
          : "Filter a team — whole roster or one seat — today's talk time, remaining work, and status."}
      </p>

      {showEmpty ? (
        <EmptyMotionAvatar
          label="No team yet"
          hint={variant === 'side' ? 'Invite sales seats' : 'Create a team or invite sales seats'}
        />
      ) : (
        <>
          <div className="emp-pulse__filters">
            <div className="emp-pulse__field">
              <label className="emp-pulse__label" htmlFor="emp-pulse-team">
                Team
              </label>
              <select
                id="emp-pulse-team"
                className="emp-pulse__select"
                value={teamId}
                disabled={teamsLoading}
                onChange={(e) => setTeamId(e.target.value)}
              >
                {teamsLoading ? <option value="">Loading teams…</option> : null}
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({(t.members || []).filter((m) => m.status === 'ACTIVE').length})
                  </option>
                ))}
                {flatEmployees.length > 0 ? (
                  <option value={NO_TEAM}>All seats (no team filter)</option>
                ) : null}
              </select>
            </div>

            <div className="emp-pulse__field">
              <label className="emp-pulse__label" htmlFor="emp-pulse-member">
                Employee
              </label>
              <select
                id="emp-pulse-member"
                className="emp-pulse__select"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                disabled={teamId === NO_TEAM && memberOptions.length === 0}
              >
                {teamId !== NO_TEAM ? (
                  <option value={ALL_TEAM}>Entire team</option>
                ) : (
                  <option value={ALL_TEAM} disabled>
                    Pick one employee
                  </option>
                )}
                {memberOptions.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name || e.email}
                    {e.role ? ` · ${String(e.role).replace(/_/g, ' ')}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {teamId === NO_TEAM && employeeId === ALL_TEAM ? (
            <p className="emp-pulse__hint">Pick one employee, or choose a team to see everyone.</p>
          ) : null}

          {error ? <p className="emp-pulse__error">{error}</p> : null}

          {loading && !pulse ? (
            <p className="emp-pulse__loading">Loading pulse…</p>
          ) : pulse ? (
            <div className={`emp-pulse__body${loading ? ' is-soft' : ''}`}>
              <div className="emp-pulse__status-row">
                {isTeamScope ? (
                  <>
                    <span className="emp-pulse__chip emp-pulse__chip--role">
                      {pulse.team?.name || 'Team'} · {pulse.members?.length || 0} seats
                    </span>
                    {teamPresence ? (
                      <>
                        <span className="emp-pulse__chip emp-pulse__chip--available">
                          {teamPresence.available} available
                        </span>
                        <span className="emp-pulse__chip emp-pulse__chip--on_call">
                          {teamPresence.onCall} on call
                        </span>
                        {teamPresence.away > 0 ? (
                          <span className="emp-pulse__chip emp-pulse__chip--away">
                            {teamPresence.away} away
                          </span>
                        ) : null}
                      </>
                    ) : null}
                  </>
                ) : (
                  <>
                    <span
                      className={`emp-pulse__chip emp-pulse__chip--${String(presenceKey).toLowerCase()}`}
                    >
                      {presence}
                    </span>
                    <span className="emp-pulse__chip emp-pulse__chip--role">
                      {emp?.name || 'Teammate'}
                      {emp?.role ? ` · ${String(emp.role).replace(/_/g, ' ')}` : ''}
                    </span>
                  </>
                )}
              </div>

              <div className="emp-pulse__grid">
                <div className="emp-pulse__stat">
                  <p className="emp-pulse__stat-label">Talked today</p>
                  <p className="emp-pulse__stat-value">{calls.received ?? 0}</p>
                  <p className="emp-pulse__stat-hint">answered calls</p>
                </div>
                <div className="emp-pulse__stat">
                  <p className="emp-pulse__stat-label">Talk time</p>
                  <p className="emp-pulse__stat-value emp-pulse__stat-value--sm">
                    {formatTalkTime(calls.talkSeconds)}
                  </p>
                  <p className="emp-pulse__stat-hint">on answered</p>
                </div>
                <div className="emp-pulse__stat">
                  <p className="emp-pulse__stat-label">Remaining</p>
                  <p className="emp-pulse__stat-value">{followUps.remaining ?? 0}</p>
                  <p className="emp-pulse__stat-hint">
                    {followUps.pendingToday ?? 0} today · {followUps.missed ?? 0} overdue
                  </p>
                </div>
                <div className="emp-pulse__stat">
                  <p className="emp-pulse__stat-label">Open pipeline</p>
                  <p className="emp-pulse__stat-value">{daily?.openLeads ?? 0}</p>
                  <p className="emp-pulse__stat-hint">
                    {calls.missed ?? 0} missed · {calls.total ?? 0} total calls
                  </p>
                </div>
              </div>

              {isTeamScope && (pulse.members || []).length > 0 ? (
                <ul className="emp-pulse__roster" aria-label="Team roster status">
                  {(pulse.members || []).slice(0, 8).map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        className="emp-pulse__roster-btn"
                        onClick={() => setEmployeeId(m.id)}
                      >
                        <span className="emp-pulse__roster-name">{m.name}</span>
                        <span
                          className={`emp-pulse__chip emp-pulse__chip--${String(
                            m.presenceStatus || 'AVAILABLE'
                          ).toLowerCase()}`}
                        >
                          {PRESENCE_LABEL[m.presenceStatus] || 'Available'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="emp-pulse__actions">
                {!isTeamScope ? (
                  <>
                    <Link
                      to={`/follow-ups?employeeId=${encodeURIComponent(employeeId)}`}
                      className="btn-secondary text-xs no-underline"
                    >
                      Their follow-ups
                    </Link>
                    <Link
                      to={`/calls?employeeId=${encodeURIComponent(employeeId)}`}
                      className="btn-primary text-xs no-underline"
                    >
                      Call logs
                    </Link>
                  </>
                ) : (
                  <>
                    <Link to="/follow-ups" className="btn-secondary text-xs no-underline">
                      Follow-ups
                    </Link>
                    <Link to="/calls" className="btn-primary text-xs no-underline">
                      Call logs
                    </Link>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
