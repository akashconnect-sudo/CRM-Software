import { useCallback, useEffect, useMemo, useState } from 'react';
import { binApi } from '../api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import ConfirmDialog from '../components/ConfirmDialog';
import Avatar from '../components/Avatar';
import { getApiErrorMessage } from '../utils/apiError';
import { formatDate } from '../utils/constants';

const TYPE_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'LEAD', label: 'Customers' },
  { value: 'FOLLOW_UP', label: 'Follow-ups' },
  { value: 'NOTE', label: 'Notes' },
  { value: 'CALL_LOG', label: 'Call logs' },
];

const TYPE_LABEL = {
  LEAD: 'Customer',
  FOLLOW_UP: 'Follow-up',
  NOTE: 'Note',
  CALL_LOG: 'Call log',
};

export default function Bin() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (type && type !== 'ALL') params.type = type;
      if (search.trim()) params.search = search.trim();
      const res = await binApi.list(params);
      setItems(Array.isArray(res.data.data) ? res.data.data : []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not load Bin'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [type, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const batches = useMemo(() => {
    const map = new Map();
    for (const row of items) {
      if (!map.has(row.batchId)) {
        map.set(row.batchId, {
          batchId: row.batchId,
          deletedAt: row.deletedAt,
          daysLeft: row.daysLeft,
          deletedBy: row.deletedBy,
          rows: [],
        });
      }
      map.get(row.batchId).rows.push(row);
    }
    return [...map.values()];
  }, [items]);

  const runRestore = async (batchId) => {
    setBusy(true);
    try {
      await binApi.restore(batchId);
      toast.success('Restored from Bin');
      setConfirm(null);
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Restore failed'));
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async (batchId) => {
    setBusy(true);
    try {
      await binApi.remove(batchId);
      toast.success('Permanently deleted');
      setConfirm(null);
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Delete failed'));
    } finally {
      setBusy(false);
    }
  };

  const runEmpty = async () => {
    setBusy(true);
    try {
      await binApi.empty();
      toast.success('Bin emptied');
      setConfirm(null);
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not empty Bin'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-enter">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-main tracking-tight">Bin</h1>
          <p className="text-sm text-muted mt-1">
            Items stay here for 30 days, then are removed for good.
          </p>
        </div>
        <button
          type="button"
          className="btn-danger"
          disabled={!batches.length || busy}
          onClick={() =>
            setConfirm({
              kind: 'empty',
              title: 'Empty the Bin?',
              body: 'Everything in the Bin will be deleted forever. Call recordings stay in Call Logs.',
              confirmLabel: 'Empty Bin',
            })
          }
        >
          Empty Bin
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {TYPE_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={type === f.value ? 'btn-primary text-sm' : 'btn-secondary text-sm'}
            onClick={() => setType(f.value)}
          >
            {f.label}
          </button>
        ))}
        <input
          className="input flex-1 min-w-[12rem]"
          placeholder="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : !batches.length ? (
        <div className="card p-8 text-center text-muted">Bin is empty.</div>
      ) : (
        <div className="space-y-4">
          {batches.map((batch) => {
            const lead = batch.rows.find((r) => r.itemType === 'LEAD');
            const title = lead?.label || batch.rows[0]?.label || 'Deleted items';
            const extra = batch.rows.filter((r) => r.itemType !== 'LEAD').length;
            return (
              <div key={batch.batchId} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <Avatar
                      id={batch.deletedBy?.id}
                      name={batch.deletedBy?.name || 'Someone'}
                      gender={batch.deletedBy?.gender}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-main truncate">{title}</p>
                      <p className="text-xs text-muted mt-0.5">
                        Deleted {formatDate(batch.deletedAt)}
                        {batch.deletedBy?.name ? ` · by ${batch.deletedBy.name}` : ''}
                        {extra ? ` · +${extra} related` : ''}
                      </p>
                      <p className="text-xs text-muted mt-1">
                        {batch.daysLeft === 0
                          ? 'Removes today'
                          : `${batch.daysLeft} day${batch.daysLeft === 1 ? '' : 's'} left`}
                      </p>
                      <ul className="mt-2 text-xs text-muted flex flex-wrap gap-2">
                        {batch.rows.slice(0, 6).map((r) => (
                          <li key={r.id} className="rounded-md border border-default px-2 py-0.5">
                            {TYPE_LABEL[r.itemType] || r.itemType}
                          </li>
                        ))}
                        {batch.rows.length > 6 ? (
                          <li className="px-1 py-0.5">+{batch.rows.length - 6} more</li>
                        ) : null}
                      </ul>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-secondary text-sm"
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          kind: 'restore',
                          batchId: batch.batchId,
                          title: 'Restore from Bin?',
                          body: `"${title}" and related items will come back to your workspace.`,
                          confirmLabel: 'Restore',
                          danger: false,
                        })
                      }
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      className="btn-danger text-sm"
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          kind: 'delete',
                          batchId: batch.batchId,
                          title: 'Delete forever?',
                          body: `"${title}" will be removed for good. This cannot be undone.`,
                          confirmLabel: 'Delete forever',
                        })
                      }
                    >
                      Delete forever
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title}
        body={confirm?.body}
        confirmLabel={confirm?.confirmLabel}
        danger={confirm?.danger !== false}
        confirming={busy}
        onCancel={() => !busy && setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          if (confirm.kind === 'empty') runEmpty();
          else if (confirm.kind === 'restore') runRestore(confirm.batchId);
          else if (confirm.kind === 'delete') runDelete(confirm.batchId);
        }}
      />
    </div>
  );
}
