import { useEffect, useRef } from 'react';

const EDGE = 88;
const MAX_STEP = 32;

function scrollStep(clientY) {
  const vh = window.innerHeight || 0;
  if (!vh) return 0;
  if (clientY < EDGE) {
    const t = 1 - clientY / EDGE;
    return -Math.ceil(MAX_STEP * Math.min(1, Math.max(0, t)));
  }
  if (clientY > vh - EDGE) {
    const t = (clientY - (vh - EDGE)) / EDGE;
    return Math.ceil(MAX_STEP * Math.min(1, Math.max(0, t)));
  }
  return 0;
}

/**
 * While a dashboard tile is held, keep the page scrolling near viewport edges.
 * Works for HTML5 drag (desktop) and pointer-driven drag (touch / pen).
 */
export function useDashDragScroll(active) {
  const lastY = useRef(null);
  const raf = useRef(0);

  useEffect(() => {
    if (!active) {
      lastY.current = null;
      if (raf.current) {
        cancelAnimationFrame(raf.current);
        raf.current = 0;
      }
      return undefined;
    }

    const mark = (y) => {
      if (typeof y === 'number' && Number.isFinite(y)) lastY.current = y;
    };

    const onDragOver = (e) => {
      mark(e.clientY);
      // Allow drop + keep events flowing while near edges
      e.preventDefault();
    };
    const onDrag = (e) => {
      if (e.clientY) mark(e.clientY);
    };
    const onPointerMove = (e) => {
      mark(e.clientY);
    };

    const tick = () => {
      const y = lastY.current;
      if (y != null) {
        const dy = scrollStep(y);
        if (dy) {
          window.scrollBy({ top: dy, left: 0, behavior: 'auto' });
          // Nested scroll parents (rare) — nudge nearest overflow container too
          const el = document.elementFromPoint(
            Math.min(window.innerWidth - 2, Math.max(2, window.innerWidth / 2)),
            Math.min(window.innerHeight - 2, Math.max(2, vhSafe(y)))
          );
          let node = el;
          while (node && node !== document.body) {
            if (node instanceof HTMLElement) {
              const style = window.getComputedStyle(node);
              const oy = style.overflowY;
              if (
                (oy === 'auto' || oy === 'scroll') &&
                node.scrollHeight > node.clientHeight + 4
              ) {
                node.scrollTop += dy;
                break;
              }
            }
            node = node.parentElement;
          }
        }
      }
      raf.current = requestAnimationFrame(tick);
    };

    document.addEventListener('dragover', onDragOver, { passive: false });
    document.addEventListener('drag', onDrag, { passive: true });
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    raf.current = requestAnimationFrame(tick);

    return () => {
      document.removeEventListener('dragover', onDragOver);
      document.removeEventListener('drag', onDrag);
      document.removeEventListener('pointermove', onPointerMove);
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [active]);
}

function vhSafe(y) {
  const vh = window.innerHeight || 0;
  return Math.min(vh - 2, Math.max(2, y));
}
