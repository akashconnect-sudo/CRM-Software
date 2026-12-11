import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { employeesApi, leadsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import ImportLeadsModal from '../components/ImportLeadsModal';
import { getApiErrorMessage } from '../utils/apiError';
import { LEAD_SOURCES, SOURCE_LABELS } from '../utils/constants';

const emptyForm = {
  customerName: '',
  phone: '',
  email: '',
  city: '',
  requirement: '',
  source: 'MANUAL',
  assignedToId: '',
};

/**
 * Phase 2 shell: entry points for add/import.
 * Full paste flow, value column, import history, and intake status cards land in Phase 5.
 */
export default function AddImportData() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [employees, setEmployees] = useState([]);
  const [importOpen, setImportOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!isAdmin) return;
    employeesApi
      .list({ role: 'SALES_EMPLOYEE', status: 'ACTIVE' })
      .then((res) => setEmployees(res.data.data || []))
      .catch(() => setEmployees([]));
  }, [isAdmin]);

  useEffect(() => {
    const action = searchParams.get('action');
    if (action === 'import') {
      setImportOpen(true);
      setSearchParams({}, { replace: true });
    } else if (action === 'new') {
      setManualOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = { ...form };
      if (!payload.assignedToId) delete payload.assignedToId;
      await leadsApi.create(payload);
      toast.success('Customer added');
      setManualOpen(false);
      setForm(emptyForm);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not add customer');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-enter">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-main tracking-tight">Add / Import Data</h1>
        <p className="text-sm text-muted mt-1">
          Bring customers in by file, or add one by hand. Paste-from-sheet and intake status arrive
          next.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <button
          type="button"
          className="card p-5 text-left hover:border-primary-500/40 transition"
          onClick={() => setImportOpen(true)}
        >
          <p className="font-semibold text-main">Upload an Excel or CSV file</p>
          <p className="text-sm text-muted mt-2">
            Accepts .csv and .xlsx. Preview rows before import.
          </p>
        </button>

        <div className="card p-5 opacity-90">
          <p className="font-semibold text-main">Paste rows</p>
          <p className="text-sm text-muted mt-2">
            Paste name, phone, source (and value) from a spreadsheet. Full paste preview comes in
            the next update.
          </p>
          <Link to="/leads" className="inline-block mt-3 text-sm text-primary-600 hover:underline">
            Open Customers for now →
          </Link>
        </div>

        <button
          type="button"
          className="card p-5 text-left hover:border-primary-500/40 transition"
          onClick={() => {
            setFormError('');
            setForm(emptyForm);
            setManualOpen(true);
          }}
        >
          <p className="font-semibold text-main">Add one customer</p>
          <p className="text-sm text-muted mt-2">
            Name, phone, and source. Optional owner or round-robin assign.
          </p>
        </button>
      </div>

      <div className="card p-5 mt-4">
        <p className="font-semibold text-main">Leads that arrive on their own</p>
        <p className="text-sm text-muted mt-2">
          Website form, Google/Meta ads, and IVR missed-call intake show their live status here in a
          later update. Calling setup stays in Settings.
        </p>
        <Link to="/settings" className="inline-block mt-3 text-sm text-primary-600 hover:underline">
          Open Settings →
        </Link>
      </div>

      <ImportLeadsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        employees={employees}
        onSuccess={() => toast.success('Import finished')}
      />

      <Modal
        open={manualOpen}
        onClose={() => !saving && setManualOpen(false)}
        title="Add one customer"
        size="lg"
      >
        {formError && <div className="alert-error mb-4">{formError}</div>}
        <form onSubmit={handleCreate} className="space-y-3">
          <input
            className="input"
            placeholder="Customer name *"
            required
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
          />
          <input
            className="input"
            placeholder="Phone * (10 digits min)"
            required
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <input
            className="input"
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <select
            className="input"
            value={form.source}
            onChange={(e) => setForm({ ...form, source: e.target.value })}
          >
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={form.assignedToId}
            onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
          >
            <option value="">Auto-assign (round robin)</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? 'Saving…' : 'Add customer'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
