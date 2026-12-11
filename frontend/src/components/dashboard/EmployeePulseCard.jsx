import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi } from '../../api';
import { getApiErrorMessage } from '../../utils/apiError';
import EmptyMotionAvatar from './EmptyMotionAvatar';

const PRESENCE_LABEL = {
  AVAILABLE: 'Available',
  ON_CALL: 'On call',
  AWAY: 'Away',
};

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
 * Dashboard shortcut for Super Admin / Manager — filter one teammate and see
 * today's talk time, remaining follow-ups, and live presence/status.
 */
export default function EmployeePulseCard({ employees = [] }) {
  const options = useMemo(
    () =>
      (employees || [])
        .filter((e) => e?.status === 'ACTIVE' && e.role !== 'SUPER_ADMIN')
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
    [employees]
  );

  const [employeeId, setEmployeeId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pulse, setPulse] = useState(null);

  useEffect(() => {
    if (!employeeId && options.length) {
      setEmployeeId(options[0].id);
    }
  }, [options, employeeId]);

  useEffect(() => {
    if (!employeeId) {
      setPulse(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    reportsApi
      .employeePerformance(employeeId, { date: todayStr() })
      .then((res) => {
        if (!cancelled) setPulse(res.data.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setPulse(null);
          setError(getApiErrorMessage(err, 'Could not load employee pulse'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [employeeId]);

  const fromList = options.find((e) => e.id === employeeId);
  const emp = pulse?.employee || fromList;
  const daily = pulse?.daily;
  const calls = daily?.calls || {};
  const followUps = daily?.followUps || {};
  const presence =
    PRESENCE_LABEL[emp?.presenceStatus] ||
    PRESENCE_LABEL[fromList?.presenceStatus] ||
    'Available';
  const presenceKey = emp?.presenceStatus || fromList?.presenceStatus || 'AVAILABLE';

  return (
    <div className="dash-v2__card emp-pulse" aria-label="Employee pulse filter">
      <div className="dash-v2__card-head">
        <h2>Employee pulse</h2>
        {employeeId ? (
          <Link
            to={`/employees/${employeeId}/performance`}
            className="dash-link no-underline text-xs"
          >
            Full desk →
          </Link>
        ) : null}
      </div>
      <p className="emp-pulse__intro">
        Filter one teammate — today&apos;s talk time, remaining work, and status.
      </p>

      {options.length === 0 ? (
        <EmptyMotionAvatar label="No team yet" hint="Invite sales seats to filter their day" />
      ) : (
        <>
          <label className="emp-pulse__label" htmlFor="emp-pulse-select">
            Teammate
          </label>
          <select
            id="emp-pulse-select"
            className="emp-pulse__select"
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            {options.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name || e.email}
                {e.role ? ` · ${String(e.role).replace(/_/g, ' ')}` : ''}
              </option>
            ))}
          </select>

          {error ? <p className="emp-pulse__error">{error}</p> : null}

          {loading && !pulse ? (
            <p className="emp-pulse__loading">Loading pulse…</p>
          ) : (
            <div className={`emp-pulse__body${loading ? ' is-soft' : ''}`}>
              <div className="emp-pulse__status-row">
                <span className={`emp-pulse__chip emp-pulse__chip--${presenceKey.toLowerCase()}`}>
                  {presence}
                </span>
                <span className="emp-pulse__chip emp-pulse__chip--role">
                  {(emp?.role || '').replace(/_/g, ' ') || 'Teammate'}
                </span>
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

              <div className="emp-pulse__actions">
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
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
