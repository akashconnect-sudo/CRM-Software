import { useCallback, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'crm-dash-layout-v2';

export const CORE_WIDGETS = [
  { id: 'followups', defaultTitle: "Today's follow-ups", path: '/follow-ups?type=today' },
  { id: 'customers', defaultTitle: 'My customers', path: '/leads' },
  { id: 'funnel', defaultTitle: 'Sales funnel', path: '/leads' },
  { id: 'leaderboard', defaultTitle: 'Team leaderboard', path: '/employees' },
  { id: 'sources', defaultTitle: 'Where customers come from', path: '/leads' },
  { id: 'activity', defaultTitle: 'Recent activity', path: '/leads' },
];

export const SHIFT_PANEL_IDS = ['quiet', 'focus', 'stack'];
export const STAT_IDS = ['due', 'wait', 'open', 'converted'];

const CORE_IDS = CORE_WIDGETS.map((w) => w.id);

function mergeOrder(saved, defaults) {
  const next = [];
  const seen = new Set();
  for (const id of Array.isArray(saved) ? saved : []) {
    // clock panel moved to navbar — map old layouts to Quiet Radar
    const mapped = id === 'clock' ? 'quiet' : id;
    if (defaults.includes(mapped) && !seen.has(mapped)) {
      next.push(mapped);
      seen.add(mapped);
    }
  }
  for (const id of defaults) {
    if (!seen.has(id)) next.push(id);
  }
  return next;
}

function moveInList(list, sourceId, targetId) {
  const next = [...list];
  const from = next.indexOf(sourceId);
  const to = next.indexOf(targetId);
  if (from < 0 || to < 0 || from === to) return list;
  next.splice(from, 1);
  next.splice(to, 0, sourceId);
  return next;
}

function defaultState() {
  return {
    order: [...CORE_IDS],
    hidden: [],
    titles: {},
    pins: [], // { id, title, path } from sidebar "Move to Dashboard"
    sourceFilter: 'ALL',
    shiftOrder: [...SHIFT_PANEL_IDS],
    statsOrder: [...STAT_IDS],
  };
}

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    const order = Array.isArray(parsed.order)
      ? parsed.order.filter((id) => CORE_IDS.includes(id) || String(id).startsWith('pin:'))
      : base.order;
    for (const id of CORE_IDS) {
      if (!order.includes(id) && !(parsed.hidden || []).includes(id)) order.push(id);
    }
    return {
      order,
      hidden: Array.isArray(parsed.hidden) ? parsed.hidden : [],
      titles: parsed.titles && typeof parsed.titles === 'object' ? parsed.titles : {},
      pins: Array.isArray(parsed.pins) ? parsed.pins : [],
      sourceFilter: parsed.sourceFilter || 'ALL',
      shiftOrder: mergeOrder(parsed.shiftOrder, SHIFT_PANEL_IDS),
      statsOrder: mergeOrder(parsed.statsOrder, STAT_IDS),
    };
  } catch {
    return defaultState();
  }
}

function writeState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export function useDashboardLayout() {
  const [layout, setLayout] = useState(readState);
  const [draggingId, setDraggingId] = useState(null);

  useEffect(() => {
    const sync = (e) => {
      if (e?.detail) setLayout(e.detail);
      else setLayout(readState());
    };
    window.addEventListener('crm-dash-layout', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('crm-dash-layout', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const commit = useCallback((updater) => {
    setLayout((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      writeState(next);
      return next;
    });
  }, []);

  const visibleOrder = useMemo(
    () => layout.order.filter((id) => !layout.hidden.includes(id)),
    [layout.order, layout.hidden]
  );

  const titleFor = useCallback((id, fallback) => layout.titles[id] || fallback, [layout.titles]);

  const renameWidget = useCallback(
    (id, title) => {
      const cleaned = String(title || '').trim();
      if (!cleaned) return;
      commit((prev) => ({
        ...prev,
        titles: { ...prev.titles, [id]: cleaned },
      }));
    },
    [commit]
  );

  const removeWidget = useCallback(
    (id) => {
      commit((prev) => {
        if (String(id).startsWith('pin:')) {
          return {
            ...prev,
            order: prev.order.filter((x) => x !== id),
            pins: prev.pins.filter((p) => p.id !== id),
            titles: Object.fromEntries(Object.entries(prev.titles).filter(([k]) => k !== id)),
          };
        }
        return {
          ...prev,
          hidden: prev.hidden.includes(id) ? prev.hidden : [...prev.hidden, id],
        };
      });
    },
    [commit]
  );

  const restoreWidget = useCallback(
    (id) => {
      commit((prev) => ({
        ...prev,
        hidden: prev.hidden.filter((x) => x !== id),
        order: prev.order.includes(id) ? prev.order : [...prev.order, id],
      }));
    },
    [commit]
  );

  const resetLayout = useCallback(() => {
    const next = defaultState();
    writeState(next);
    setLayout(next);
  }, []);

  const pinFromNav = useCallback(
    ({ title, path }) => {
      const id = `pin:${path}`;
      commit((prev) => {
        if (prev.pins.some((p) => p.id === id) || prev.order.includes(id)) {
          return {
            ...prev,
            hidden: prev.hidden.filter((x) => x !== id),
            order: prev.order.includes(id) ? prev.order : [...prev.order, id],
          };
        }
        const pin = { id, title, path };
        return {
          ...prev,
          pins: [...prev.pins, pin],
          order: [...prev.order, id],
          titles: { ...prev.titles, [id]: title },
        };
      });
      return id;
    },
    [commit]
  );

  const setSourceFilter = useCallback(
    (value) => commit((prev) => ({ ...prev, sourceFilter: value })),
    [commit]
  );

  const clearDragChrome = useCallback(() => {
    document.documentElement.classList.remove('is-dash-dragging');
    document.body.classList.remove('is-dash-dragging');
    document.querySelectorAll('.is-dash-drop-target').forEach((n) => {
      n.classList.remove('is-dash-drop-target');
    });
  }, []);

  const onDragStart = useCallback((e, id) => {
    setDraggingId(id);
    document.documentElement.classList.add('is-dash-dragging');
    document.body.classList.add('is-dash-dragging');
    try {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
    } catch {
      /* touch synthetic event */
    }
  }, []);

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    try {
      e.dataTransfer.dropEffect = 'move';
    } catch {
      /* ignore */
    }
  }, []);

  const onDrop = useCallback(
    (e, targetId) => {
      e.preventDefault?.();
      const sourceId = e.dataTransfer?.getData?.('text/plain') || draggingId;
      setDraggingId(null);
      clearDragChrome();
      if (!sourceId || sourceId === targetId) return;
      commit((prev) => {
        const next = moveInList(prev.order, sourceId, targetId);
        if (next === prev.order) return prev;
        return { ...prev, order: next };
      });
    },
    [commit, draggingId, clearDragChrome]
  );

  const onShiftDrop = useCallback(
    (e, targetId) => {
      e.preventDefault?.();
      e.stopPropagation?.();
      const sourceId = e.dataTransfer?.getData?.('text/plain') || draggingId;
      setDraggingId(null);
      clearDragChrome();
      const src = sourceId === 'clock' ? 'quiet' : sourceId;
      const dst = targetId === 'clock' ? 'quiet' : targetId;
      if (!src || src === dst) return;
      if (!SHIFT_PANEL_IDS.includes(src) || !SHIFT_PANEL_IDS.includes(dst)) return;
      commit((prev) => {
        const next = moveInList(prev.shiftOrder || SHIFT_PANEL_IDS, src, dst);
        if (next === (prev.shiftOrder || SHIFT_PANEL_IDS)) return prev;
        return { ...prev, shiftOrder: next };
      });
    },
    [commit, draggingId, clearDragChrome]
  );

  const onStatDrop = useCallback(
    (e, targetId) => {
      e.preventDefault?.();
      e.stopPropagation?.();
      const sourceId = e.dataTransfer?.getData?.('text/plain') || draggingId;
      setDraggingId(null);
      clearDragChrome();
      if (!sourceId || sourceId === targetId) return;
      if (!STAT_IDS.includes(sourceId) || !STAT_IDS.includes(targetId)) return;
      commit((prev) => {
        const next = moveInList(prev.statsOrder || STAT_IDS, sourceId, targetId);
        if (next === (prev.statsOrder || STAT_IDS)) return prev;
        return { ...prev, statsOrder: next };
      });
    },
    [commit, draggingId, clearDragChrome]
  );

  const onDragEnd = useCallback(() => {
    setDraggingId(null);
    clearDragChrome();
  }, [clearDragChrome]);

  const shiftOrder = layout.shiftOrder || SHIFT_PANEL_IDS;
  const statsOrder = layout.statsOrder || STAT_IDS;

  return {
    layout,
    visibleOrder,
    shiftOrder,
    statsOrder,
    draggingId,
    titleFor,
    renameWidget,
    removeWidget,
    restoreWidget,
    resetLayout,
    pinFromNav,
    setSourceFilter,
    onDragStart,
    onDragOver,
    onDrop,
    onShiftDrop,
    onStatDrop,
    onDragEnd,
    coreWidgets: CORE_WIDGETS,
  };
}

/** Shared helper so Sidebar can pin without mounting Dashboard */
export function pinNavItemToDashboard({ title, path }) {
  const id = `pin:${path}`;
  const prev = readState();
  if (prev.pins.some((p) => p.id === id) || prev.order.includes(id)) {
    const next = {
      ...prev,
      hidden: prev.hidden.filter((x) => x !== id),
      order: prev.order.includes(id) ? prev.order : [...prev.order, id],
    };
    writeState(next);
    window.dispatchEvent(new CustomEvent('crm-dash-layout', { detail: next }));
    return { id, already: true };
  }
  const pin = { id, title, path };
  const next = {
    ...prev,
    pins: [...prev.pins, pin],
    order: [...prev.order, id],
    titles: { ...prev.titles, [id]: title },
  };
  writeState(next);
  window.dispatchEvent(new CustomEvent('crm-dash-layout', { detail: next }));
  return { id, already: false };
}
