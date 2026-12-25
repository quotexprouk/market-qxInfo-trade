/**
 * Zero-inertia, exact 1:1 touch scroll controller.
 *
 * Replaces native mobile momentum/kinetic scrolling and iOS Safari
 * rubber-band overscroll with direct finger-to-scroll synchronization:
 * - Touch move of N px shifts the scrollable container by exactly N px.
 * - Releasing the finger stops movement immediately (zero inertia, zero rAF glide).
 * - Taps below a tiny 3px threshold are untouched so buttons, inputs, and links work normally.
 * - Canvas elements, range sliders, selects, contenteditable nodes, and [data-native-scroll]
 *   are excluded so custom chart gestures and native controls never conflict.
 */

interface ScrollTarget {
  el: HTMLElement;
  isDocument: boolean;
  startScrollTop: number;
  startScrollLeft: number;
}

interface ActiveTouchDrag {
  identifier: number;
  startX: number;
  startY: number;
  axis: 'x' | 'y' | 'none' | null;
  yTarget: ScrollTarget | null;
  xTarget: ScrollTarget | null;
}

const DRAG_THRESHOLD_PX = 3;
let installed = false;

function isExcludedElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target.closest(
      'canvas, select, input[type="range"], [contenteditable="true"], [data-native-scroll]'
    )
  ) {
    return true;
  }
  return false;
}

function getDocumentScrollingElement(): HTMLElement | null {
  const se = document.scrollingElement;
  return se instanceof HTMLElement ? se : document.documentElement;
}

function isScrollableOverflow(value: string): boolean {
  return value === 'auto' || value === 'scroll' || value === 'overlay';
}

function getMaxScrollTop(el: HTMLElement, isDocument: boolean): number {
  const viewportH = isDocument ? window.innerHeight : el.clientHeight;
  return Math.max(0, el.scrollHeight - viewportH);
}

function getMaxScrollLeft(el: HTMLElement, isDocument: boolean): number {
  const viewportW = isDocument ? window.innerWidth : el.clientWidth;
  return Math.max(0, el.scrollWidth - viewportW);
}

function findScrollTargets(startNode: EventTarget | null): {
  yTarget: ScrollTarget | null;
  xTarget: ScrollTarget | null;
} {
  let yTarget: ScrollTarget | null = null;
  let xTarget: ScrollTarget | null = null;
  const docEl = getDocumentScrollingElement();

  let current: HTMLElement | null =
    startNode instanceof HTMLElement
      ? startNode
      : startNode instanceof Node
      ? startNode.parentElement
      : null;

  while (current && current !== document.body && current !== document.documentElement) {
    const style = window.getComputedStyle(current);
    if (!yTarget && isScrollableOverflow(style.overflowY)) {
      if (getMaxScrollTop(current, false) > 1) {
        yTarget = {
          el: current,
          isDocument: false,
          startScrollTop: current.scrollTop,
          startScrollLeft: current.scrollLeft,
        };
      }
    }
    if (!xTarget && isScrollableOverflow(style.overflowX)) {
      if (getMaxScrollLeft(current, false) > 1) {
        xTarget = {
          el: current,
          isDocument: false,
          startScrollTop: current.scrollTop,
          startScrollLeft: current.scrollLeft,
        };
      }
    }
    if (yTarget && xTarget) break;
    current = current.parentElement;
  }

  if (docEl) {
    const docStyle = window.getComputedStyle(docEl);
    const bodyStyle = document.body ? window.getComputedStyle(document.body) : null;
    const yBlocked =
      docStyle.overflowY === 'hidden' && (!bodyStyle || bodyStyle.overflowY === 'hidden');
    const xBlocked =
      docStyle.overflowX === 'hidden' && (!bodyStyle || bodyStyle.overflowX === 'hidden');

    if (!yTarget && !yBlocked && getMaxScrollTop(docEl, true) > 1) {
      yTarget = {
        el: docEl,
        isDocument: true,
        startScrollTop: docEl.scrollTop,
        startScrollLeft: docEl.scrollLeft,
      };
    }
    if (!xTarget && !xBlocked && getMaxScrollLeft(docEl, true) > 1) {
      xTarget = {
        el: docEl,
        isDocument: true,
        startScrollTop: docEl.scrollTop,
        startScrollLeft: docEl.scrollLeft,
      };
    }
  }

  return { yTarget, xTarget };
}

function findTouchById(touches: TouchList, id: number): Touch | null {
  for (let i = 0; i < touches.length; i += 1) {
    const t = touches[i];
    if (t.identifier === id) return t;
  }
  return null;
}

export function installZeroInertiaTouchScroll(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (installed) {
    return () => {};
  }
  installed = true;

  let active: ActiveTouchDrag | null = null;

  const clearActive = () => {
    active = null;
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) {
      clearActive();
      return;
    }
    if (isExcludedElement(e.target)) {
      clearActive();
      return;
    }
    const touch = e.touches[0];
    const { yTarget, xTarget } = findScrollTargets(e.target);

    active = {
      identifier: touch.identifier,
      startX: touch.clientX,
      startY: touch.clientY,
      axis: null,
      yTarget,
      xTarget,
    };
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!active) return;
    if (e.touches.length !== 1) {
      clearActive();
      return;
    }
    const touch = findTouchById(e.touches, active.identifier);
    if (!touch) {
      clearActive();
      return;
    }

    const dx = touch.clientX - active.startX;
    const dy = touch.clientY - active.startY;

    if (active.axis === null) {
      if (Math.abs(dx) < DRAG_THRESHOLD_PX && Math.abs(dy) < DRAG_THRESHOLD_PX) {
        return;
      }
      if (Math.abs(dy) >= Math.abs(dx)) {
        active.axis = active.yTarget ? 'y' : active.xTarget ? 'x' : 'none';
      } else {
        active.axis = active.xTarget ? 'x' : active.yTarget ? 'y' : 'none';
      }
      // Lock anchor at the exact instant dragging begins so there is no initial jump
      active.startX = touch.clientX;
      active.startY = touch.clientY;
      if (active.yTarget) {
        active.yTarget.startScrollTop = active.yTarget.el.scrollTop;
      }
      if (active.xTarget) {
        active.xTarget.startScrollLeft = active.xTarget.el.scrollLeft;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
      return;
    }

    if (e.cancelable) {
      e.preventDefault();
    }

    if (active.axis === 'y' && active.yTarget) {
      const { el, isDocument } = active.yTarget;
      const maxTop = getMaxScrollTop(el, isDocument);
      const rawTop = active.yTarget.startScrollTop - dy;
      const clampedTop = Math.max(0, Math.min(maxTop, rawTop));
      el.scrollTop = clampedTop;
      // Re-anchor at boundary so reversing direction moves 1:1 immediately
      if (clampedTop !== rawTop) {
        active.startY = touch.clientY;
        active.yTarget.startScrollTop = clampedTop;
      }
    } else if (active.axis === 'x' && active.xTarget) {
      const { el, isDocument } = active.xTarget;
      const maxLeft = getMaxScrollLeft(el, isDocument);
      const rawLeft = active.xTarget.startScrollLeft - dx;
      const clampedLeft = Math.max(0, Math.min(maxLeft, rawLeft));
      el.scrollLeft = clampedLeft;
      if (clampedLeft !== rawLeft) {
        active.startX = touch.clientX;
        active.xTarget.startScrollLeft = clampedLeft;
      }
    }
  };

  const onTouchEnd = () => {
    clearActive();
  };

  document.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
  document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
  document.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
  document.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true });

  return () => {
    installed = false;
    clearActive();
    document.removeEventListener('touchstart', onTouchStart, true);
    document.removeEventListener('touchmove', onTouchMove, true);
    document.removeEventListener('touchend', onTouchEnd, true);
    document.removeEventListener('touchcancel', onTouchEnd, true);
  };
}
