import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const STORAGE_KEY = 'crm-desk-filter-v2';
const CrmRangeContext = createContext(null);

export const RANGE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'month', label: 'This month' },
  { id: 'custom', label: 'Custom' },
];

/** Desk focus chips — multi-select inside the filter slider. */
export const DESK_FOCUS_OPTIONS = [
  { id: 'followups', label: 'Follow-ups' },
  { id: 'calls', label: 'Calls' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
  { id: 'hot', label: 'Hot' },
  { id: 'warm', label: 'Warm' },
  { id: 'cold', label: 'Cold' },
];

function toYmd(d) {
  const x = d instanceof Date ? d : new Date(d);
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfLocalDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function resolvePreset(presetId, customFrom, customTo) {
  const today = startOfLocalDay();
  switch (presetId) {
    case 'yesterday': {
      const y = addDays(today, -1);
      return { from: toYmd(y), to: toYmd(y) };
    }
    case '7d':
      return { from: toYmd(addDays(today, -6)), to: toYmd(today) };
    case '30d':
      return { from: toYmd(addDays(today, -29)), to: toYmd(today) };
    case 'month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: toYmd(start), to: toYmd(today) };
    }
    case 'custom':
      return {
        from: customFrom || toYmd(today),
        to: customTo || toYmd(today),
      };
    case 'today':
    default:
      return { from: toYmd(today), to: toYmd(today) };
  }
}

function readStored() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStored(state) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

function notifyRangeChange() {
  try {
    window.dispatchEvent(new CustomEvent('crm-desk-range'));
  } catch {
    /* ignore */
  }
}

/**
 * Desk-wide filters — date range + team/employee + focus chips.
 * URL: ?from=&to=&employeeId=&teamId=&focus=
 */
export function CrmRangeProvider({ children }) {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlFrom = searchParams.get('from');
  const urlTo = searchParams.get('to');
  const urlEmployee = searchParams.get('employeeId') || '';
  const urlTeam = searchParams.get('teamId') || '';
  const urlFocus = searchParams.get('focus') || '';
  // Shared links: if any desk param is on the URL, do not fill gaps from this browser's storage.
  const urlHasDesk = Boolean(
    searchParams.has('from') ||
      searchParams.has('to') ||
      searchParams.has('employeeId') ||
      searchParams.has('teamId') ||
      searchParams.has('focus')
  );
  const stored = urlHasDesk ? null : readStored();

  const [preset, setPreset] = useState(() => {
    if (urlFrom && urlTo) return 'custom';
    return stored?.preset || 'today';
  });
  const [customFrom, setCustomFrom] = useState(
    () => urlFrom || stored?.customFrom || toYmd(new Date())
  );
  const [customTo, setCustomTo] = useState(
    () => urlTo || stored?.customTo || toYmd(new Date())
  );
  const [active, setActive] = useState(() =>
    Boolean(urlFrom || urlTo || urlEmployee || urlTeam || urlFocus || stored?.active)
  );
  const [teamId, setTeamId] = useState(() => (urlHasDesk ? urlTeam : urlTeam || stored?.teamId || ''));
  const [employeeId, setEmployeeId] = useState(() =>
    urlHasDesk ? urlEmployee : urlEmployee || stored?.employeeId || ''
  );
  const [focuses, setFocuses] = useState(() => {
    if (urlHasDesk) return urlFocus ? urlFocus.split(',').filter(Boolean) : [];
    if (urlFocus) return urlFocus.split(',').filter(Boolean);
    return Array.isArray(stored?.focuses) ? stored.focuses : [];
  });

  const range = useMemo(() => {
    if (!active) return { from: null, to: null, label: 'All time' };
    const resolved = resolvePreset(preset, customFrom, customTo);
    const presetMeta = RANGE_PRESETS.find((p) => p.id === preset);
    const label =
      preset === 'custom'
        ? `${resolved.from} → ${resolved.to}`
        : presetMeta?.label || 'Range';
    return { ...resolved, label, preset };
  }, [active, preset, customFrom, customTo]);

  const filterSummary = useMemo(() => {
    const bits = [];
    if (active && range.label) bits.push(range.label);
    if (teamId) bits.push('Team');
    if (employeeId) bits.push('Seat');
    if (focuses.length) bits.push(`${focuses.length} focus`);
    if (!bits.length) return 'All time';
    return bits.join(' · ');
  }, [active, range.label, teamId, employeeId, focuses.length]);

  const filterCount = useMemo(() => {
    let n = 0;
    if (active) n += 1;
    if (teamId) n += 1;
    if (employeeId) n += 1;
    n += focuses.length;
    return n;
  }, [active, teamId, employeeId, focuses.length]);

  useEffect(() => {
    writeStored({
      active,
      preset,
      customFrom,
      customTo,
      teamId,
      employeeId,
      focuses,
    });
  }, [active, preset, customFrom, customTo, teamId, employeeId, focuses]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    let dirty = false;

    const setOrDel = (key, val) => {
      if (val) {
        if (next.get(key) !== String(val)) {
          next.set(key, String(val));
          dirty = true;
        }
      } else if (next.has(key)) {
        next.delete(key);
        dirty = true;
      }
    };

    if (active && range.from && range.to) {
      setOrDel('from', range.from);
      setOrDel('to', range.to);
    } else {
      setOrDel('from', '');
      setOrDel('to', '');
    }
    setOrDel('teamId', teamId);
    setOrDel('employeeId', employeeId);
    setOrDel('focus', focuses.length ? focuses.join(',') : '');

    if (dirty) setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync on filter identity
  }, [active, range.from, range.to, teamId, employeeId, focuses]);

  const applyPreset = useCallback((id) => {
    setPreset(id);
    setActive(true);
    if (id !== 'custom') {
      const r = resolvePreset(id);
      setCustomFrom(r.from);
      setCustomTo(r.to);
    }
    notifyRangeChange();
  }, []);

  const applyCustom = useCallback((from, to) => {
    setPreset('custom');
    setCustomFrom(from);
    setCustomTo(to);
    setActive(true);
    notifyRangeChange();
  }, []);

  const toggleFocus = useCallback((id) => {
    setFocuses((prev) => {
      const has = prev.includes(id);
      const next = has ? prev.filter((x) => x !== id) : [...prev, id];
      return next;
    });
  }, []);

  const applyDeskFilters = useCallback((patch = {}) => {
    if (patch.preset != null) {
      setPreset(patch.preset);
      if (patch.preset !== 'custom') {
        const r = resolvePreset(patch.preset);
        setCustomFrom(r.from);
        setCustomTo(r.to);
      } else {
        if (patch.customFrom != null) setCustomFrom(patch.customFrom);
        if (patch.customTo != null) setCustomTo(patch.customTo);
      }
      setActive(true);
    } else {
      if (patch.customFrom != null) setCustomFrom(patch.customFrom);
      if (patch.customTo != null) setCustomTo(patch.customTo);
    }
    if (patch.active != null) setActive(Boolean(patch.active));
    if (patch.teamId != null) setTeamId(patch.teamId);
    if (patch.employeeId != null) setEmployeeId(patch.employeeId);
    if (patch.focuses != null) setFocuses(Array.isArray(patch.focuses) ? patch.focuses : []);
    notifyRangeChange();
  }, []);

  const clearRange = useCallback(() => {
    setActive(false);
    setPreset('today');
    setTeamId('');
    setEmployeeId('');
    setFocuses([]);
    notifyRangeChange();
  }, []);

  const apiParams = useMemo(() => {
    const params = {};
    if (active && range.from && range.to) {
      params.fromDate = range.from;
      params.toDate = range.to;
    }
    if (employeeId) params.employeeId = employeeId;
    if (teamId && !employeeId) params.teamId = teamId;
    if (employeeId) params.assignedToId = employeeId;
    return params;
  }, [active, range.from, range.to, employeeId, teamId]);

  const withRange = useCallback(
    (path) => {
      try {
        const url = new URL(path, window.location.origin);
        if (active && range.from && range.to) {
          url.searchParams.set('from', range.from);
          url.searchParams.set('to', range.to);
        }
        if (teamId) url.searchParams.set('teamId', teamId);
        if (employeeId) {
          url.searchParams.set('employeeId', employeeId);
          // Customers page reads assignedToId
          url.searchParams.set('assignedToId', employeeId);
        }
        if (focuses.length) url.searchParams.set('focus', focuses.join(','));
        return `${url.pathname}${url.search}${url.hash}`;
      } catch {
        return path;
      }
    },
    [active, range.from, range.to, teamId, employeeId, focuses]
  );

  const value = useMemo(
    () => ({
      active,
      preset,
      range,
      customFrom,
      customTo,
      teamId,
      employeeId,
      focuses,
      filterSummary,
      filterCount,
      apiParams,
      applyPreset,
      applyCustom,
      applyDeskFilters,
      toggleFocus,
      clearRange,
      withRange,
      setCustomFrom,
      setCustomTo,
      setTeamId,
      setEmployeeId,
      setFocuses,
    }),
    [
      active,
      preset,
      range,
      customFrom,
      customTo,
      teamId,
      employeeId,
      focuses,
      filterSummary,
      filterCount,
      apiParams,
      applyPreset,
      applyCustom,
      applyDeskFilters,
      toggleFocus,
      clearRange,
      withRange,
    ]
  );

  return <CrmRangeContext.Provider value={value}>{children}</CrmRangeContext.Provider>;
}

const EMPTY = {
  active: false,
  preset: 'today',
  range: { from: null, to: null, label: 'All time' },
  customFrom: toYmd(new Date()),
  customTo: toYmd(new Date()),
  teamId: '',
  employeeId: '',
  focuses: [],
  filterSummary: 'All time',
  filterCount: 0,
  apiParams: {},
  applyPreset: () => {},
  applyCustom: () => {},
  applyDeskFilters: () => {},
  toggleFocus: () => {},
  clearRange: () => {},
  withRange: (p) => p,
  setCustomFrom: () => {},
  setCustomTo: () => {},
  setTeamId: () => {},
  setEmployeeId: () => {},
  setFocuses: () => {},
};

export function useCrmRange() {
  const ctx = useContext(CrmRangeContext);
  return ctx || EMPTY;
}
