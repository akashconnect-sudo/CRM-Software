import { useCallback, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'crm-desk-shelf-v1';
const MAX_RECENTS = 8;
const MAX_PINS = 10;

function defaultShelf() {
  return { recents: [], pins: [], scratch: '' };
}

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(all) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

function readScope(scope) {
  const all = readAll();
  const row = all[scope] || defaultShelf();
  return {
    recents: Array.isArray(row.recents) ? row.recents : [],
    pins: Array.isArray(row.pins) ? row.pins : [],
    scratch: typeof row.scratch === 'string' ? row.scratch : '',
  };
}

function writeScope(scope, shelf) {
  const all = readAll();
  all[scope] = shelf;
  writeAll(all);
  window.dispatchEvent(new CustomEvent('crm-desk-shelf', { detail: { scope, shelf } }));
}

/** Push a recently opened record (call from Lead Detail). Company-scoped. */
export function pushDeskRecent(scope, item) {
  if (!item?.id) return;
  const key = String(scope || 'local');
  const prev = readScope(key);
  const entry = {
    id: String(item.id),
    name: String(item.name || item.customerName || 'Customer').slice(0, 80),
    status: item.status || null,
    phone: item.phone || null,
    at: Date.now(),
  };
  const recents = [entry, ...prev.recents.filter((r) => r.id !== entry.id)].slice(0, MAX_RECENTS);
  writeScope(key, { ...prev, recents });
}

export function useDeskShelf(scope = 'local') {
  const key = String(scope || 'local');
  const [shelf, setShelf] = useState(() => readScope(key));

  useEffect(() => {
    setShelf(readScope(key));
  }, [key]);

  useEffect(() => {
    const sync = (e) => {
      if (e?.detail?.scope && e.detail.scope !== key) return;
      setShelf(e?.detail?.shelf || readScope(key));
    };
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setShelf(readScope(key));
    };
    window.addEventListener('crm-desk-shelf', sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('crm-desk-shelf', sync);
      window.removeEventListener('storage', onStorage);
    };
  }, [key]);

  const commit = useCallback(
    (updater) => {
      setShelf((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        writeScope(key, next);
        return next;
      });
    },
    [key]
  );

  const pushRecent = useCallback(
    (item) => {
      if (!item?.id) return;
      commit((prev) => {
        const entry = {
          id: String(item.id),
          name: String(item.name || item.customerName || 'Customer').slice(0, 80),
          status: item.status || null,
          phone: item.phone || null,
          at: Date.now(),
        };
        return {
          ...prev,
          recents: [entry, ...prev.recents.filter((r) => r.id !== entry.id)].slice(0, MAX_RECENTS),
        };
      });
    },
    [commit]
  );

  const togglePin = useCallback(
    (item) => {
      if (!item?.id) return false;
      const id = String(item.id);
      const exists = shelf.pins.some((p) => p.id === id);
      if (exists) {
        commit((prev) => ({ ...prev, pins: prev.pins.filter((p) => p.id !== id) }));
        return false;
      }
      const entry = {
        id,
        name: String(item.name || item.customerName || 'Customer').slice(0, 80),
        status: item.status || null,
        phone: item.phone || null,
        at: Date.now(),
      };
      commit((prev) => ({ ...prev, pins: [entry, ...prev.pins].slice(0, MAX_PINS) }));
      return true;
    },
    [commit, shelf.pins]
  );

  const isPinned = useCallback(
    (id) => shelf.pins.some((p) => p.id === String(id)),
    [shelf.pins]
  );

  const setScratch = useCallback(
    (text) => {
      commit((prev) => ({ ...prev, scratch: String(text || '').slice(0, 4000) }));
    },
    [commit]
  );

  const clearRecents = useCallback(() => {
    commit((prev) => ({ ...prev, recents: [] }));
  }, [commit]);

  return useMemo(
    () => ({
      recents: shelf.recents,
      pins: shelf.pins,
      scratch: shelf.scratch,
      pushRecent,
      togglePin,
      isPinned,
      setScratch,
      clearRecents,
    }),
    [shelf, pushRecent, togglePin, isPinned, setScratch, clearRecents]
  );
}
