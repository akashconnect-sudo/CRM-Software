import { useEffect, useState } from 'react';
import Modal from './Modal';
import Avatar from './Avatar';
import LoadingSpinner from './LoadingSpinner';
import { employeesApi, leadsApi } from '../api';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../utils/apiError';

/**
 * Assign customers waiting for an owner (Dashboard "Assign now").
 */
export default function AssignWaitingDialog({ open, onClose, onAssigned }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [leads, setLeads] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [picks, setPicks] = useState({});

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      leadsApi.list({ assignedToId: 'unassigned', limit: 50, page: 1 }),
      employeesApi.list({ status: 'ACTIVE' }),
    ])
      .then(([leadRes, empRes]) => {
        if (cancelled) return;
        const rows = Array.isArray(leadRes.data.data) ? leadRes.data.data : [];
        setLeads(rows);
        const people = (empRes.data.data || []).filter(
          (e) => e.role === 'SALES_EMPLOYEE' || e.role === 'MANAGER'
        );
        setEmployees(people);
        const next = {};
        rows.forEach((l) => {
          next[l.id] = '';
        });
        setPicks(next);
      })
      .catch((err) => {
        if (!cancelled) toast.error(getApiErrorMessage(err, 'Could not load waiting customers'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, toast]);

  const assignOne = async (leadId) => {
    const employeeId = picks[leadId];
    if (!employeeId) {
      toast.error('Choose an owner first');
      return;
    }
    setSavingId(leadId);
    try {
      await leadsApi.assign(leadId, employeeId);
      toast.success('Customer assigned');
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      onAssigned?.();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Assign failed'));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Assign waiting customers" size="lg">
      {loading ? (
        <LoadingSpinner />
      ) : !leads.length ? (
        <p className="text-sm text-muted py-4">No customers are waiting for an owner.</p>
      ) : (
        <ul className="space-y-3 max-h-[60vh] overflow-y-auto">
          {leads.map((lead) => (
            <li
              key={lead.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-default p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium text-main truncate">{lead.customerName}</p>
                <p className="text-xs text-muted">{lead.phone}</p>
              </div>
              <select
                className="input max-w-[14rem]"
                value={picks[lead.id] || ''}
                onChange={(e) => setPicks((p) => ({ ...p, [lead.id]: e.target.value }))}
                aria-label={`Owner for ${lead.customerName}`}
              >
                <option value="">Choose owner</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
              {employees.find((e) => e.id === picks[lead.id]) ? (
                <Avatar
                  id={picks[lead.id]}
                  name={employees.find((e) => e.id === picks[lead.id])?.name}
                  gender={employees.find((e) => e.id === picks[lead.id])?.gender}
                  size="sm"
                />
              ) : null}
              <button
                type="button"
                className="btn-primary text-sm"
                disabled={savingId === lead.id}
                onClick={() => assignOne(lead.id)}
              >
                {savingId === lead.id ? 'Saving…' : 'Assign'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
