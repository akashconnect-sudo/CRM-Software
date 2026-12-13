import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { reportsApi, followUpsApi, employeesApi, leadsApi, authApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useOrgSettings } from '../context/OrgSettingsContext';
import { useToast } from '../context/ToastContext';
import EnterpriseAIAdvisor from '../components/EnterpriseAIAdvisor';
import AssignWaitingDialog from '../components/AssignWaitingDialog';
import Avatar from '../components/Avatar';
import LoadingSpinner from '../components/LoadingSpinner';
import LeadScoreBadge from '../components/leads/LeadScoreBadge';
import DashWidget from '../components/dashboard/DashWidget';
import EmptyMotionAvatar from '../components/dashboard/EmptyMotionAvatar';
import EmployeePulseCard from '../components/dashboard/EmployeePulseCard';
import FloorRiskCard from '../components/dashboard/FloorRiskCard';
import ReplyQueueCard from '../components/dashboard/ReplyQueueCard';
import ShiftCallStack from '../components/dashboard/ShiftCallStack';
import SourcesOriginChart from '../components/dashboard/SourcesOriginChart';
import {
  useDashboardLayout,
  CORE_WIDGETS,
  SHIFT_PANEL_IDS,
  STAT_IDS,
} from '../hooks/useDashboardLayout';
import { useRefreshGuard } from '../hooks/useRefreshGuard';
import { useLiveSync } from '../hooks/useLiveSync';
import { useCrmRange } from '../context/CrmRangeContext';
import DashDragHandle, { findDashDropId } from '../components/dashboard/DashDragHandle';
import QuietRadar from '../components/dashboard/QuietRadar';
import { useDashDragScroll } from '../hooks/useDashDragScroll';
import { getApiErrorMessage } from '../utils/apiError';
import { SOURCE_LABELS, STATUS_LABELS, formatDate } from '../utils/constants';
import { funnelStageKeys, pickBestNextCall, computeLeadScore } from '../utils/leadScore';
import { userCanAccessLeads, userCanAccessIVR, userCanAccessAI } from '../utils/planAccess';

const DASH_CACHE_PREFIX = 'crm-dash-snap-v1:';

function mutedZero(n) {
  return !n || Number(n) === 0;
}

function dashCacheKey(scope) {
  return `${DASH_CACHE_PREFIX}${scope || 'local'}`;
}

function readDashCache(scope) {
  try {
    const raw = sessionStorage.getItem(dashCacheKey(scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.data || !parsed?.savedAt) return null;
    if (Date.now() - parsed.savedAt > 5 * 60 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeDashCache(scope, snap) {
  try {
    sessionStorage.setItem(dashCacheKey(scope), JSON.stringify({ ...snap, savedAt: Date.now() }));
  } catch {
    /* ignore */
  }
}

export default function Dashboard() {
  const { isAdmin, isSuperAdmin, user } = useAuth();
  const org = useOrgSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const statusLabels = org?.statusLabels || STATUS_LABELS;
  const [setupOpen, setSetupOpen] = useState(true);
  const [alertDismissed, setAlertDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('crm-dash-unassigned-alert') === '1';
    } catch {
      return false;
    }
  });
  const dismissUnassignedAlert = () => {
    setAlertDismissed(true);
    try {
      sessionStorage.setItem('crm-dash-unassigned-alert', '1');
    } catch {
      /* ignore */
    }
  };
  const widgets = new Set(
    org?.dashboardWidgets || [
      'stats',
      'pipeline',
      'followups',
      'sources',
      'calls',
      'performance',
      'advisor',
    ]
  );
  const showWidget = (id) => widgets.has(id);

  const hasLeads = userCanAccessLeads(user);
  const hasIvr = userCanAccessIVR(user);
  const canAI = userCanAccessAI(user);
  // AI is plan-gated (AI module or legacy Combo 6/12) for every role.
  const showEnterpriseAdvisor = showWidget('advisor') && canAI;

  const cacheScope =
    user?.companyId || user?.company?.id || user?.companyName || user?.id || 'local';
  const cachedSnap = useMemo(() => readDashCache(cacheScope), [cacheScope]);
  const [data, setData] = useState(() => cachedSnap?.data ?? null);
  const [todayFollowUps, setTodayFollowUps] = useState(() => cachedSnap?.todayFollowUps || []);
  const [missedFollowUps, setMissedFollowUps] = useState(() => cachedSnap?.missedFollowUps || []);
  const [followUpStats, setFollowUpStats] = useState(() => cachedSnap?.followUpStats ?? null);
  const [employees, setEmployees] = useState(() => cachedSnap?.employees || []);
  const [sampleLeads, setSampleLeads] = useState(() => cachedSnap?.sampleLeads || []);
  const [unassignedCount, setUnassignedCount] = useState(() => cachedSnap?.unassignedCount ?? 0);
  const [dueFollowUps, setDueFollowUps] = useState(() => cachedSnap?.dueFollowUps ?? 0);
  const [loading, setLoading] = useState(() => !cachedSnap?.data);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [completingId, setCompletingId] = useState(null);
  const [rangeEmpty, setRangeEmpty] = useState(false);
  const reloadGen = useRef(0);
  const hasDataRef = useRef(Boolean(cachedSnap?.data));
  useEffect(() => {
    hasDataRef.current = Boolean(data);
  }, [data]);
  const {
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
    setSourceFilter,
    onDragStart,
    onDragOver,
    onDrop,
    onShiftDrop,
    onStatDrop,
    onDragEnd,
  } = useDashboardLayout();
  const dragProps = { draggingId, onDragStart, onDragOver, onDrop, onDragEnd };

  const applySnap = useCallback((snap) => {
    setData(snap.data);
    setTodayFollowUps(snap.todayFollowUps || []);
    setMissedFollowUps(snap.missedFollowUps || []);
    setFollowUpStats(snap.followUpStats ?? null);
    setEmployees(snap.employees || []);
    setSampleLeads(snap.sampleLeads || []);
    setUnassignedCount(snap.unassignedCount ?? 0);
    setDueFollowUps(snap.dueFollowUps ?? 0);
  }, []);

  const employeesRef = useRef(employees);
  employeesRef.current = employees;

  const {
    active: rangeActive,
    apiParams,
    withRange,
    range,
    clearRange,
    focuses,
    teamId: deskTeamId,
    employeeId: deskEmployeeId,
    filterCount,
  } = useCrmRange();
  const rangeKey = [
    rangeActive ? '1' : '0',
    apiParams.fromDate || '',
    apiParams.toDate || '',
    apiParams.employeeId || '',
    apiParams.teamId || '',
    (focuses || []).join(','),
  ].join(':');
  const lastEmptyToast = useRef('');

  const reload = useCallback(
    async ({ soft = false, keepLoading = false } = {}) => {
      const gen = ++reloadGen.current;
      const keepUi = soft || hasDataRef.current;
      if (keepLoading || !keepUi) setLoading(true);
      else if (keepUi) setRefreshing(true);
      if (!keepUi) setError('');
      try {
        // Soft refresh skips the slow employees list when we already have it (keeps UI snappy).
        const needEmployees = isAdmin && !(soft && employeesRef.current?.length);
        const rangeParams = apiParams || {};
        const jobs = [reportsApi.dashboard(rangeParams)];
        if (hasLeads) {
          const fuParams = {
            ...(rangeParams.employeeId ? { employeeId: rangeParams.employeeId } : {}),
            ...(rangeParams.teamId && !rangeParams.employeeId
              ? { teamId: rangeParams.teamId }
              : {}),
            ...(rangeParams.fromDate ? { fromDate: rangeParams.fromDate } : {}),
            ...(rangeParams.toDate ? { toDate: rangeParams.toDate } : {}),
          };
          const leadListParams = { ...rangeParams };
          // Keep desk range dates/team; list uses assignedToId OR employeeId/teamId.
          jobs.push(
            followUpsApi.list({ type: 'today', ...fuParams }),
            followUpsApi.list({ type: 'missed', limit: 20, ...fuParams }),
            followUpsApi.dashboard(fuParams),
            leadsApi.list({ limit: 100, page: 1, ...leadListParams })
          );
          if (isAdmin) {
            // Unassigned must not inherit seat filter — only date window.
            const unassignedParams = {
              assignedToId: 'unassigned',
              limit: 1,
              page: 1,
              ...(rangeParams.fromDate ? { fromDate: rangeParams.fromDate } : {}),
              ...(rangeParams.toDate ? { toDate: rangeParams.toDate } : {}),
            };
            jobs.push(leadsApi.list(unassignedParams));
          }
        }
        if (needEmployees) {
          jobs.push(employeesApi.list({ status: 'ACTIVE' }));
        }

        const results = await Promise.all(jobs);
        if (gen !== reloadGen.current) return;

        let i = 0;
        const dashRes = results[i++];
        const nextData = dashRes.data.data;

        let nextToday = [];
        let nextMissed = [];
        let nextFuStats = null;
        let nextDue = 0;
        let nextLeads = [];
        let nextUnassigned = 0;
        let nextEmployees = employeesRef.current || [];

        if (hasLeads) {
          const todayRes = results[i++];
          const missedRes = results[i++];
          const fuDashRes = results[i++];
          const leadsRes = results[i++];
          nextToday = todayRes.data.data || [];
          nextMissed = missedRes.data.data || [];
          const fu = fuDashRes.data.data || {};
          nextFuStats = {
            today: fu.today ?? 0,
            missed: fu.missed ?? 0,
            pending: fu.pending ?? fu.upcoming ?? fu.today ?? 0,
          };
          nextDue = (fu.today ?? 0) + (fu.missed ?? 0);
          nextLeads = Array.isArray(leadsRes.data.data) ? leadsRes.data.data : [];
          if (isAdmin) {
            const unRes = results[i++];
            nextUnassigned = unRes.data.pagination?.total ?? 0;
          }
        }

        if (needEmployees) {
          const empRes = results[i++];
          nextEmployees = empRes.data.data || [];
        }

        const snap = {
          data: nextData,
          todayFollowUps: nextToday,
          missedFollowUps: nextMissed,
          followUpStats: nextFuStats,
          sampleLeads: nextLeads,
          unassignedCount: nextUnassigned,
          dueFollowUps: nextDue,
          employees: nextEmployees,
        };
        applySnap(snap);
        writeDashCache(`${cacheScope}:${rangeKey}`, snap);
        setError('');

        const emptyRange =
          filterCount > 0 &&
          !(nextData?.totalLeads > 0) &&
          !(nextData?.totalCalls > 0) &&
          !(nextData?.todayFollowUps > 0) &&
          !nextUnassigned &&
          !(nextLeads?.length > 0);
        setRangeEmpty(emptyRange);
        if (emptyRange) {
          const key = `${apiParams.fromDate}:${apiParams.toDate}`;
          if (lastEmptyToast.current !== key) {
            lastEmptyToast.current = key;
            toast.success(`No data · ${range.label}`);
          }
        } else {
          lastEmptyToast.current = '';
        }
      } catch {
        if (gen !== reloadGen.current) return;
        if (keepUi) {
          toast.error('Refresh failed — showing last data');
        } else {
          setError('Could not load dashboard');
        }
      } finally {
        if (gen === reloadGen.current) {
          setRefreshing(false);
          if (!keepLoading) setLoading(false);
        }
      }
    },
    [
      hasLeads,
      isAdmin,
      applySnap,
      cacheScope,
      toast,
      apiParams,
      rangeActive,
      range.label,
      rangeKey,
      filterCount,
    ]
  );

  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const refreshGuard = useRefreshGuard({ cooldownMs: 600 });
  const softRefresh = useCallback(
    () => refreshGuard.run(() => reloadRef.current({ soft: true })),
    [refreshGuard]
  );
  useLiveSync(() => softRefresh());
  useDashDragScroll(Boolean(draggingId));

  const rangeKeyRef = useRef(rangeKey);
  useEffect(() => {
    const rangeChanged = rangeKeyRef.current !== rangeKey;
    rangeKeyRef.current = rangeKey;

    let cancelled = false;
    const run = async () => {
      if (rangeChanged) {
        // Fast filter refresh — brief load if empty, soft if desk already has data
        const soft = hasDataRef.current;
        if (!soft) setLoading(true);
        else setRefreshing(true);
        const started = Date.now();
        await reloadRef.current({ soft, keepLoading: !soft });
        const wait = 450 - (Date.now() - started);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
        return;
      }
      await reloadRef.current({ soft: hasDataRef.current });
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [hasLeads, isAdmin, cacheScope, rangeKey]);

  useEffect(() => {
    if (!user?.id) return;
    authApi.triggerWelcome().catch(() => {});
  }, [user?.id]);

  const menuFor = useCallback(
    (id, { openPath, filters } = {}) => ({
      onRename: (name) => {
        renameWidget(id, name);
        toast.success('Widget renamed');
      },
      onRemove: () => {
        removeWidget(id);
        toast.success('Removed from Home');
      },
      onOpen: openPath ? () => navigate(withRange(openPath)) : undefined,
      onRefresh: () => softRefresh(),
      filterOptions: filters || null,
      filterValue: filters ? layout.sourceFilter : null,
      onFilterChange: filters ? setSourceFilter : null,
    }),
    [
      renameWidget,
      removeWidget,
      navigate,
      toast,
      softRefresh,
      layout.sourceFilter,
      setSourceFilter,
      withRange,
    ]
  );

  const filteredLeads = useMemo(() => {
    const list = sampleLeads || [];
    const focus = new Set(focuses || []);
    if (!focus.size) return list;
    const pendingStatuses = new Set([
      'NEW',
      'ASSIGNED',
      'CONTACTED',
      'INTERESTED',
      'FOLLOW_UP',
    ]);
    const completedStatuses = new Set(['CONVERTED']);
    const wantsTier =
      focus.has('hot') || focus.has('warm') || focus.has('cold');
    const wantsStatus = focus.has('pending') || focus.has('completed');
    return list.filter((lead) => {
      let ok = true;
      if (wantsTier) {
        const { tier } = computeLeadScore(lead);
        ok = focus.has(tier);
      }
      if (ok && wantsStatus) {
        const st = lead.status;
        const pendingOk = focus.has('pending') && pendingStatuses.has(st);
        const doneOk = focus.has('completed') && completedStatuses.has(st);
        ok = pendingOk || doneOk;
      }
      return ok;
    });
  }, [sampleLeads, focuses]);

  const bestNext = useMemo(() => pickBestNextCall(filteredLeads), [filteredLeads]);

  const openCustomers = useMemo(() => {
    const breakdown = data?.statusBreakdown || [];
    const closed = new Set(['CONVERTED', 'NOT_INTERESTED', 'LOST']);
    return breakdown.reduce(
      (sum, row) => (closed.has(row.status) ? sum : sum + (row.count || 0)),
      0
    );
  }, [data]);

  const funnelRows = useMemo(() => {
    const byStatus = new Map((data?.statusBreakdown || []).map((s) => [s.status, s.count]));
    return funnelStageKeys().map((status) => ({
      status,
      name: statusLabels[status] || STATUS_LABELS[status] || status,
      value: byStatus.get(status) || 0,
    }));
  }, [data, statusLabels]);

  const funnelTotal = useMemo(() => funnelRows.reduce((s, r) => s + r.value, 0), [funnelRows]);

  const sourceBars = useMemo(() => {
    const fromApi = (data?.sourceBreakdown || []).map((s) => ({
      key: s.source,
      name: SOURCE_LABELS[s.source] || s.source,
      value: s.count,
    }));
    (data?.campaignBreakdown || []).forEach((c) => {
      if (c.campaign) {
        fromApi.push({
          key: String(c.campaign),
          name: String(c.campaign),
          value: c.count,
        });
      }
    });
    return fromApi.sort((a, b) => b.value - a.value).slice(0, 8);
  }, [data]);

  const sourceFilterOptions = useMemo(() => {
    const opts = [{ value: 'ALL', label: 'All sources' }];
    for (const row of sourceBars) {
      opts.push({ value: row.key || row.name, label: row.name });
    }
    return opts;
  }, [sourceBars]);

  const shift = useMemo(() => {
    const due = dueFollowUps || data?.todayFollowUps || 0;
    const wait = unassignedCount;
    const open = openCustomers;
    const missed = data?.missedCalls || 0;
    const firstName =
      String(user?.name || 'there')
        .trim()
        .split(/\s+/)[0] || 'there';

    /** Floor shortcuts every role hits all day — fills empty focus space. */
    const quickDesk = [
      {
        id: 'fu',
        label: 'Follow-ups',
        hint: due ? `${due} due` : 'Radar',
        to: '/follow-ups',
        hot: due > 0,
      },
      {
        id: 'missed',
        label: 'Missed calls',
        hint: missed ? `${missed}` : 'Logs',
        to: '/calls?callStatus=MISSED',
        hot: missed > 0,
      },
      {
        id: 'leads',
        label: 'Customers',
        hint: open ? `${open} open` : 'Pipeline',
        to: '/leads',
        hot: false,
      },
      {
        id: 'cal',
        label: 'Calendar',
        hint: 'Meetings',
        to: '/calendar',
        hot: false,
      },
    ];
    if (isAdmin) {
      quickDesk.splice(2, 0, {
        id: 'wait',
        label: 'Waiting',
        hint: wait ? `${wait} unowned` : 'Assign',
        to: wait > 0 ? null : '/allocations',
        onClick: wait > 0 ? 'assign' : null,
        hot: wait > 0,
      });
      if (isSuperAdmin || isAdmin) {
        quickDesk.push({
          id: 'import',
          label: 'Import',
          hint: 'CSV / add',
          to: '/add-import',
          hot: false,
        });
      }
    }

    if (!hasLeads) {
      return {
        kicker: 'Shift focus',
        title: `${firstName}, your call desk is live`,
        copy: 'Connected and missed calls land here as soon as Calling is linked.',
        cta: { label: 'Open call logs', to: '/calls', onClick: null },
        ticks: [
          { label: 'Connected', value: data?.answeredCalls || 0 },
          { label: 'Missed', value: missed },
          { label: 'Total', value: data?.totalCalls || 0 },
        ],
        quickDesk,
      };
    }

    if (!(data?.totalLeads > 0)) {
      return {
        kicker: 'Shift focus',
        title: `${firstName}, this rail fills when customers arrive`,
        copy: 'One live move for this hour — bring people in and the next call writes itself here.',
        cta: isAdmin
          ? { label: 'Bring customers in', to: '/add-import', onClick: null }
          : { label: 'Open customers', to: '/leads', onClick: null },
        ticks: [
          { label: 'Due', value: due },
          { label: 'Waiting', value: wait },
          { label: 'Open', value: open },
        ],
        quickDesk,
      };
    }

    if (isAdmin && wait > 0) {
      return {
        kicker: 'Shift focus',
        title: `${wait} waiting without an owner`,
        copy: 'Assign them now — unowned leads go cold fastest in this window.',
        cta: { label: 'Assign now', to: null, onClick: 'assign' },
        ticks: [
          { label: 'Due', value: due },
          { label: 'Waiting', value: wait },
          { label: 'Open', value: open },
        ],
        quickDesk,
      };
    }

    if (due > 0) {
      return {
        kicker: 'Shift focus',
        title: `${due} follow-up${due === 1 ? '' : 's'} still open`,
        copy: 'Clear today and overdue first. One Done tap keeps the floor honest.',
        cta: { label: 'Open follow-ups', to: '/follow-ups', onClick: null },
        ticks: [
          { label: 'Due', value: due },
          { label: 'Waiting', value: wait },
          { label: 'Open', value: open },
        ],
        quickDesk,
      };
    }

    if (bestNext) {
      return {
        kicker: 'Shift focus',
        title: `Best next call: ${bestNext.customerName}`,
        copy: 'Highest buy-likelihood on your open list right now.',
        cta: { label: 'Open customer', to: `/leads/${bestNext.id}`, onClick: null },
        ticks: [
          { label: 'Due', value: due },
          { label: 'Waiting', value: wait },
          { label: 'Open', value: open },
        ],
        quickDesk,
      };
    }

    return {
      kicker: 'Shift focus',
      title: `${firstName}, the floor is clear`,
      copy: 'No overdue follow-ups and no one waiting. Use the quiet to import or rechurn.',
      cta: isAdmin
        ? { label: 'Add customers', to: '/add-import', onClick: null }
        : { label: 'Open customers', to: '/leads', onClick: null },
      ticks: [
        { label: 'Due', value: due },
        { label: 'Waiting', value: wait },
        { label: 'Open', value: open },
      ],
      quickDesk,
    };
  }, [
    data,
    dueFollowUps,
    unassignedCount,
    openCustomers,
    user?.name,
    hasLeads,
    isAdmin,
    isSuperAdmin,
    bestNext,
  ]);

  const recentActivity = useMemo(() => {
    return [...(filteredLeads || [])]
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
      .slice(0, 5);
  }, [filteredLeads]);

  const setupItems = useMemo(() => {
    if (!isSuperAdmin) return [];
    const teamCount = (employees || []).filter((e) => e.status === 'ACTIVE').length;
    const hasLogo = Boolean(org?.logoUrl);
    const items = [
      {
        id: 'team',
        label: 'Invite your team',
        done: teamCount > 1,
        action: { to: '/employees', label: teamCount > 1 ? 'Manage team' : 'Invite now' },
      },
      {
        id: 'logo',
        label: 'Add brand logo',
        done: hasLogo,
        action: {
          to: '/settings#settings-branding',
          label: hasLogo ? 'Change logo' : 'Upload logo',
        },
      },
      {
        id: 'ivr',
        label: 'Connect calling (IVR)',
        done: hasIvr && Boolean(user?.ivrConnected || user?.hasIvr || org?.settings?.ivrConnected),
        action: { to: '/settings#settings-calling', label: 'Configure' },
      },
      {
        id: 'import',
        label: 'Import customers',
        done: (data?.totalLeads || 0) > 0,
        action: {
          to: '/add-import',
          label: (data?.totalLeads || 0) > 0 ? 'Add more' : 'Import now',
        },
      },
    ];
    return items.filter((item) => !item.done);
  }, [
    isSuperAdmin,
    employees,
    org?.logoUrl,
    org?.settings?.ivrConnected,
    hasIvr,
    user?.ivrConnected,
    user?.hasIvr,
    data?.totalLeads,
  ]);

  const exploreLinks = useMemo(
    () =>
      [
        isAdmin && hasLeads
          ? {
              id: 'import',
              title: 'Import your data',
              copy: 'Bring customers in from a CSV or add them one by one.',
              to: '/add-import',
              cta: 'Import',
            }
          : null,
        isAdmin
          ? {
              id: 'team',
              title: 'Build your team',
              copy: 'Add sales seats and keep ownership clear.',
              to: '/employees',
              cta: 'Open team',
            }
          : null,
        {
          id: 'help',
          title: 'Need a hand?',
          copy: 'Shortcuts, modules, and how each desk area works.',
          to: '/help',
          cta: 'Explore',
        },
      ].filter(Boolean),
    [isAdmin, hasLeads]
  );

  const markDone = async (id) => {
    setCompletingId(id);
    try {
      await followUpsApi.complete(id);
      toast.success('Follow-up done');
      setTodayFollowUps((prev) => prev.filter((f) => f.id !== id));
      setDueFollowUps((n) => Math.max(0, n - 1));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not complete follow-up'));
    } finally {
      setCompletingId(null);
    }
  };

  const orderedShift = useMemo(() => {
    const allowed = hasLeads ? SHIFT_PANEL_IDS : SHIFT_PANEL_IDS.filter((id) => id !== 'stack');
    return (shiftOrder || SHIFT_PANEL_IDS).filter((id) => allowed.includes(id));
  }, [shiftOrder, hasLeads]);

  const stats = useMemo(() => {
    if (!data) return [];
    const widgetSet = new Set(
      org?.dashboardWidgets || [
        'stats',
        'pipeline',
        'followups',
        'sources',
        'calls',
        'performance',
        'advisor',
      ]
    );
    const show = (id) => widgetSet.has(id);
    return [
      {
        key: 'due',
        label: 'Follow-ups due',
        value: dueFollowUps || data.todayFollowUps || 0,
        hint: 'Today and overdue',
        to: '/follow-ups',
        show: hasLeads && (show('stats') || show('followups')),
      },
      {
        key: 'wait',
        label: 'Waiting for an owner',
        value: unassignedCount,
        hint: 'Need an assignee',
        to: '/allocations',
        show: hasLeads && isAdmin && show('stats'),
      },
      {
        key: 'open',
        label: 'Open customers',
        value: openCustomers,
        hint: 'Still in the funnel',
        to: '/leads',
        show: hasLeads && show('stats'),
      },
      {
        key: 'converted',
        label: 'Converted',
        value: data.convertedLeads ?? 0,
        hint: data.conversionRate != null ? `${data.conversionRate}% of pipeline` : 'Closed won',
        to: '/leads?status=CONVERTED',
        show: hasLeads && show('stats'),
      },
    ].filter((s) => s.show);
  }, [
    data,
    dueFollowUps,
    unassignedCount,
    openCustomers,
    hasLeads,
    isAdmin,
    org?.dashboardWidgets,
  ]);

  const orderedStats = useMemo(() => {
    const byKey = new Map(stats.map((s) => [s.key, s]));
    const ordered = [];
    for (const id of statsOrder || STAT_IDS) {
      const row = byKey.get(id);
      if (row) ordered.push(row);
    }
    for (const row of stats) {
      if (!ordered.some((s) => s.key === row.key)) ordered.push(row);
    }
    return ordered;
  }, [stats, statsOrder]);

  if (loading) return <LoadingSpinner className="min-h-[50vh]" />;
  if (error) {
    return (
      <div className="page-enter dash-v2">
        <div className="alert-error">{error}</div>
        <button type="button" className="btn-secondary mt-4" onClick={() => reload()}>
          Retry
        </button>
      </div>
    );
  }
  if (!data) return null;

  const answered = data.answeredCalls ?? 0;
  const missed = data.missedCalls ?? 0;
  const totalCalls = data.totalCalls ?? answered + missed;
  const hasCustomers = (data.totalLeads || 0) > 0;

  const showFollowupsPanel = hasLeads && (showWidget('followups') || showWidget('stats'));

  const firstName = user?.name?.split(/\s+/)[0] || 'there';
  const todayLeads = (filteredLeads || []).slice(0, 8);
  const deskFocusHint =
    filterCount > 0
      ? [
          rangeActive ? range.label : null,
          deskTeamId ? 'Team' : null,
          deskEmployeeId ? 'Seat' : null,
          focuses?.length ? focuses.join(' · ') : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : '';

  return (
    <div
      className={`page-enter dash-v2${refreshing ? ' is-refreshing' : ''}`}
      aria-busy={refreshing ? 'true' : undefined}
    >
      <section className="dash-v2__welcome" aria-label="Welcome">
        <div className="dash-v2__welcome-left">
          {org?.logoUrl ? (
            <img
              src={org.logoUrl}
              alt={user?.companyName ? `${user.companyName} logo` : 'Company logo'}
              className="dash-v2__welcome-logo"
            />
          ) : (
            <Avatar
              id={user?.id}
              name={user?.name}
              gender={user?.gender}
              size="sm"
              className="dash-v2__welcome-avatar"
            />
          )}
          <div className="dash-v2__welcome-copy">
            <p className="dash-v2__hello">Welcome {firstName}</p>
            <h1 className="dash-v2__title">Home</h1>
          </div>
        </div>
        <div className="dash-v2__tools">
          {filterCount > 0 ? (
            rangeEmpty ? (
              <div className="desk-range-empty" role="status">
                <span className="desk-range-empty__dot" aria-hidden="true" />
                <span>
                  No data · <strong>{deskFocusHint || range.label}</strong>
                </span>
                <button
                  type="button"
                  className="desk-range-empty__clear"
                  onClick={() => clearRange()}
                >
                  Clear
                </button>
              </div>
            ) : (
              <div className="desk-range-active" role="status">
                <span className="desk-range-active__dot" aria-hidden="true" />
                <span>{deskFocusHint || range.label}</span>
              </div>
            )
          ) : null}
          <button
            type="button"
            className="dash-refresh"
            onClick={() => softRefresh()}
            disabled={refreshing || refreshGuard.busy}
            aria-label="Refresh"
            title="Refresh"
          >
            {refreshing || refreshGuard.busy ? '…' : '↻'}
          </button>
          {hasLeads && isAdmin ? (
            <Link to={withRange('/add-import')} className="btn-primary text-sm no-underline font-bold">
              Add customers
            </Link>
          ) : null}
        </div>
      </section>

      {isAdmin && hasLeads && unassignedCount > 0 && !alertDismissed ? (
        <div className="dash-v2__alert" role="status">
          <div className="dash-v2__alert-main">
            <p>
              <strong>{unassignedCount}</strong> new lead{unassignedCount === 1 ? '' : 's'} have no
              owner yet. Fast replies win deals.
            </p>
            <button
              type="button"
              className="btn-primary text-sm font-bold"
              onClick={() => setAssignOpen(true)}
            >
              Assign now
            </button>
          </div>
          <button
            type="button"
            className="dash-v2__alert-close"
            onClick={dismissUnassignedAlert}
            aria-label="Dismiss alert"
            title="Dismiss"
          >
            ×
          </button>
        </div>
      ) : null}

      <div className="dash-v2__shell">
        <div className="dash-v2__main">
          <section className="dash-v2__shift" aria-label="Shift focus">
            {orderedShift.map((panelId) => {
              const dragging = draggingId === panelId;
              const panelProps = {
                className: `dash-v2__shift-panel dash-v2__shift-panel--${panelId}${
                  dragging ? ' is-dragging' : ''
                }`,
                onDragOver: (e) => {
                  onDragOver(e);
                  if (draggingId && draggingId !== panelId) {
                    e.currentTarget.classList.add('is-dash-drop-target');
                  }
                },
                onDragLeave: (e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    e.currentTarget.classList.remove('is-dash-drop-target');
                  }
                },
                onDrop: (e) => {
                  e.currentTarget.classList.remove('is-dash-drop-target');
                  onShiftDrop(e, panelId);
                },
                'data-shift-id': panelId,
              };

              if (panelId === 'quiet') {
                return (
                  <div key={panelId} {...panelProps}>
                    <div className="dash-drag-handle-row">
                      <DashDragHandle
                        id={panelId}
                        label="Quiet radar"
                        onDragStart={onDragStart}
                        onDragEnd={onDragEnd}
                        findDropId={findDashDropId}
                        onDropOn={(targetId) =>
                          onShiftDrop(
                            {
                              preventDefault() {},
                              stopPropagation() {},
                              dataTransfer: { getData: () => panelId },
                            },
                            targetId
                          )
                        }
                      />
                      {dragging ? <span className="dash-drag-holding-pill">Holding</span> : null}
                    </div>
                    <QuietRadar leads={filteredLeads} withRangePath={withRange} />
                  </div>
                );
              }

              if (panelId === 'focus') {
                return (
                  <div key={panelId} {...panelProps}>
                    <div className="dash-drag-handle-row">
                      <DashDragHandle
                        id={panelId}
                        label="Shift focus"
                        onDragStart={onDragStart}
                        onDragEnd={onDragEnd}
                        findDropId={findDashDropId}
                        onDropOn={(targetId) =>
                          onShiftDrop(
                            { preventDefault() {}, stopPropagation() {}, dataTransfer: { getData: () => panelId } },
                            targetId
                          )
                        }
                      />
                      {dragging ? <span className="dash-drag-holding-pill">Holding</span> : null}
                    </div>
                    <div className="dash-v2__shift-body">
                      <p className="dash-v2__shift-kicker">{shift.kicker}</p>
                      <h2 className="dash-v2__shift-title">{shift.title}</h2>
                      <p className="dash-v2__shift-copy">{shift.copy}</p>
                      <div className="dash-v2__shift-row">
                        {shift.cta.onClick === 'assign' ? (
                          <button
                            type="button"
                            className="btn-primary text-sm font-bold"
                            onClick={() => setAssignOpen(true)}
                          >
                            {shift.cta.label}
                          </button>
                        ) : (
                          <Link
                            to={withRange(shift.cta.to)}
                            className="btn-primary text-sm no-underline font-bold"
                          >
                            {shift.cta.label}
                          </Link>
                        )}
                      </div>
                      <div className="dash-v2__ticks">
                        {shift.ticks.map((tick) => (
                          <div key={tick.label} className="dash-v2__tick">
                            <p className="dash-v2__tick-label">{tick.label}</p>
                            <p className="dash-v2__tick-value">{tick.value}</p>
                          </div>
                        ))}
                      </div>

                      {shift.quickDesk?.length ? (
                        <div className="dash-v2__quick-desk">
                          <p className="dash-v2__quick-desk-label">Floor shortcuts</p>
                          <div className="dash-v2__quick-desk-grid">
                            {shift.quickDesk.map((item) => {
                              const className = `dash-v2__quick-desk-item${item.hot ? ' is-hot' : ''}`;
                              if (item.onClick === 'assign') {
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    className={className}
                                    onClick={() => setAssignOpen(true)}
                                  >
                                    <span className="dash-v2__quick-desk-name">{item.label}</span>
                                    <span className="dash-v2__quick-desk-hint">{item.hint}</span>
                                  </button>
                                );
                              }
                              return (
                                <Link
                                  key={item.id}
                                  to={withRange(item.to || '/')}
                                  className={className}
                                >
                                  <span className="dash-v2__quick-desk-name">{item.label}</span>
                                  <span className="dash-v2__quick-desk-hint">{item.hint}</span>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              }

              return (
                <div key={panelId} {...panelProps}>
                  <ShiftCallStack
                    leads={filteredLeads}
                    statusLabels={statusLabels}
                    storageScope={cacheScope}
                    panelId={panelId}
                    panelDragging={dragging}
                    onPanelDragStart={onDragStart}
                    onPanelDragEnd={onDragEnd}
                    onPanelDropOn={(targetId) =>
                      onShiftDrop(
                        {
                          preventDefault() {},
                          stopPropagation() {},
                          dataTransfer: { getData: () => panelId },
                        },
                        targetId
                      )
                    }
                  />
                </div>
              );
            })}
          </section>

          {isAdmin ? (
            <section className="dash-v2__admin-split" aria-label="Team pulse and at-risk desk">
              <EmployeePulseCard employees={employees} variant="side" />
              <FloorRiskCard
                sampleLeads={filteredLeads}
                unassignedCount={unassignedCount}
                dueFollowUps={dueFollowUps || followUpStats?.today || 0}
                missedFollowUps={
                  Array.isArray(missedFollowUps)
                    ? missedFollowUps.length
                    : followUpStats?.missed || 0
                }
                isAdmin={isAdmin}
              />
            </section>
          ) : null}

          {orderedStats.length > 0 ? (
            <section className="dash-v2__stats" aria-label="Key numbers">
              {orderedStats.map((s) => (
                <div
                  key={s.key}
                  className={`dash-v2__stat-wrap${draggingId === s.key ? ' is-dragging' : ''}`}
                  data-stat-id={s.key}
                  onDragOver={(e) => {
                    onDragOver(e);
                    if (draggingId && draggingId !== s.key) {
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
                    onStatDrop(e, s.key);
                  }}
                >
                  <DashDragHandle
                    id={s.key}
                    label={s.label}
                    className="dash-tile-handle--stat"
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    findDropId={findDashDropId}
                    onDropOn={(targetId) =>
                      onStatDrop(
                        { preventDefault() {}, stopPropagation() {}, dataTransfer: { getData: () => s.key } },
                        targetId
                      )
                    }
                  />
                  {draggingId === s.key ? (
                    <span className="dash-drag-holding-pill dash-drag-holding-pill--stat">Holding</span>
                  ) : null}
                  <Link
                    to={withRange(s.to)}
                    className={`dash-v2__stat ${mutedZero(s.value) ? 'is-muted' : ''} no-underline`}
                  >
                    <p className="dash-v2__stat-label">{s.label}</p>
                    <p className="dash-v2__stat-value">{s.value}</p>
                    <p className="dash-v2__stat-hint">{s.hint}</p>
                  </Link>
                </div>
              ))}
            </section>
          ) : null}

          {hasLeads ? (
            <section className="dash-v2__board" aria-label="Home widgets">
              <div className="dash-v2__board-hint-row">
                <p className="dash-v2__board-hint">
                  Use ⠿ to rearrange shift, stats &amp; cards · ⋯ for more options
                </p>
                {layout.hidden.length > 0 ? (
                  <div className="dash-v2__restore">
                    {layout.hidden.map((hid) => {
                      const meta = CORE_WIDGETS.find((w) => w.id === hid);
                      return (
                        <button
                          key={hid}
                          type="button"
                          className="dash-link"
                          onClick={() => {
                            restoreWidget(hid);
                            toast.success('Widget restored');
                          }}
                        >
                          Restore {meta?.defaultTitle || hid}
                        </button>
                      );
                    })}
                    <button type="button" className="dash-link" onClick={resetLayout}>
                      Reset layout
                    </button>
                  </div>
                ) : (
                  <button type="button" className="dash-link" onClick={resetLayout}>
                    Reset layout
                  </button>
                )}
              </div>
              {visibleOrder.map((widgetId) => {
                if (String(widgetId).startsWith('pin:')) {
                  const pin = layout.pins.find((p) => p.id === widgetId);
                  if (!pin) return null;
                  const pinTitle = titleFor(widgetId, pin.title);
                  return (
                    <DashWidget
                      key={widgetId}
                      id={widgetId}
                      title={pinTitle}
                      menuProps={menuFor(widgetId, { openPath: pin.path })}
                      {...dragProps}
                    >
                      <div className="dash-pin-card">
                        <p className="dash-pin-card__copy">
                          Shortcut from the sidebar — open this service on Home.
                        </p>
                        <Link
                          to={withRange(pin.path)}
                          className="btn-primary text-sm no-underline inline-flex"
                        >
                          Open {pin.title}
                        </Link>
                      </div>
                    </DashWidget>
                  );
                }

                if (widgetId === 'followups' && showFollowupsPanel) {
                  return (
                    <DashWidget
                      key={widgetId}
                      id={widgetId}
                      title={titleFor(widgetId, "Today's follow-ups")}
                      className="dash-v2__table-card"
                      action={
                        <Link
                          to={withRange('/follow-ups?type=today')}
                          className="dash-link no-underline"
                        >
                          See all
                        </Link>
                      }
                      menuProps={menuFor(widgetId, {
                        openPath: withRange('/follow-ups?type=today'),
                      })}
                      {...dragProps}
                    >
                      {todayFollowUps.length === 0 ? (
                        <EmptyMotionAvatar
                          label="No follow-ups due today"
                          hint="Scheduled follow-ups walk in here"
                        />
                      ) : (
                        <>
                          <div className="dash-v2__mini-table" role="table">
                            <div className="dash-v2__mini-head" role="row">
                              <span role="columnheader">Customer</span>
                              <span role="columnheader">Due</span>
                              <span role="columnheader">Action</span>
                            </div>
                            {todayFollowUps.slice(0, 6).map((f) => (
                              <div key={f.id} className="dash-v2__mini-row" role="row">
                                <span role="cell" className="truncate font-medium text-main">
                                  {f.lead?.customerName || 'Customer'}
                                </span>
                                <span role="cell" className="text-muted text-xs whitespace-nowrap">
                                  {formatDate(f.scheduledAt)}
                                </span>
                                <span role="cell" className="dash-v2__mini-actions">
                                  <Link
                                    to={withRange(`/leads/${f.leadId || f.lead?.id}`)}
                                    className="btn-secondary text-xs no-underline"
                                  >
                                    Open
                                  </Link>
                                  <button
                                    type="button"
                                    className="btn-primary text-xs"
                                    disabled={completingId === f.id}
                                    onClick={() => markDone(f.id)}
                                  >
                                    Done
                                  </button>
                                </span>
                              </div>
                            ))}
                          </div>
                          <p className="dash-v2__record-count">
                            Total records {todayFollowUps.length}
                          </p>
                        </>
                      )}
                    </DashWidget>
                  );
                }

                if (widgetId === 'customers' && hasLeads) {
                  return (
                    <DashWidget
                      key={widgetId}
                      id={widgetId}
                      title={titleFor(widgetId, 'My customers')}
                      className="dash-v2__table-card"
                      action={
                        <Link to={withRange('/leads')} className="dash-link no-underline">
                          See all
                        </Link>
                      }
                      menuProps={menuFor(widgetId, { openPath: withRange('/leads') })}
                      {...dragProps}
                    >
                      {todayLeads.length === 0 ? (
                        <EmptyMotionAvatar
                          label="No customers yet"
                          hint="Add or import leads to fill this card"
                        />
                      ) : (
                        <>
                          <div className="dash-v2__mini-table" role="table">
                            <div className="dash-v2__mini-head" role="row">
                              <span role="columnheader">Name</span>
                              <span role="columnheader">Status</span>
                              <span role="columnheader">Score</span>
                            </div>
                            {todayLeads.map((lead) => {
                              const scored = computeLeadScore(lead);
                              return (
                                <Link
                                  key={lead.id}
                                  to={withRange(`/leads/${lead.id}`)}
                                  className="dash-v2__mini-row no-underline"
                                  role="row"
                                >
                                  <span role="cell" className="truncate font-medium text-main">
                                    {lead.customerName}
                                  </span>
                                  <span role="cell" className="text-muted text-xs">
                                    {statusLabels[lead.status] || lead.status}
                                  </span>
                                  <span role="cell" className="text-xs text-muted">
                                    {scored.label}
                                  </span>
                                </Link>
                              );
                            })}
                          </div>
                          <p className="dash-v2__record-count">Total records {todayLeads.length}</p>
                        </>
                      )}
                    </DashWidget>
                  );
                }

                if (widgetId === 'funnel' && hasLeads && showWidget('pipeline')) {
                  return (
                    <DashWidget
                      key={widgetId}
                      id={widgetId}
                      title={titleFor(widgetId, 'Sales funnel')}
                      action={
                        funnelTotal > 0 ? (
                          <span className="dash-v2__badge">{funnelTotal} in funnel</span>
                        ) : null
                      }
                      menuProps={menuFor(widgetId, { openPath: '/leads' })}
                      {...dragProps}
                    >
                      {!hasCustomers || funnelTotal === 0 ? (
                        <EmptyMotionAvatar
                          label="Funnel is empty"
                          hint="Stage counts appear with your first leads"
                        />
                      ) : (
                        <ul className="dash-v2__funnel">
                          {funnelRows.map((row) => {
                            const pct =
                              funnelTotal > 0 ? Math.round((row.value / funnelTotal) * 100) : 0;
                            return (
                              <li key={row.status}>
                                <button
                                  type="button"
                                  className="dash-v2__funnel-hit"
                                  onClick={() =>
                                    navigate(
                                      withRange(`/leads?status=${encodeURIComponent(row.status)}`)
                                    )
                                  }
                                >
                                  <div className="dash-v2__funnel-meta">
                                    <span>{row.name}</span>
                                    <strong>
                                      {row.value}
                                      <em>{pct}%</em>
                                    </strong>
                                  </div>
                                  <div className="dash-v2__funnel-track">
                                    <span
                                      style={{ width: `${Math.max(pct, row.value ? 4 : 0)}%` }}
                                    />
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </DashWidget>
                  );
                }

                if (widgetId === 'leaderboard' && showWidget('performance') && isAdmin) {
                  const team = data.employeePerformance || [];
                  return (
                    <DashWidget
                      key={widgetId}
                      id={widgetId}
                      title={titleFor(widgetId, 'Team leaderboard')}
                      menuProps={menuFor(widgetId, { openPath: '/employees' })}
                      {...dragProps}
                    >
                      {team.length === 0 ? (
                        <EmptyMotionAvatar
                          label="No teammates yet"
                          hint="Invite your team to see calls and conversions"
                        />
                      ) : (
                        <ul className="dash-v2__list">
                          {team.slice(0, 6).map((emp) => {
                            const full = employees.find((e) => e.id === emp.id);
                            return (
                              <li key={emp.id}>
                                <button
                                  type="button"
                                  className="dash-v2__list-hit"
                                  onClick={() => navigate(`/employees/${emp.id}/performance`)}
                                >
                                  <Avatar
                                    id={emp.id}
                                    name={emp.name}
                                    gender={full?.gender}
                                    size="sm"
                                  />
                                  <div className="min-w-0 flex-1 text-left">
                                    <p className="font-medium text-main truncate">{emp.name}</p>
                                    <p className="text-xs text-muted">
                                      {(full?.role || '').replace(/_/g, ' ') || 'Teammate'}
                                    </p>
                                  </div>
                                  <div className="text-right text-xs text-muted shrink-0">
                                    <div>{emp.calls ?? 0} calls</div>
                                    <div>{emp.leads ?? 0} leads</div>
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </DashWidget>
                  );
                }

                if (widgetId === 'sources' && hasLeads && showWidget('sources')) {
                  return (
                    <DashWidget
                      key={widgetId}
                      id={widgetId}
                      title={titleFor(widgetId, 'Where customers come from')}
                      menuProps={menuFor(widgetId, {
                        openPath: '/leads',
                        filters: sourceFilterOptions,
                      })}
                      {...dragProps}
                    >
                      {sourceBars.length === 0 ? (
                        <EmptyMotionAvatar
                          label="No sources yet"
                          hint="Charts appear after your first customers"
                        />
                      ) : (
                        <SourcesOriginChart
                          rows={sourceBars}
                          filter={layout.sourceFilter || 'ALL'}
                        />
                      )}
                    </DashWidget>
                  );
                }

                if (widgetId === 'activity' && hasLeads) {
                  return (
                    <DashWidget
                      key={widgetId}
                      id={widgetId}
                      title={titleFor(widgetId, 'Recent activity')}
                      menuProps={menuFor(widgetId, { openPath: '/leads' })}
                      {...dragProps}
                    >
                      {recentActivity.length === 0 ? (
                        <EmptyMotionAvatar
                          label="Quiet for now"
                          hint="Activity appears as you work leads"
                        />
                      ) : (
                        <ul className="dash-v2__list">
                          {recentActivity.map((lead) => {
                            const scored = computeLeadScore(lead);
                            return (
                              <li key={lead.id}>
                                <div className="min-w-0 flex-1">
                                  <Link
                                    to={withRange(`/leads/${lead.id}`)}
                                    className="font-medium text-main truncate hover:underline"
                                  >
                                    {lead.customerName}
                                  </Link>
                                  <p className="text-xs text-muted">
                                    {statusLabels[lead.status] || lead.status}
                                    {' · '}
                                    {formatDate(lead.updatedAt || lead.createdAt)}
                                  </p>
                                </div>
                                <span className="text-xs text-muted shrink-0">{scored.label}</span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </DashWidget>
                  );
                }

                return null;
              })}
            </section>
          ) : null}

          {showEnterpriseAdvisor && hasCustomers ? (
            <EnterpriseAIAdvisor
              data={data}
              followUps={todayFollowUps}
              followUpStats={followUpStats}
              missedFollowUps={missedFollowUps}
              employees={employees}
              statusLabels={statusLabels}
              replyLeads={filteredLeads}
              unassignedCount={unassignedCount}
            />
          ) : null}
        </div>

        <aside className="dash-v2__aside" aria-label="Workspace shortcuts">
          {setupItems.length > 0 ? (
            <div className="dash-v2__card dash-v2__setup">
              <button
                type="button"
                className="dash-v2__setup-toggle"
                aria-expanded={setupOpen}
                onClick={() => setSetupOpen((v) => !v)}
              >
                <span>Set up your workspace</span>
                <span aria-hidden="true">{setupOpen ? '▾' : '▸'}</span>
              </button>
              {setupOpen ? (
                <ul className="dash-v2__setup-list">
                  {setupItems.map((item) => (
                    <li key={item.id}>
                      <span>{item.label}</span>
                      <Link to={withRange(item.action.to)} className="dash-link no-underline">
                        {item.action.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <ReplyQueueCard leads={filteredLeads} unassignedCount={unassignedCount} />

          <div className="dash-v2__card">
            <div className="dash-v2__card-head">
              <h2>Best next call</h2>
            </div>
            {!bestNext ? (
              <EmptyMotionAvatar
                label="No next call yet"
                hint="Ranked customers appear when you add leads"
              />
            ) : (
              <div className="dash-v2__best">
                <LeadScoreBadge lead={bestNext} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-main truncate">{bestNext.customerName}</p>
                  <p className="text-xs text-muted mt-0.5">
                    {statusLabels[bestNext.status] || bestNext.status}
                  </p>
                </div>
                <Link
                  to={withRange(`/leads/${bestNext.id}`)}
                  className="btn-primary text-xs no-underline shrink-0"
                >
                  Open
                </Link>
              </div>
            )}
          </div>

          {showWidget('calls') || hasIvr ? (
            <div className="dash-v2__card">
              <div className="dash-v2__card-head">
                <h2>Call pulse</h2>
                <Link to={withRange('/calls')} className="dash-link no-underline">
                  Logs
                </Link>
              </div>
              <div className="dash-v2__call-grid">
                <div>
                  <p className="dash-v2__stat-label">In</p>
                  <p className={`dash-v2__stat-value ${mutedZero(answered) ? 'is-muted' : ''}`}>
                    {answered}
                  </p>
                </div>
                <div>
                  <p className="dash-v2__stat-label">Missed</p>
                  <p className={`dash-v2__stat-value ${mutedZero(missed) ? 'is-muted' : ''}`}>
                    {missed}
                  </p>
                </div>
                <div>
                  <p className="dash-v2__stat-label">Total</p>
                  <p className={`dash-v2__stat-value ${mutedZero(totalCalls) ? 'is-muted' : ''}`}>
                    {totalCalls}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="dash-v2__card">
            <div className="dash-v2__card-head">
              <h2>Recent</h2>
            </div>
            {recentActivity.length === 0 ? (
              <EmptyMotionAvatar label="No recent moves" hint="Opens and updates land here" />
            ) : (
              <ul className="dash-v2__list">
                {recentActivity.slice(0, 4).map((lead) => (
                  <li key={lead.id}>
                    <Link
                      to={withRange(`/leads/${lead.id}`)}
                      className="font-medium text-main truncate hover:underline min-w-0"
                    >
                      {lead.customerName}
                    </Link>
                    <span className="text-xs text-muted shrink-0">
                      {statusLabels[lead.status] || lead.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {exploreLinks.length > 0 ? (
            <div className="dash-v2__explore">
              <p className="dash-v2__aside-label">Explore</p>
              {exploreLinks.map((item) => (
                <Link
                  key={item.id}
                  to={withRange(item.to)}
                  className="dash-v2__explore-card no-underline"
                >
                  <strong>{item.title}</strong>
                  <span>{item.copy}</span>
                  <em>{item.cta} →</em>
                </Link>
              ))}
            </div>
          ) : null}
        </aside>
      </div>

      <AssignWaitingDialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        onAssigned={() => reload({ soft: true })}
      />
    </div>
  );
}
