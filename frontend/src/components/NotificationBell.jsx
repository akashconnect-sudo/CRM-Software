import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { followUpsApi, leadsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import { useRefreshGuard } from '../hooks/useRefreshGuard';
import { formatDate } from '../utils/constants';

const TYPE_LABELS = {
  LEAD_ASSIGNED: 'Lead',
  FOLLOW_UP_REMINDER: 'Follow-up',
  MISSED_FOLLOW_UP: 'Missed',
  CALL_RECORDING: 'Call',
  DUPLICATE_LEAD: 'Activity',
  CALENDAR_EVENT: 'Calendar',
};

const TYPE_STYLES = {
  LEAD_ASSIGNED: 'bg-blue-500/15 text-blue-500',
  FOLLOW_UP_REMINDER: 'bg-amber-500/15 text-amber-500',
  MISSED_FOLLOW_UP: 'bg-rose-500/15 text-rose-500',
  CALL_RECORDING: 'bg-emerald-500/15 text-emerald-500',
  DUPLICATE_LEAD: 'bg-violet-500/15 text-violet-500',
  CALENDAR_EVENT: 'bg-amber-500/15 text-amber-500',
};

const SWIPE_THRESHOLD = 88;

function useIsMobile(breakpoint = 640) {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => setMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [breakpoint]);

  return mobile;
}

function SwipeNoticeRow({ n, typeIcons, onOpen, onDismiss, enableSwipe }) {
  const startX = useRef(0);
  const startY = useRef(0);
  const dragging = useRef(false);
  const [offset, setOffset] = useState(0);
  const [exiting, setExiting] = useState(false);

  const finishDismiss = useCallback(
    (dir) => {
      setExiting(true);
      setOffset(dir * (typeof window !== 'undefined' ? window.innerWidth : 400));
      window.setTimeout(() => onDismiss(n), 180);
    },
    [n, onDismiss]
  );

  const onTouchStart = (e) => {
    if (!enableSwipe) return;
    const t = e.touches[0];
    startX.current = t.clientX;
    startY.current = t.clientY;
    dragging.current = true;
  };

  const onTouchMove = (e) => {
    if (!enableSwipe || !dragging.current) return;
    const t = e.touches[0];
    const dx = t.clientX - startX.current;
    const dy = t.clientY - startY.current;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) {
      dragging.current = false;
      setOffset(0);
      return;
    }
    if (Math.abs(dx) > 8) e.preventDefault();
    setOffset(dx);
  };

  const onTouchEnd = () => {
    if (!enableSwipe) return;
    dragging.current = false;
    if (Math.abs(offset) >= SWIPE_THRESHOLD) {
      finishDismiss(offset > 0 ? 1 : -1);
      return;
    }
    setOffset(0);
  };

  return (
    <div className="notif-swipe">
      <div
        className={`notif-swipe__hint${Math.abs(offset) > 24 ? ' is-visible' : ''}`}
        aria-hidden="true"
      >
        Clear
      </div>
      <button
        type="button"
        onClick={() => {
          if (Math.abs(offset) > 12 || exiting) return;
          onOpen(n);
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => {
          dragging.current = false;
          setOffset(0);
        }}
        className="notif-swipe__card w-full rounded-2xl border border-default bg-[var(--surface)] px-3 py-3 text-left transition-all hover:border-primary-500/50 hover:bg-[var(--surface-hover)]"
        style={{
          transform: `translateX(${offset}px)`,
          opacity: exiting ? 0 : 1 - Math.min(0.45, Math.abs(offset) / 280),
          transition: dragging.current ? 'none' : 'transform 0.18s ease, opacity 0.18s ease',
          touchAction: enableSwipe ? 'pan-y' : 'auto',
        }}
      >
        <div className="flex gap-3">
          <div
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
            style={{ backgroundColor: 'var(--surface-hover)' }}
          >
            {typeIcons[n.type] || '🔔'}
          </div>
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2">
              <p className="break-words text-sm font-semibold text-main">{n.title}</p>
              <span
                className={`inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${TYPE_STYLES[n.type] || 'bg-primary-500/15 text-primary-500'}`}
              >
                {TYPE_LABELS[n.type] || n.type}
              </span>
            </div>
            <p className="mt-1 break-words text-sm leading-6 text-muted">{n.message}</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-[11px] text-subtle">{formatDate(n.createdAt)}</p>
              <span className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-primary-500" />
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}

function InboxPanel({
  summary,
  notifications,
  unreadCount,
  refreshing,
  onRefresh,
  onMarkAllRead,
  onItemClick,
  onDismiss,
  onClose,
  typeIcons,
  enableSwipe,
}) {
  return (
    <>
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-default px-4 pb-4 pt-5 sm:px-4">
        <div className="min-w-0 flex-1 overflow-hidden pr-2">
          <p className="text-[11px] uppercase tracking-[0.2em] text-primary-500/90">Inbox</p>
          <h3 className="mt-1 text-lg font-semibold text-main sm:text-base">Notifications</h3>
          <p className="mt-1 text-sm text-muted whitespace-nowrap overflow-hidden text-ellipsis">
            {summary}
          </p>
          {enableSwipe && notifications.length > 0 ? (
            <p className="mt-1 text-[11px] text-subtle">Swipe left or right to clear</p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="rounded-full border border-default px-3 py-1.5 text-xs font-medium text-main transition hover:border-primary-500/50 hover:text-primary-500 disabled:opacity-50"
            style={{ backgroundColor: 'var(--surface-hover)' }}
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="rounded-full px-3 py-1.5 text-xs font-medium text-muted transition hover:text-main"
            >
              Clear all
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-[var(--surface-hover)] hover:text-main sm:hidden"
            aria-label="Close notifications"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1 pt-2">
        {notifications.length === 0 ? (
          <div className="mx-3 my-8 rounded-2xl border border-dashed border-default px-5 py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-500/10 text-2xl">
              ✨
            </div>
            <p className="mt-4 text-sm font-semibold text-main">You’re all caught up</p>
            <p className="mt-2 text-sm text-muted">
              New follow-ups, assignments, and alerts will appear here instantly.
            </p>
          </div>
        ) : (
          <div className="space-y-2 px-2 pb-2">
            {notifications.map((n) => (
              <SwipeNoticeRow
                key={n.id}
                n={n}
                typeIcons={typeIcons}
                enableSwipe={enableSwipe}
                onOpen={onItemClick}
                onDismiss={onDismiss}
              />
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-default px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link
          to="/settings"
          onClick={onClose}
          className="flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-primary-500 transition hover:bg-primary-500/10"
        >
          Notification & automation settings
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </>
  );
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [animateBell, setAnimateBell] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const [attentionCount, setAttentionCount] = useState(0);
  const [clearing, setClearing] = useState(false);
  const btnRef = useRef(null);
  const prevUnread = useRef(0);
  const isMobile = useIsMobile();
  const toast = useToast();
  const { user, isAdmin } = useAuth();
  const {
    notifications,
    unreadCount,
    refreshing,
    markAllRead,
    dismissNotification,
    handleNotificationClick,
    refresh,
    typeIcons,
  } = useNotifications();

  useEffect(() => {
    if (!user) {
      setAttentionCount(0);
      return undefined;
    }
    let cancelled = false;
    const loadAttention = async () => {
      try {
        const tasks = [followUpsApi.dashboard()];
        if (isAdmin) {
          tasks.unshift(leadsApi.list({ assignedToId: 'unassigned', limit: 1, page: 1 }));
        }
        const results = await Promise.all(tasks);
        let unassigned = 0;
        let fuPayload;
        if (isAdmin) {
          unassigned = results[0]?.data?.pagination?.total ?? 0;
          fuPayload = results[1]?.data?.data;
        } else {
          fuPayload = results[0]?.data?.data;
        }
        const due = (fuPayload?.today ?? 0) + (fuPayload?.missed ?? 0);
        if (!cancelled) setAttentionCount(unassigned + due);
      } catch {
        if (!cancelled) setAttentionCount(0);
      }
    };
    loadAttention();
    const timer = window.setInterval(loadAttention, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [user, isAdmin]);

  /** Unread inbox first; desk attention only when inbox is empty. */
  const badgeCount = unreadCount > 0 ? unreadCount : attentionCount;

  const summary = useMemo(() => {
    if (!notifications.length) return 'You’re all caught up';
    return `${notifications.length} unread notification${notifications.length === 1 ? '' : 's'}`;
  }, [notifications.length]);

  const onItemClick = (n) => {
    setOpen(false);
    handleNotificationClick(n);
  };

  const onDismiss = useCallback(
    (n) => {
      void dismissNotification(n);
    },
    [dismissNotification]
  );

  const onMarkAllRead = useCallback(async () => {
    if (clearing) return;
    setClearing(true);
    try {
      await markAllRead();
      toast.success('Notifications cleared');
    } catch {
      toast.error('Could not clear notifications');
    } finally {
      setClearing(false);
    }
  }, [clearing, markAllRead, toast]);

  const refreshGuard = useRefreshGuard({ cooldownMs: 1200 });
  const onRefresh = useCallback(async () => {
    await refreshGuard.run(async () => {
      const result = await refresh({ showLoading: true, fullRefresh: true });
      if (result?.ok) {
        toast.success(result.count ? `${result.count} notification(s)` : 'Notifications updated');
      } else {
        toast.error('Could not refresh notifications');
      }
    });
  }, [refresh, refreshGuard, toast]);

  useEffect(() => {
    if (unreadCount > prevUnread.current) {
      setAnimateBell(true);
      const timer = window.setTimeout(() => setAnimateBell(false), 900);
      prevUnread.current = unreadCount;
      return () => window.clearTimeout(timer);
    }
    prevUnread.current = unreadCount;
    return undefined;
  }, [unreadCount]);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open || isMobile || !btnRef.current) {
      setAnchor(null);
      return undefined;
    }
    const update = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      setAnchor({
        top: r.bottom + 8,
        right: Math.max(8, window.innerWidth - r.right),
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const panelProps = {
    summary,
    notifications,
    unreadCount,
    refreshing: refreshing || refreshGuard.busy || clearing,
    onRefresh,
    onMarkAllRead,
    onItemClick,
    onDismiss,
    onClose: () => setOpen(false),
    typeIcons,
    enableSwipe: isMobile,
  };

  const portal =
    open &&
    createPortal(
      <>
        <div
          className="fixed inset-0 z-[200] bg-slate-950/50 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
        {isMobile ? (
          <div
            className="fixed inset-0 z-[201] flex flex-col overflow-hidden"
            style={{ backgroundColor: 'var(--bg-app)' }}
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
          >
            <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[var(--border)] sm:hidden" />
            <InboxPanel {...panelProps} />
          </div>
        ) : (
          <div
            className="fixed z-[201] flex max-h-[min(85vh,640px)] w-[min(100vw-1rem,420px)] flex-col overflow-hidden rounded-2xl border border-default shadow-2xl"
            style={{
              top: anchor?.top ?? 72,
              right: anchor?.right ?? 16,
              backgroundColor: 'var(--surface-elevated)',
              boxShadow: 'var(--shadow-card)',
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
          >
            <InboxPanel {...panelProps} />
          </div>
        )}
      </>,
      document.body
    );

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-all duration-200 ${
          badgeCount > 0
            ? 'border-primary-500/60 bg-primary-500/10 shadow-[0_0_0_1px_rgba(59,130,246,0.18)]'
            : 'border-default bg-[var(--surface-hover)]'
        }`}
        style={{
          backgroundColor: badgeCount > 0 ? 'rgba(59,130,246,0.08)' : 'var(--surface-hover)',
        }}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : attentionCount > 0
              ? `Notifications, ${attentionCount} need attention`
              : 'Notifications'
        }
        aria-expanded={open}
      >
        <span
          className={`text-lg ${badgeCount > 0 ? 'animate-pulse' : ''} ${animateBell ? 'animate-bell-shake' : ''}`}
        >
          🔔
        </span>
        {badgeCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-[1.2rem] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-[var(--bg-app)]">
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        )}
      </button>
      {portal}
    </>
  );
}
