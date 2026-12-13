import { useCallback, useEffect, useRef } from 'react';

const MOVE_THRESHOLD = 8;
const HOLD_MS = 180;

/**
 * Grab handle with clear "holding" feedback + touch/pen drag that works on
 * Android / iOS / iPad (HTML5 DnD alone is unreliable there).
 */
export default function DashDragHandle({
  id,
  label = 'Move',
  className = '',
  onDragStart,
  onDragEnd,
  onDropOn,
  findDropId,
}) {
  const btnRef = useRef(null);
  const stateRef = useRef({
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    dragging: false,
    holdTimer: 0,
    ghost: null,
    lastTarget: null,
  });

  const cleanupTouch = useCallback(() => {
    const s = stateRef.current;
    if (s.holdTimer) {
      window.clearTimeout(s.holdTimer);
      s.holdTimer = 0;
    }
    if (s.ghost) {
      s.ghost.remove();
      s.ghost = null;
    }
    s.dragging = false;
    s.pointerId = null;
    s.lastTarget = null;
    document.documentElement.classList.remove('is-dash-dragging');
    document.body.classList.remove('is-dash-dragging');
  }, []);

  useEffect(() => () => cleanupTouch(), [cleanupTouch]);

  const makeGhost = (x, y) => {
    const ghost = document.createElement('div');
    ghost.className = 'dash-drag-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.innerHTML = `<span class="dash-drag-ghost__grip">⠿</span><span class="dash-drag-ghost__text">Holding · ${escapeHtml(label)}</span>`;
    ghost.style.transform = `translate3d(${x + 12}px, ${y + 12}px, 0)`;
    document.body.appendChild(ghost);
    return ghost;
  };

  const startTouchDrag = () => {
    const s = stateRef.current;
    if (s.dragging || s.pointerId == null) return;
    s.dragging = true;
    document.documentElement.classList.add('is-dash-dragging');
    document.body.classList.add('is-dash-dragging');
    s.ghost = makeGhost(s.lastX, s.lastY);
    try {
      btnRef.current?.setPointerCapture(s.pointerId);
    } catch {
      /* ignore */
    }
    const fake = {
      dataTransfer: {
        effectAllowed: 'move',
        setData() {},
        setDragImage() {},
      },
      preventDefault() {},
      stopPropagation() {},
    };
    onDragStart?.(fake, id);
    if (navigator.vibrate) {
      try {
        navigator.vibrate(12);
      } catch {
        /* ignore */
      }
    }
  };

  const onPointerDown = (e) => {
    // Mouse / trackpad keep native HTML5 drag via `draggable`
    if (e.pointerType === 'mouse') return;
    const s = stateRef.current;
    s.pointerId = e.pointerId;
    s.startX = e.clientX;
    s.startY = e.clientY;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.dragging = false;
    try {
      btnRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (s.holdTimer) window.clearTimeout(s.holdTimer);
    s.holdTimer = window.setTimeout(() => {
      startTouchDrag();
    }, HOLD_MS);
  };

  const onPointerLeave = (e) => {
    const s = stateRef.current;
    if (s.pointerId !== e.pointerId) return;
    if (!s.dragging && s.holdTimer) {
      window.clearTimeout(s.holdTimer);
      s.holdTimer = 0;
      try {
        btnRef.current?.releasePointerCapture?.(e.pointerId);
      } catch {
        /* ignore */
      }
      s.pointerId = null;
    }
  };

  const onPointerMove = (e) => {
    const s = stateRef.current;
    if (s.pointerId !== e.pointerId) return;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    if (!s.dragging) {
      if (Math.hypot(dx, dy) > MOVE_THRESHOLD) {
        // Finger moved before hold completed — cancel hold so page can scroll
        if (s.holdTimer) {
          window.clearTimeout(s.holdTimer);
          s.holdTimer = 0;
        }
        // If already past hold, start drag; else treat as scroll intent
        return;
      }
      return;
    }
    e.preventDefault();
    if (s.ghost) {
      s.ghost.style.transform = `translate3d(${e.clientX + 12}px, ${e.clientY + 12}px, 0)`;
    }
    // Hide ghost briefly so elementFromPoint sees the target underneath
    if (s.ghost) s.ghost.style.pointerEvents = 'none';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const dropId = findDropId?.(el) || null;
    if (dropId !== s.lastTarget) {
      s.lastTarget = dropId;
      document.querySelectorAll('.is-dash-drop-target').forEach((n) => {
        n.classList.remove('is-dash-drop-target');
      });
      const node = el?.closest?.('[data-widget-id],[data-shift-id],[data-stat-id],[data-stack-id]');
      if (node && dropId && dropId !== id) node.classList.add('is-dash-drop-target');
    }
  };

  const finishTouch = (e) => {
    const s = stateRef.current;
    if (s.pointerId !== e.pointerId) return;
    const wasDragging = s.dragging;
    let dropId = s.lastTarget;
    if (wasDragging && !dropId) {
      if (s.ghost) s.ghost.style.visibility = 'hidden';
      dropId = findDropId?.(document.elementFromPoint(e.clientX, e.clientY));
    }
    cleanupTouch();
    document.querySelectorAll('.is-dash-drop-target').forEach((n) => {
      n.classList.remove('is-dash-drop-target');
    });
    if (wasDragging) {
      if (dropId && dropId !== id) onDropOn?.(dropId, id);
      onDragEnd?.();
    }
  };

  const onNativeDragStart = (e) => {
    e.stopPropagation();
    document.documentElement.classList.add('is-dash-dragging');
    document.body.classList.add('is-dash-dragging');
    try {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
      const ghost = document.createElement('div');
      ghost.className = 'dash-drag-ghost dash-drag-ghost--native';
      ghost.innerHTML = `<span class="dash-drag-ghost__grip">⠿</span><span class="dash-drag-ghost__text">Holding · ${escapeHtml(label)}</span>`;
      ghost.style.top = '-9999px';
      ghost.style.left = '-9999px';
      document.body.appendChild(ghost);
      e.dataTransfer.setDragImage(ghost, 24, 20);
      window.setTimeout(() => ghost.remove(), 0);
    } catch {
      /* ignore */
    }
    onDragStart?.(e, id);
  };

  const onNativeDragEnd = () => {
    document.documentElement.classList.remove('is-dash-dragging');
    document.body.classList.remove('is-dash-dragging');
    document.querySelectorAll('.is-dash-drop-target').forEach((n) => {
      n.classList.remove('is-dash-drop-target');
    });
    onDragEnd?.();
  };

  return (
    <button
      ref={btnRef}
      type="button"
      className={`dash-tile-handle ${className}`.trim()}
      title={`Hold to move · ${label}`}
      aria-label={`Move ${label}`}
      draggable
      onDragStart={onNativeDragStart}
      onDragEnd={onNativeDragEnd}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishTouch}
      onPointerCancel={finishTouch}
      onPointerLeave={onPointerLeave}
      onLostPointerCapture={finishTouch}
    >
      ⠿
    </button>
  );
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function findDashDropId(el) {
  if (!el || !(el instanceof Element)) return null;
  const hit = el.closest('[data-widget-id],[data-shift-id],[data-stat-id],[data-stack-id]');
  if (!hit) return null;
  return (
    hit.getAttribute('data-widget-id') ||
    hit.getAttribute('data-shift-id') ||
    hit.getAttribute('data-stat-id') ||
    hit.getAttribute('data-stack-id')
  );
}
