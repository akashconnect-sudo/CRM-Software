import { useCallback, useState } from 'react';

const STORAGE_KEY = 'crm-dash-widget-order-v1';

const DEFAULT_ORDER = [
  'followups',
  'customers',
  'funnel',
  'leaderboard',
  'sources',
  'activity',
];

function readOrder() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_ORDER];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_ORDER];
    const cleaned = parsed.filter((id) => DEFAULT_ORDER.includes(id));
    for (const id of DEFAULT_ORDER) {
      if (!cleaned.includes(id)) cleaned.push(id);
    }
    return cleaned;
  } catch {
    return [...DEFAULT_ORDER];
  }
}

export function useDashboardOrder() {
  const [order, setOrder] = useState(readOrder);
  const [draggingId, setDraggingId] = useState(null);

  const persist = useCallback((next) => {
    setOrder(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const onDragStart = useCallback((e, id) => {
    setDraggingId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  }, []);

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (e, targetId) => {
      e.preventDefault();
      const sourceId = e.dataTransfer.getData('text/plain') || draggingId;
      setDraggingId(null);
      if (!sourceId || sourceId === targetId) return;
      setOrder((prev) => {
        const next = [...prev];
        const from = next.indexOf(sourceId);
        const to = next.indexOf(targetId);
        if (from < 0 || to < 0) return prev;
        next.splice(from, 1);
        next.splice(to, 0, sourceId);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [draggingId]
  );

  const onDragEnd = useCallback(() => setDraggingId(null), []);

  return { order, draggingId, onDragStart, onDragOver, onDrop, onDragEnd, persist };
}
