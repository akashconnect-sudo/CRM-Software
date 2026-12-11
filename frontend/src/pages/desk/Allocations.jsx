import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { employeesApi, leadsApi, teamsApi } from '../../api';
import DeskPage from '../../components/DeskPage';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import Avatar from '../../components/Avatar';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../utils/apiError';
import { SOURCE_LABELS, STATUS_LABELS } from '../../utils/constants';

function designationLabel(v) {
  if (!v) return '—';
  return String(v)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function Allocations() {
  const toast = useToast();
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [waiting, setWaiting] = useState([]);
  const [teams, setTeams] = useState([]);
  const [assignmentTeamId, setAssignmentTeamId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [owners, setOwners] = useState({});
  const [assigningId, setAssigningId] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkTeamId, setBulkTeamId] = useState('');
  const [bulkMembers, setBulkMembers] = useState({});
  const [bulkMode, setBulkMode] = useState('ROUND_ROBIN');
  const [autoTeam, setAutoTeam] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [empRes, waitRes, teamRes] = await Promise.all([
        employeesApi.list({ status: 'ACTIVE' }),
        leadsApi.list({ assignedToId: 'unassigned', limit: 100, page: 1 }),
        teamsApi.list(),
      ]);
      const people = (empRes.data.data || []).filter(
        (e) => e.role === 'SALES_EMPLOYEE' || e.role === 'MANAGER'
      );
      setEmployees(people);
      setWaiting(Array.isArray(waitRes.data.data) ? waitRes.data.data : []);
      const payload = teamRes.data.data || {};
      setTeams(payload.teams || []);
      setAssignmentTeamId(payload.assignmentTeamId || null);
      const nextOwners = {};
      (waitRes.data.data || []).forEach((l) => {
        nextOwners[l.id] = '';
      });
      setOwners(nextOwners);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load allocations'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openByUser = useMemo(() => {
    const map = new Map();
    for (const t of teams) {
      for (const m of t.members || []) map.set(m.id, m.openLeadCount ?? 0);
    }
    return map;
  }, [teams]);

  const selectedTeam = teams.find((t) => t.id === bulkTeamId);

  const assignOne = async (leadId) => {
    const employeeId = owners[leadId];
    if (!employeeId) {
      toast.error('Choose an owner');
      return;
    }
    setAssigningId(leadId);
    try {
      await leadsApi.assign(leadId, employeeId);
      toast.success('Customer assigned');
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Assign failed'));
    } finally {
      setAssigningId(null);
    }
  };

  const openBulk = () => {
    setBulkTeamId(teams[0]?.id || '');
    setBulkMode('ROUND_ROBIN');
    setAutoTeam(Boolean(assignmentTeamId));
    setBulkMembers({});
    setBulkOpen(true);
  };

  useEffect(() => {
    if (!bulkOpen || !selectedTeam) return;
    const next = {};
    (selectedTeam.members || []).forEach((m) => {
      next[m.id] = true;
    });
    setBulkMembers(next);
  }, [bulkOpen, bulkTeamId]); // eslint-disable-line react-hooks/exhaustive-deps

  const runBulk = async () => {
    const memberIds = Object.entries(bulkMembers)
      .filter(([, on]) => on)
      .map(([id]) => id);
    if (!memberIds.length) {
      toast.error('Pick at least one teammate');
      return;
    }
    setSaving(true);
    try {
      const res = await teamsApi.assignWaiting({
        memberIds,
        mode: bulkMode,
        teamId: bulkTeamId || undefined,
        autoAssignToTeam: autoTeam,
      });
      toast.success(res.data.message || 'Assigned');
      setBulkOpen(false);
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not assign'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DeskPage
      kicker="Desk"
      title="Allocations"
      subtitle="Give every waiting customer an owner. Share work across a team without guessing."
      actions={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary font-bold text-sm"
            onClick={openBulk}
            disabled={!waiting.length}
          >
            Assign waiting leads
          </button>
          <Link to="/employees" className="btn-secondary text-sm no-underline">
            Open Team
          </Link>
        </div>
      }
    >
      {error ? <div className="alert-error mb-4">{error}</div> : null}
      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <section className="card p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-extrabold text-main">Waiting for an owner</h2>
              <span className="text-xs font-bold text-muted tabular-nums">{waiting.length}</span>
            </div>
            {!waiting.length ? (
              <p className="text-sm text-muted py-6 text-center">
                Nobody is waiting. New unassigned customers appear here.
              </p>
            ) : (
              <ul className="space-y-3">
                {waiting.map((lead) => {
                  const owner = employees.find((e) => e.id === owners[lead.id]);
                  return (
                    <li
                      key={lead.id}
                      className="rounded-xl border border-default p-3 flex flex-wrap items-center gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-main truncate">{lead.customerName}</p>
                        <p className="text-xs text-muted">
                          {lead.phone}
                          {' · '}
                          {SOURCE_LABELS[lead.source] || lead.source}
                          {' · '}
                          {STATUS_LABELS[lead.status] || lead.status}
                        </p>
                      </div>
                      <select
                        className="input max-w-[13rem]"
                        value={owners[lead.id] || ''}
                        onChange={(e) => setOwners((o) => ({ ...o, [lead.id]: e.target.value }))}
                      >
                        <option value="">Choose owner</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name} · {designationLabel(emp.designation)}
                          </option>
                        ))}
                      </select>
                      {owner ? (
                        <Avatar id={owner.id} name={owner.name} gender={owner.gender} size="sm" />
                      ) : null}
                      <button
                        type="button"
                        className="btn-primary text-sm font-bold"
                        disabled={assigningId === lead.id}
                        onClick={() => assignOne(lead.id)}
                      >
                        {assigningId === lead.id ? 'Saving…' : 'Assign'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card p-4">
            <h2 className="font-extrabold text-main mb-3">Team workload</h2>
            {!employees.length ? (
              <p className="text-sm text-muted">Add teammates under Team first.</p>
            ) : (
              <ul className="space-y-2">
                {employees.map((emp) => (
                  <li
                    key={emp.id}
                    className="flex items-center gap-3 py-2 border-b border-default last:border-0"
                  >
                    <Avatar id={emp.id} name={emp.name} gender={emp.gender} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-main truncate">{emp.name}</p>
                      <p className="text-xs text-muted">{designationLabel(emp.designation)}</p>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-muted">
                      {openByUser.get(emp.id) ?? 0} open
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {assignmentTeamId ? (
              <p className="text-xs text-muted mt-3">
                Auto-assign team is on for{' '}
                <strong className="text-main">
                  {teams.find((t) => t.id === assignmentTeamId)?.name || 'a team'}
                </strong>
                .
              </p>
            ) : null}
          </section>
        </div>
      )}

      <Modal
        open={bulkOpen}
        onClose={() => !saving && setBulkOpen(false)}
        title="Assign waiting leads"
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-muted uppercase tracking-wide">Team</label>
            <select
              className="input mt-1"
              value={bulkTeamId}
              onChange={(e) => setBulkTeamId(e.target.value)}
            >
              {!teams.length ? <option value="">No teams yet</option> : null}
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-xs font-bold text-muted uppercase tracking-wide mb-2">Members</p>
            {!selectedTeam?.members?.length ? (
              <p className="text-sm text-muted">This team has no members.</p>
            ) : (
              <ul className="space-y-2 max-h-48 overflow-y-auto">
                {selectedTeam.members.map((m) => (
                  <li key={m.id}>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(bulkMembers[m.id])}
                        onChange={(e) =>
                          setBulkMembers((prev) => ({ ...prev, [m.id]: e.target.checked }))
                        }
                      />
                      <Avatar id={m.id} name={m.name} gender={m.gender} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold text-main block truncate">{m.name}</span>
                        <span className="text-xs text-muted">
                          {designationLabel(m.designation)} · {m.openLeadCount ?? 0} open
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="text-xs font-bold text-muted uppercase tracking-wide mb-2">
              How to share
            </p>
            <div className="flex flex-wrap gap-3 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="mode"
                  checked={bulkMode === 'ROUND_ROBIN'}
                  onChange={() => setBulkMode('ROUND_ROBIN')}
                />
                One by one in turn
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="mode"
                  checked={bulkMode === 'FEWEST_OPEN'}
                  onChange={() => setBulkMode('FEWEST_OPEN')}
                />
                Whoever has the fewest open leads
              </label>
            </div>
          </div>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoTeam}
              onChange={(e) => setAutoTeam(e.target.checked)}
              className="mt-1"
            />
            <span>
              Automatically assign every new lead to this team
              <span className="block text-xs text-muted">
                Uses the same Lead assignment setting as Settings (round robin on this team).
              </span>
            </span>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary font-bold"
              disabled={saving}
              onClick={runBulk}
            >
              {saving ? 'Assigning…' : 'Assign now'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() =>
                navigate(`/employees?action=add&teamId=${encodeURIComponent(bulkTeamId || '')}`)
              }
            >
              Add a team member
            </button>
          </div>
        </div>
      </Modal>
    </DeskPage>
  );
}
