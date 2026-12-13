import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { computeLeadScore } from '../../utils/leadScore';
import { STATUS_LABELS } from '../../utils/constants';
import { useCrmRange } from '../../context/CrmRangeContext';
import { useDashDragScroll } from '../../hooks/useDashDragScroll';
import DashDragHandle, { findDashDropId } from './DashDragHandle';
import EmptyMotionAvatar from './EmptyMotionAvatar';

const MAX_SLOTS = 5;
const STORAGE_PREFIX = 'crm-shift-call-stack:';

function storageKey(scope) {
  return `${STORAGE_PREFIX}${scope || 'local'}`;
}

function readOrder(scope) {
  try {
    const raw = localStorage.getItem(storageKey(scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function writeOrder(scope, ids) {
  try {
    localStorage.setItem(storageKey(scope), JSON.stringify(ids));
  } catch {
    /* ignore quota */
  }
}

function rankLeads(leads) {
  return (leads || [])
    .filter((l) => l && !['CONVERTED', 'NOT_INTERESTED', 'LOST'].includes(l.status))
    .map((lead) => ({ lead, ...computeLeadScore(lead) }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Fills Shift Focus empty right rail — sales “who to dial next” stack with DnD reorder.
 * Company-scoped via storageScope; never throws on missing data.
 */
export default function ShiftCallStack({
  leads = [],
  statusLabels = STATUS_LABELS,
  storageScope = 'local',
  panelId = 'stack',
  panelDragging = false,
  onPanelDragStart = null,
  onPanelDragEnd = null,
  onPanelDropOn = null,
}) {
  const { withRange } = useCrmRange();
  const ranked = useMemo(() => rankLeads(leads), [leads]);
  const [orderIds, setOrderIds] = useState(() => readOrder(storageScope));
  const [draggingId, setDraggingId] = useState(null);
  useDashDragScroll(Boolean(draggingId));

  useEffect(() => {
    setOrderIds(readOrder(storageScope));
  }, [storageScope]);

  const stack = useMemo(() => {
    const byId = new Map(ranked.map((row) => [String(row.lead.id), row]));
    const seen = new Set();
    const ordered = [];
    for (const id of orderIds) {
      const row = byId.get(String(id));
      if (row) {
        ordered.push(row);
        seen.add(String(id));
      }
    }
    for (const row of ranked) {
      const id = String(row.lead.id);
      if (!seen.has(id)) ordered.push(row);
    }
    return ordered.slice(0, MAX_SLOTS);
  }, [ranked, orderIds]);

  const persist = useCallback(
    (ids) => {
      setOrderIds(ids);
      writeOrder(storageScope, ids);
    },
    [storageScope]
  );

  const onDragStart = (e, id) => {
    e.dataTransfer.setData('text/plain', String(id));
    e.dataTransfer.effectAllowed = 'move';
    setDraggingId(String(id));
  };

  const onDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const moveRow = (fromIdRaw, toIdRaw) => {
    const fromId = String(fromIdRaw || '');
    const toId = String(toIdRaw || '');
    setDraggingId(null);
    if (!fromId || fromId === toId) return;
    const current = stack.map((row) => String(row.lead.id));
    const fromIdx = current.indexOf(fromId);
    const toIdx = current.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...current];
    next.splice(fromIdx, 1);
    next.splice(toIdx, 0, fromId);
    persist(next);
  };

  const onDrop = (e, targetId) => {
    e.preventDefault();
    const fromId = String(e.dataTransfer?.getData?.('text/plain') || draggingId || '');
    moveRow(fromId, targetId);
  };

  const onDragEnd = () => setDraggingId(null);

  const resetOrder = () => {
    persist([]);
  };

  return (
    <aside className="shift-stack" aria-label="Shift call stack">
      <div className="shift-stack__head">
        <div className="shift-stack__head-left">
          {onPanelDragStart ? (
            <div className="dash-drag-handle-row">
              <DashDragHandle
                id={panelId}
                label="Call stack"
                onDragStart={onPanelDragStart}
                onDragEnd={onPanelDragEnd || undefined}
                findDropId={findDashDropId}
                onDropOn={(targetId) => onPanelDropOn?.(targetId)}
              />
              {panelDragging ? <span className="dash-drag-holding-pill">Holding</span> : null}
            </div>
          ) : null}
          <div>
            <p className="shift-stack__kicker">Call stack</p>
            <h3 className="shift-stack__title">Who to dial next</h3>
          </div>
        </div>
        <div className="shift-stack__head-actions">
          {orderIds.length > 0 ? (
            <button type="button" className="shift-stack__reset" onClick={resetOrder}>
              Reset
            </button>
          ) : null}
          <span className="shift-stack__hint">rows ⠿</span>
        </div>
      </div>

      {stack.length === 0 ? (
        <EmptyMotionAvatar
          label="Stack is empty"
          hint="Open customers fill this lane by buy score"
        />
      ) : (
        <ol className="shift-stack__list">
          {stack.map((row, index) => {
            const { lead, score, tier, label } = row;
            const id = String(lead.id);
            const phone = lead.phone || lead.mobile || null;
            const status = statusLabels[lead.status] || lead.status || 'Open';
            return (
              <li
                key={id}
                className={`shift-stack__item${draggingId === id ? ' is-dragging' : ''}`}
                data-stack-id={id}
                onDragOver={(e) => {
                  onDragOver(e);
                  if (draggingId && draggingId !== id) {
                    e.currentTarget.classList.add('is-dash-drop-target');
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    e.currentTarget.classList.remove('is-dash-drop-target');
                  }
                }}
                onDrop={(e) => {
                  e.currentTarget.classList.remove('is-dash-drop-target');
                  onDrop(e, id);
                }}
              >
                <DashDragHandle
                  id={id}
                  label={lead.customerName || 'customer'}
                  className="shift-stack__handle"
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                  findDropId={findDashDropId}
                  onDropOn={(targetId) => moveRow(id, targetId)}
                />
                {draggingId === id ? <span className="dash-drag-holding-pill">Holding</span> : null}
                <span className="shift-stack__rank" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="shift-stack__meta">
                  <p className="shift-stack__name">{lead.customerName || 'Customer'}</p>
                  <p className="shift-stack__sub">
                    <span className={`shift-stack__tier shift-stack__tier--${tier}`}>
                      {label} {score}
                    </span>
                    <span className="shift-stack__dot">·</span>
                    <span>{status}</span>
                  </p>
                </div>
                <div className="shift-stack__actions">
                  {phone ? (
                    <a
                      href={`tel:${String(phone).replace(/\s+/g, '')}`}
                      className="btn-primary text-xs no-underline shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Call
                    </a>
                  ) : (
                    <Link
                      to={withRange(`/leads/${id}`)}
                      className="btn-secondary text-xs no-underline shrink-0"
                    >
                      Open
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}
