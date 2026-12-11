import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { calendarApi, employeesApi, followUpsApi } from '../../api';
import DeskPage from '../../components/DeskPage';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../utils/apiError';

const EVENT_TYPES = [
  { value: 'MEETING', label: 'Meeting' },
  { value: 'DEADLINE', label: 'Deadline' },
  { value: 'TASK', label: 'Task' },
  { value: 'REMINDER', label: 'Reminder' },
];

function monthMatrix(year, month) {
  const first = new Date(year, month, 1);
  const startPad = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startPad; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function dayIso(year, month, day, time = '10:00') {
  const [hh, mm] = String(time || '10:00').split(':');
  const d = new Date(year, month, day, Number(hh) || 10, Number(mm) || 0, 0, 0);
  return d.toISOString();
}

const emptyForm = {
  title: '',
  type: 'MEETING',
  time: '10:00',
  remarks: '',
  assignAll: true,
  assigneeIds: [],
};

export default function FollowUpCalendar() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [followUps, setFollowUps] = useState([]);
  const [events, setEvents] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const jobs = [
        followUpsApi.list({ type: 'today' }),
        followUpsApi.list({ type: 'pending' }),
        followUpsApi.list({ type: 'missed' }),
        calendarApi.list({ year: cursor.year, month: cursor.month + 1 }),
      ];
      if (isAdmin) jobs.push(employeesApi.list({ status: 'ACTIVE' }));

      const results = await Promise.all(jobs);
      const map = new Map();
      for (const row of [
        ...(results[0].data.data || []),
        ...(results[1].data.data || []),
        ...(results[2].data.data || []),
      ]) {
        map.set(row.id, row);
      }
      setFollowUps([...map.values()]);
      setEvents(results[3].data.data || []);
      if (isAdmin && results[4]) {
        setEmployees(
          (results[4].data.data || []).filter(
            (e) => e.status === 'ACTIVE' && e.role !== 'SUPER_ADMIN'
          )
        );
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load calendar'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor.year, cursor.month, isAdmin]);

  const byDay = useMemo(() => {
    const map = new Map();
    for (const row of followUps) {
      if (!row.scheduledAt) continue;
      const d = new Date(row.scheduledAt);
      if (d.getFullYear() !== cursor.year || d.getMonth() !== cursor.month) continue;
      const key = d.getDate();
      if (!map.has(key)) map.set(key, { followUps: [], events: [] });
      map.get(key).followUps.push(row);
    }
    for (const ev of events) {
      if (!ev.scheduledAt) continue;
      const d = new Date(ev.scheduledAt);
      if (d.getFullYear() !== cursor.year || d.getMonth() !== cursor.month) continue;
      const key = d.getDate();
      if (!map.has(key)) map.set(key, { followUps: [], events: [] });
      map.get(key).events.push(ev);
    }
    return map;
  }, [followUps, events, cursor]);

  const cells = monthMatrix(cursor.year, cursor.month);
  const label = new Date(cursor.year, cursor.month, 1).toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const shift = (delta) => {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const openAssign = (day) => {
    if (!isAdmin || !day) return;
    setSelectedDay(day);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const toggleAssignee = (id) => {
    setForm((f) => {
      const has = f.assigneeIds.includes(id);
      return {
        ...f,
        assignAll: false,
        assigneeIds: has ? f.assigneeIds.filter((x) => x !== id) : [...f.assigneeIds, id],
      };
    });
  };

  const submitAssign = async (e) => {
    e.preventDefault();
    if (!selectedDay) return;
    setSaving(true);
    try {
      const res = await calendarApi.create({
        title: form.title.trim(),
        type: form.type,
        scheduledAt: dayIso(cursor.year, cursor.month, selectedDay, form.time),
        remarks: form.remarks.trim(),
        assignAll: form.assignAll,
        assigneeIds: form.assignAll ? [] : form.assigneeIds,
      });
      toast.success(res.data?.message || 'Assigned with notifications');
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not assign'));
    } finally {
      setSaving(false);
    }
  };

  const removeEvent = async (id) => {
    if (!isAdmin) return;
    try {
      await calendarApi.remove(id);
      toast.success('Event removed');
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not remove'));
    }
  };

  const dayDetail = selectedDay ? byDay.get(selectedDay) : null;

  return (
    <DeskPage
      kicker="Desk"
      title="Calendar"
      subtitle={
        isAdmin
          ? 'Pick a date to assign meetings, deadlines, or tasks — with remarks and notifications.'
          : 'Your follow-ups and assigned meetings by day.'
      }
      actions={
        <div className="flex gap-2 flex-wrap">
          <button type="button" className="btn-secondary" onClick={() => shift(-1)}>
            Prev
          </button>
          <button type="button" className="btn-secondary" onClick={() => shift(1)}>
            Next
          </button>
          {isAdmin ? (
            <button type="button" className="btn-primary" onClick={() => openAssign(now.getDate())}>
              Assign on date
            </button>
          ) : null}
        </div>
      }
    >
      {error ? <div className="alert-error mb-4">{error}</div> : null}
      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card cal-desk">
          <p className="font-semibold text-main mb-3">{label}</p>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              const bucket = day ? byDay.get(day) : null;
              const fu = bucket?.followUps || [];
              const ev = bucket?.events || [];
              const count = fu.length + ev.length;
              return (
                <button
                  key={`${cursor.month}-${i}`}
                  type="button"
                  disabled={!day}
                  onClick={() => {
                    if (!day) return;
                    if (isAdmin) openAssign(day);
                    else setSelectedDay(day);
                  }}
                  className={`cal-desk__cell${day ? '' : ' is-empty'}${
                    day === selectedDay ? ' is-selected' : ''
                  }`}
                >
                  {day ? <p className="cal-desk__day">{day}</p> : null}
                  {ev.slice(0, 2).map((row) => (
                    <span key={row.id} className="cal-desk__chip cal-desk__chip--event">
                      {row.type === 'DEADLINE' ? 'Deadline' : row.title}
                    </span>
                  ))}
                  {fu.slice(0, ev.length ? 1 : 2).map((row) => (
                    <span key={row.id} className="cal-desk__chip">
                      {row.lead?.customerName || 'Follow-up'}
                    </span>
                  ))}
                  {count > 2 ? <p className="cal-desk__more">+{count - 2}</p> : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!isAdmin && selectedDay && dayDetail ? (
        <div className="card mt-4">
          <p className="font-semibold text-main mb-2">
            {label.split(' ')[0]} {selectedDay}
          </p>
          <ul className="space-y-2">
            {(dayDetail.events || []).map((ev) => (
              <li key={ev.id} className="text-sm text-main">
                <strong>{ev.type}</strong> · {ev.title}
                {ev.remarks ? <span className="text-muted"> — {ev.remarks}</span> : null}
              </li>
            ))}
            {(dayDetail.followUps || []).map((row) => (
              <li key={row.id}>
                <Link
                  to={row.leadId ? `/leads/${row.leadId}` : '/follow-ups'}
                  className="text-sm"
                  style={{ color: 'var(--primary)' }}
                >
                  {row.lead?.customerName || 'Follow-up'}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Modal
        open={modalOpen && isAdmin}
        onClose={() => !saving && setModalOpen(false)}
        title={
          selectedDay
            ? `Assign · ${new Date(cursor.year, cursor.month, selectedDay).toLocaleDateString(
                'en-IN',
                {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                }
              )}`
            : 'Assign on calendar'
        }
        size="md"
      >
        <form onSubmit={submitAssign} className="cal-assign space-y-3">
          <input
            className="input w-full"
            placeholder="Title *"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              className="input"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <input
              className="input"
              type="time"
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
            />
          </div>
          <textarea
            className="input w-full min-h-[88px]"
            placeholder="Remarks (optional)"
            value={form.remarks}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
          />

          <div className="cal-assign__who">
            <label className="cal-assign__check">
              <input
                type="checkbox"
                checked={form.assignAll}
                onChange={(e) =>
                  setForm({
                    ...form,
                    assignAll: e.target.checked,
                    assigneeIds: e.target.checked ? [] : form.assigneeIds,
                  })
                }
              />
              All employees
            </label>
            {!form.assignAll ? (
              <div className="cal-assign__list">
                {employees.map((emp) => (
                  <label key={emp.id} className="cal-assign__check">
                    <input
                      type="checkbox"
                      checked={form.assigneeIds.includes(emp.id)}
                      onChange={() => toggleAssignee(emp.id)}
                    />
                    {emp.name}
                  </label>
                ))}
                {employees.length === 0 ? (
                  <p className="text-xs text-muted">No active teammates yet.</p>
                ) : null}
              </div>
            ) : null}
          </div>

          {selectedDay && dayDetail?.events?.length ? (
            <div className="cal-assign__existing">
              <p className="text-xs font-bold text-muted mb-1">Already on this day</p>
              <ul className="space-y-1">
                {dayDetail.events.map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      {ev.type}: {ev.title}
                    </span>
                    <button
                      type="button"
                      className="dash-link text-xs"
                      onClick={() => removeEvent(ev.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <button type="submit" className="btn-primary w-full font-bold" disabled={saving}>
            {saving ? 'Sending…' : 'Assign + notify'}
          </button>
        </form>
      </Modal>
    </DeskPage>
  );
}
