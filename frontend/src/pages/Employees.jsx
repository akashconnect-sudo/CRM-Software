import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { employeesApi, teamsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import ImportEmployeesModal from '../components/ImportEmployeesModal';
import ConfirmDialog from '../components/ConfirmDialog';
import Avatar from '../components/Avatar';
import { getApiErrorMessage } from '../utils/apiError';
import { openLeadLabel } from '../utils/pluralize';
import { PERFORMANCE_ROLES } from '../utils/constants';
import {
  getPlanLimits,
  planUserLimitLabel,
  planManagerLimitLabel,
  remainingUserSlots,
  remainingManagerSlots,
} from '../utils/planLimits';

const ROLE_OPTIONS = [
  { value: 'SALES_EMPLOYEE', label: 'Sales Employee' },
  { value: 'MANAGER', label: 'Manager' },
];

const DESIGNATION_LABELS = {
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  TEAM_LEADER: 'Team Leader',
  SALES_EXECUTIVE: 'Sales Executive',
  TELECALLER: 'Telecaller',
  SUPPORT_EXECUTIVE: 'Support Executive',
};

const PRESENCE = [
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'ON_CALL', label: 'On call' },
  { value: 'AWAY', label: 'Away' },
];

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  password: '',
  role: 'SALES_EMPLOYEE',
  department: 'Sales',
  ivrAgentId: '',
  ivrExtension: '',
  status: 'ACTIVE',
  gender: '',
  teamId: '',
};

function designationLabel(v) {
  if (!v) return '—';
  return DESIGNATION_LABELS[v] || String(v).replace(/_/g, ' ');
}

function presenceClass(v) {
  if (v === 'ON_CALL') return 'team-presence team-presence--call';
  if (v === 'AWAY') return 'team-presence team-presence--away';
  return 'team-presence team-presence--available';
}

export default function Employees() {
  const { user, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const [employees, setEmployees] = useState([]);
  const [teams, setTeams] = useState([]);
  const [seats, setSeats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [presenceBusy, setPresenceBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [empRes, teamRes] = await Promise.all([employeesApi.list(), teamsApi.list()]);
      setEmployees(empRes.data.data || []);
      setSeats(empRes.data.seats || null);
      setTeams(teamRes.data.data?.teams || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not load team'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // Intentionally once on mount — load closes over stable toast/api helpers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      openCreate(searchParams.get('teamId') || '');
    }
  }, [searchParams]);

  const openCreate = (preTeamId = '') => {
    setEditId(null);
    setForm({ ...emptyForm, teamId: preTeamId || '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (emp) => {
    setEditId(emp.id);
    setForm({
      name: emp.name,
      email: emp.email,
      phone: emp.phone || '',
      password: '',
      role: emp.role,
      department: emp.department || '',
      ivrAgentId: emp.ivrAgentId || '',
      ivrExtension: emp.ivrExtension || '',
      status: emp.status,
      gender: emp.gender || '',
      teamId: emp.teamMemberships?.[0]?.teamId || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const data = { ...form };
      if (!data.password) delete data.password;
      if (editId) {
        const rest = { ...data };
        delete rest.teamId;
        await employeesApi.update(editId, rest);
        toast.success('Team member updated');
      } else {
        const res = await employeesApi.create(data);
        if (res.data?.emailSent === false) {
          toast.error(
            res.data?.message ||
              'Member saved, but credentials email failed. Share the password manually.'
          );
        } else {
          toast.success(
            res.data?.message || 'Team member added. Login credentials emailed to their address.'
          );
        }
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Save failed');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await employeesApi.remove(deleteTarget.id);
      toast.success('Team member removed');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Delete failed'));
    } finally {
      setDeleting(false);
    }
  };

  const createTeam = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await teamsApi.create({ name: teamName });
      toast.success('Team created');
      setTeamModalOpen(false);
      setTeamName('');
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not create team'));
    } finally {
      setSaving(false);
    }
  };

  const setPresence = async (emp, presenceStatus) => {
    const isSelf = emp.id === user?.id;
    setPresenceBusy(true);
    try {
      if (isSelf) {
        await employeesApi.updateMyPresence(presenceStatus);
      } else if (isSuperAdmin) {
        await employeesApi.update(emp.id, { presenceStatus });
      } else {
        toast.error('You can only change your own status');
        return;
      }
      toast.success('Status updated');
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update status'));
    } finally {
      setPresenceBusy(false);
    }
  };

  const planLimits = getPlanLimits(user?.plan);
  const seatsUsed = seats?.used ?? employees.length;
  const seatsMax = seats?.max ?? planLimits.maxUsers;
  const slotsLeft = seats?.remaining ?? remainingUserSlots(user?.plan, seatsUsed);
  const managersUsed = employees.filter((e) => e.role === 'MANAGER').length;
  const managersMax = planLimits.maxManagers;
  const managersRemaining = remainingManagerSlots(user?.plan, managersUsed);
  const atLimit = seatsMax != null && seatsUsed >= seatsMax;

  const openLeadByUser = useMemo(() => {
    const map = new Map();
    for (const t of teams) {
      for (const m of t.members || []) map.set(m.id, m.openLeadCount ?? 0);
    }
    return map;
  }, [teams]);

  return (
    <div className="page-enter">
      <div className="flex flex-wrap justify-between items-center mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-main">Team</h1>
          <p className="text-sm text-muted mt-1">
            People, designations, and who is free to take a lead.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => setTeamModalOpen(true)}>
            Create team
          </button>
          <button type="button" className="btn-secondary" onClick={() => setImportOpen(true)}>
            Import
          </button>
          <button
            type="button"
            className="btn-primary font-bold"
            onClick={() => openCreate()}
            disabled={atLimit}
            title={atLimit ? planUserLimitLabel(user?.plan) || 'User limit reached' : ''}
          >
            Add member
          </button>
        </div>
      </div>

      {seatsMax != null && (
        <div className="mb-4 rounded-xl border border-default px-4 py-3 text-sm text-muted">
          <span className="font-bold text-main tabular-nums">{seatsUsed}</span>
          <span> / {seatsMax} seats</span>
          {atLimit && (
            <button
              type="button"
              className="ml-3 text-sm font-bold text-primary-500"
              onClick={() => navigate('/settings?focus=subscription')}
            >
              Top up seats
            </button>
          )}
        </div>
      )}

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="space-y-4">
          {teams.map((team) => (
            <section key={team.id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-extrabold text-main">{team.name}</h2>
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={() => openCreate(team.id)}
                  disabled={atLimit}
                >
                  Add member
                </button>
              </div>
              {!team.members?.length ? (
                <p className="text-sm text-muted">No members yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {team.members.map((m) => (
                    <li key={m.id} className="py-3 flex flex-wrap items-center gap-3">
                      <Avatar id={m.id} name={m.name} gender={m.gender} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-main truncate">{m.name}</p>
                        <p className="text-xs text-muted">{designationLabel(m.designation)}</p>
                      </div>
                      <p className="text-xs text-muted tabular-nums">
                        {openLeadLabel(m.openLeadCount ?? 0)}
                      </p>
                      <select
                        className={presenceClass(m.presenceStatus)}
                        value={m.presenceStatus || 'AVAILABLE'}
                        disabled={presenceBusy || (m.id !== user?.id && !isSuperAdmin)}
                        onChange={(e) => setPresence(m, e.target.value)}
                        aria-label={`${m.name} status`}
                      >
                        {PRESENCE.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="text-primary-600 text-sm font-semibold"
                        onClick={() => openEdit(m)}
                      >
                        Edit
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <section className="card p-4">
            <h2 className="font-extrabold text-main mb-3">Everyone</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted border-b border-default">
                    <th className="pb-3 pr-4 font-bold">Name</th>
                    <th className="pb-3 pr-4 font-bold">Designation</th>
                    <th className="pb-3 pr-4 font-bold">Status</th>
                    <th className="pb-3 pr-4 font-bold">Open</th>
                    <th className="pb-3 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((e) => (
                    <tr key={e.id} className="border-b border-default">
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-2 font-semibold">
                          <Avatar id={e.id} name={e.name} gender={e.gender} size="sm" />
                          {e.name}
                        </span>
                      </td>
                      <td className="py-3 pr-4">{designationLabel(e.designation)}</td>
                      <td className="py-3 pr-4">
                        <select
                          className={presenceClass(e.presenceStatus)}
                          value={e.presenceStatus || 'AVAILABLE'}
                          disabled={presenceBusy || (e.id !== user?.id && !isSuperAdmin)}
                          onChange={(ev) => setPresence(e, ev.target.value)}
                        >
                          {PRESENCE.map((p) => (
                            <option key={p.value} value={p.value}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
                        {openLeadByUser.get(e.id) ?? e._count?.assignedLeads ?? 0}
                      </td>
                      <td className="py-3 space-x-2">
                        {PERFORMANCE_ROLES.includes(e.role) && (
                          <Link
                            to={`/employees/${e.id}/performance`}
                            className="text-primary-600 text-sm hover:underline"
                          >
                            Performance
                          </Link>
                        )}
                        <button
                          type="button"
                          className="text-primary-600 text-sm"
                          onClick={() => openEdit(e)}
                        >
                          Edit
                        </button>
                        {e.role !== 'SUPER_ADMIN' && (
                          <button
                            type="button"
                            className="text-red-500 text-sm"
                            onClick={() => setDeleteTarget(e)}
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editId ? 'Edit member' : 'Add member'}
        size="lg"
      >
        {formError && <div className="alert-error mb-4">{formError}</div>}
        {atLimit && !editId ? (
          <p className="text-sm text-muted mb-3">
            {planUserLimitLabel(user?.plan) || 'Seat limit reached. Top up seats in Settings.'}
          </p>
        ) : null}
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
          <input
            className="input col-span-2"
            placeholder="Full name *"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className="input"
            placeholder="Email *"
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            className="input"
            placeholder="Mobile number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <input
            className="input"
            placeholder={editId ? 'New password (optional)' : 'Password *'}
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required={!editId}
          />
          <select
            className="input"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            aria-label="Role"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value })}
          >
            <option value="">Gender (optional)</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
          </select>
          <select
            className="input"
            value={form.teamId}
            onChange={(e) => setForm({ ...form, teamId: e.target.value })}
          >
            <option value="">Team (optional)</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {!editId ? (
            <p className="col-span-2 text-xs text-muted -mt-1">
              Login email + password will be sent from PEXBIT to the address above.
            </p>
          ) : null}
          {managersMax != null && form.role === 'MANAGER' && managersRemaining <= 0 && !editId ? (
            <p className="col-span-2 text-sm text-amber-500">{planManagerLimitLabel(user?.plan)}</p>
          ) : null}
          <button
            type="submit"
            className="btn-primary col-span-2 font-bold"
            disabled={saving || (atLimit && !editId)}
          >
            {saving ? 'Saving…' : editId ? 'Update' : 'Add member'}
          </button>
        </form>
      </Modal>

      <Modal
        open={teamModalOpen}
        onClose={() => !saving && setTeamModalOpen(false)}
        title="Create team"
        size="sm"
      >
        <form onSubmit={createTeam} className="space-y-3">
          <input
            className="input"
            placeholder="Team name *"
            required
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
          />
          <button type="submit" className="btn-primary w-full font-bold" disabled={saving}>
            {saving ? 'Creating…' : 'Create team'}
          </button>
        </form>
      </Modal>

      <ImportEmployeesModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={load}
        plan={user?.plan}
        seatsUsed={seatsUsed}
        seatsMax={seatsMax}
        slotsLeft={slotsLeft}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove team member?"
        body={
          deleteTarget
            ? `${deleteTarget.name} will be removed from your team. This cannot be undone.`
            : ''
        }
        confirmLabel="Remove"
        confirming={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
