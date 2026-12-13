import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { leadsApi, employeesApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import ImportLeadsModal from '../components/ImportLeadsModal';
import LoadingSpinner from '../components/LoadingSpinner';
import ConfirmDialog from '../components/ConfirmDialog';
import LeadScoreBadge from '../components/leads/LeadScoreBadge';
import LeadsKanban from '../components/leads/LeadsKanban';
import ListFilterPanel, { FilterField, FilterGroup } from '../components/ListFilterPanel';
import { useLiveSync } from '../hooks/useLiveSync';
import { getApiErrorMessage } from '../utils/apiError';
import { LEAD_STATUSES, LEAD_SOURCES, SOURCE_LABELS, formatDate } from '../utils/constants';

const emptyForm = {
  customerName: '',
  phone: '',
  email: '',
  city: '',
  requirement: '',
  source: 'MANUAL',
  status: 'NEW',
  assignedToId: '',
};

export default function Leads() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [leads, setLeads] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [listError, setListError] = useState('');
  const [formError, setFormError] = useState('');
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    status: searchParams.get('status') || '',
    source: searchParams.get('source') || '',
    assignedToId:
      searchParams.get('assignedToId') || searchParams.get('employeeId') || '',
    teamId: searchParams.get('teamId') || '',
    fromDate: searchParams.get('from') || searchParams.get('fromDate') || '',
    toDate: searchParams.get('to') || searchParams.get('toDate') || '',
  });
  const [manualOpen, setManualOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [viewMode, setViewMode] = useState('table');

  const load = useCallback(
    async ({ soft = false } = {}) => {
      if (!soft) {
        setLoading(true);
        setListError('');
      }
      try {
        const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
        const res = await leadsApi.list({ ...params, limit: 5000, page: 1 });
        const nextLeads = Array.isArray(res.data.data) ? res.data.data : [];
        setLeads(nextLeads);
        setTotalCount(res.data.pagination?.total ?? nextLeads.length ?? 0);
        if (!Array.isArray(res.data.data) && !soft) {
          setListError('Unexpected lead response format');
        }
        if (!soft) setSelectedIds(new Set());
      } catch (err) {
        if (soft) return;
        const msg = getApiErrorMessage(err, 'Failed to load leads');
        setListError(msg);
        toast.error(msg);
      } finally {
        if (!soft) setLoading(false);
      }
    },
    [filters, toast]
  );

  useLiveSync(() => load({ soft: true }));

  useEffect(() => {
    if (searchParams.get('action') === 'new' && isAdmin) {
      setManualOpen(true);
    }
  }, [searchParams, isAdmin]);

  useEffect(() => {
    const status = searchParams.get('status') || '';
    const source = searchParams.get('source') || '';
    const assignedToId =
      searchParams.get('assignedToId') || searchParams.get('employeeId') || '';
    const search = searchParams.get('search');
    const fromDate = searchParams.get('from') || searchParams.get('fromDate') || '';
    const toDate = searchParams.get('to') || searchParams.get('toDate') || '';
    const teamId = searchParams.get('teamId') || '';
    setFilters((f) => ({
      ...f,
      status,
      source,
      assignedToId,
      fromDate,
      toDate,
      ...(teamId ? { teamId } : { teamId: '' }),
      ...(search != null ? { search } : {}),
    }));
  }, [searchParams]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- filter-driven reload
  }, [
    filters.status,
    filters.source,
    filters.assignedToId,
    filters.fromDate,
    filters.toDate,
  ]);

  // Apply navbar / deep-link search once params land
  useEffect(() => {
    const search = searchParams.get('search');
    if (search == null) return undefined;
    const t = window.setTimeout(() => load(), 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (isAdmin) {
      employeesApi
        .list()
        .then((res) => setEmployees(res.data.data || []))
        .catch(() => {});
    }
  }, [isAdmin]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        ...form,
        email: form.email?.trim() || undefined,
        assignedToId: form.assignedToId || undefined,
      };
      await leadsApi.create(payload);
      toast.success('Lead created successfully');
      setManualOpen(false);
      setForm(emptyForm);
      await load();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create lead');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const salesEmployees = employees.filter(
    (e) => e.role === 'SALES_EMPLOYEE' && e.status === 'ACTIVE'
  );

  const selectedCount = selectedIds.size;
  const allOnPageSelected = leads.length > 0 && leads.every((l) => selectedIds.has(l.id));
  const someOnPageSelected = leads.some((l) => selectedIds.has(l.id));

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        leads.forEach((l) => next.delete(l.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        leads.forEach((l) => next.add(l.id));
        return next;
      });
    }
  };

  const askDeleteOne = (lead) => {
    setDeleteConfirm({
      kind: 'one',
      lead,
      title: 'Move to Bin?',
      body: `${lead.customerName || 'This customer'} (SNO ${lead.leadNumber}) goes to the Bin for 30 days. You can restore it from Bin.`,
      confirmLabel: 'Move to Bin',
    });
  };

  const askDeleteSelected = () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setDeleteConfirm({
      kind: 'bulk',
      ids,
      title: 'Move to Bin?',
      body: `${ids.length} selected customer${ids.length === 1 ? '' : 's'} will go to the Bin for 30 days.`,
      confirmLabel: 'Move to Bin',
    });
  };

  const runDeleteConfirm = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      if (deleteConfirm.kind === 'one') {
        await leadsApi.remove(deleteConfirm.lead.id);
        toast.success('Moved to Bin');
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(deleteConfirm.lead.id);
          return next;
        });
      } else {
        const ids = deleteConfirm.ids || [];
        const CHUNK = 100;
        let deletedTotal = 0;
        for (let i = 0; i < ids.length; i += CHUNK) {
          const chunk = ids.slice(i, i + CHUNK);
          const res = await leadsApi.bulkDelete(chunk);
          deletedTotal += res.data.data?.deletedCount ?? chunk.length;
        }
        toast.success(
          deletedTotal
            ? `${deletedTotal} customer${deletedTotal === 1 ? '' : 's'} moved to Bin`
            : 'Nothing to move'
        );
        setSelectedIds(new Set());
      }
      setDeleteConfirm(null);
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not move to Bin'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page-enter">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-main tracking-tight">Customers</h1>
          <p className="text-sm text-muted mt-1">Lead pipeline · table or Kanban</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="view-toggle" role="group" aria-label="View mode">
            <button
              type="button"
              className={viewMode === 'table' ? 'is-active' : ''}
              onClick={() => setViewMode('table')}
            >
              Table
            </button>
            <button
              type="button"
              className={viewMode === 'kanban' ? 'is-active' : ''}
              onClick={() => setViewMode('kanban')}
            >
              Kanban
            </button>
          </div>
          {isAdmin && (
            <>
              <button
                type="button"
                className="btn-primary flex-1 sm:flex-none"
                onClick={() => {
                  setFormError('');
                  setForm(emptyForm);
                  setManualOpen(true);
                }}
              >
                Add Lead Manually
              </button>
              <button
                type="button"
                className="btn-secondary flex-1 sm:flex-none"
                onClick={() => setImportOpen(true)}
              >
                Import Leads
              </button>
            </>
          )}
        </div>
      </div>

      {listError && <div className="alert-error mb-4">{listError}</div>}

      <div className="list-shell">
        <ListFilterPanel
          title="Filter customers"
          defaultOpen={typeof window !== 'undefined' ? window.innerWidth >= 1100 : true}
          activeCount={
            [filters.search, filters.status, filters.source, filters.assignedToId].filter(Boolean)
              .length
          }
          onApply={load}
          onClear={() => {
            const empty = { search: '', status: '', source: '', assignedToId: '' };
            setFilters(empty);
            setLoading(true);
            leadsApi
              .list({ limit: 5000, page: 1 })
              .then((res) => {
                const nextLeads = Array.isArray(res.data.data) ? res.data.data : [];
                setLeads(nextLeads);
                setTotalCount(res.data.pagination?.total ?? nextLeads.length ?? 0);
                setSelectedIds(new Set());
              })
              .catch((err) => {
                const msg = getApiErrorMessage(err, 'Failed to load leads');
                setListError(msg);
                toast.error(msg);
              })
              .finally(() => setLoading(false));
          }}
        >
          <FilterGroup title="Search">
            <FilterField label="Name or phone">
              <input
                className="input w-full"
                placeholder="Search…"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && load()}
              />
            </FilterField>
          </FilterGroup>
          <FilterGroup title="Fields">
            <FilterField label="Status">
              <select
                className="input w-full"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="">All Status</option>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField label="Source">
              <select
                className="input w-full"
                value={filters.source}
                onChange={(e) => setFilters({ ...filters, source: e.target.value })}
              >
                <option value="">All Sources</option>
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABELS[s]}
                  </option>
                ))}
              </select>
            </FilterField>
            {isAdmin ? (
              <FilterField label="Assigned to">
                <select
                  className="input w-full"
                  value={filters.assignedToId}
                  onChange={(e) => setFilters({ ...filters, assignedToId: e.target.value })}
                >
                  <option value="">All Employees</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </FilterField>
            ) : null}
          </FilterGroup>
        </ListFilterPanel>

        <div className="list-shell__main">
          {isAdmin && selectedCount > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3">
              <span className="text-sm text-main font-medium">{selectedCount} selected</span>
              <button
                type="button"
                className="text-sm font-semibold text-red-400 hover:text-red-300 disabled:opacity-50"
                disabled={deleting}
                onClick={() => setSelectedIds(new Set())}
              >
                Clear selection
              </button>
              <button
                type="button"
                className="btn-secondary text-sm !border-red-500/40 !text-red-400 hover:!bg-red-500/15 ml-auto"
                disabled={deleting}
                onClick={askDeleteSelected}
              >
                {deleting ? 'Moving…' : `Move to Bin (${selectedCount})`}
              </button>
            </div>
          )}

          {loading ? (
            <LoadingSpinner />
          ) : viewMode === 'kanban' ? (
            <LeadsKanban leads={leads} />
          ) : (
            <div className="card overflow-x-auto">
              {leads.length > 0 && (
                <p className="text-xs text-muted px-4 pt-3 pb-1">
                  Showing <strong className="text-main">{leads.length}</strong>
                  {totalCount > leads.length ? ` of ${totalCount}` : ''} leads
                  {totalCount > leads.length && (
                    <span className="text-amber-400"> — increase limit or use filters</span>
                  )}
                </p>
              )}
              <table className="w-full text-sm min-w-[680px]">
                <thead>
                  <tr className="text-left text-muted border-b">
                    {isAdmin && (
                      <th className="pb-3 pr-3 w-10">
                        <input
                          type="checkbox"
                          className="auth-checkbox"
                          checked={allOnPageSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someOnPageSelected && !allOnPageSelected;
                          }}
                          onChange={toggleSelectAllOnPage}
                          aria-label="Select all leads on this page"
                          disabled={!leads.length || deleting}
                        />
                      </th>
                    )}
                    <th className="pb-3 pr-4">Score</th>
                    <th className="pb-3 pr-4">SNO</th>
                    <th className="pb-3 pr-4">Customer</th>
                    <th className="pb-3 pr-4">Phone</th>
                    <th className="pb-3 pr-4">Source</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 pr-4">Assigned To</th>
                    <th className="pb-3 pr-4">Created</th>
                    <th className="pb-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => (
                    <tr
                      key={l.id}
                      className={`border-b border-default table-row-hover ${selectedIds.has(l.id) ? 'bg-primary-500/5' : ''}`}
                    >
                      {isAdmin && (
                        <td className="py-3 pr-3">
                          <input
                            type="checkbox"
                            className="auth-checkbox"
                            checked={selectedIds.has(l.id)}
                            onChange={() => toggleSelect(l.id)}
                            aria-label={`Select lead ${l.customerName}`}
                            disabled={deleting}
                          />
                        </td>
                      )}
                      <td className="py-3 pr-4">
                        <LeadScoreBadge lead={l} />
                      </td>
                      <td className="py-3 pr-4 tabular-nums">{l.leadNumber}</td>
                      <td className="py-3 pr-4 font-medium">{l.customerName}</td>
                      <td className="py-3 pr-4">{l.phone}</td>
                      <td className="py-3 pr-4">{SOURCE_LABELS[l.source]}</td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="py-3 pr-4">{l.assignedTo?.name || '-'}</td>
                      <td className="py-3 pr-4">{formatDate(l.createdAt)}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <Link to={`/leads/${l.id}`} className="text-primary-600 hover:underline">
                            View
                          </Link>
                          {isAdmin && (
                            <button
                              type="button"
                              className="text-red-400 hover:text-red-300 text-sm disabled:opacity-50"
                              disabled={deleting}
                              onClick={() => askDeleteOne(l)}
                            >
                              Bin
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {leads.length === 0 && !listError && (
                <p className="text-center py-8 text-muted">No leads found</p>
              )}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={manualOpen}
        onClose={() => !saving && setManualOpen(false)}
        title="Add Lead Manually"
        size="lg"
      >
        {formError && <div className="alert-error mb-4">{formError}</div>}
        <form onSubmit={handleCreate} className="space-y-3">
          <input
            className="input"
            placeholder="Customer Name *"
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
          <input
            className="input"
            placeholder="City"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
          <textarea
            className="input"
            placeholder="Requirement"
            rows={3}
            value={form.requirement}
            onChange={(e) => setForm({ ...form, requirement: e.target.value })}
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
            <option value="">Auto-assign (Round Robin)</option>
            {salesEmployees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? 'Creating...' : 'Create Lead'}
          </button>
        </form>
      </Modal>

      <ImportLeadsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        employees={employees}
        onSuccess={load}
      />

      <ConfirmDialog
        open={Boolean(deleteConfirm)}
        title={deleteConfirm?.title}
        body={deleteConfirm?.body}
        confirmLabel={deleteConfirm?.confirmLabel || 'Move to Bin'}
        confirming={deleting}
        onCancel={() => !deleting && setDeleteConfirm(null)}
        onConfirm={runDeleteConfirm}
      />
    </div>
  );
}
