/**
 * Controlled smooth touch scroll controller across the entire app:
 *
 * - Exact 1:1 finger-to-scroll tracking while touching/dragging.
 * - Normal / slow slide (up or down): settles gently with at most a 5% micro-ease, then stops.
 * - Fast / strong flick: smoothly auto-scrolls with ease-out deceleration, strictly capped at
 *   50% of the visible container height/width (never exceeds 50%).
 * - Touching the screen cancels any active auto-scroll immediately.
 * - Canvas elements, touch-action: none regions (the trading chart), range sliders, selects,
 *   contenteditable nodes, and [data-native-scroll] are excluded so chart controls never conflict.
 */

interface ScrollTarget {
  el: HTMLElement;
  isDocument: boolean;
  startScrollTop: number;
  startScrollLeft: number;
}

interface TouchSample {
  x: number;
  y: number;
  t: number;
}

interface ActiveTouchDrag {
  identifier: number;
  startX: number;
  startY: number;
  dragStartX: number;
  dragStartY: number;
  axis: 'x' | 'y' | 'none' | null;
  yTarget: ScrollTarget | null;
  xTarget: ScrollTarget | null;
  samples: TouchSample[];
}

const DRAG_THRESHOLD_PX = 3;
const VELOCITY_WINDOW_MS = 110;
const STALE_TOUCH_MS = 90;
const FLICK_VELOCITY_THRESHOLD = 0.45; // px/ms — below this = normal slide (5% max settle)
const FLICK_MAX_VELOCITY = 1.9; // px/ms — reaches full 50% cap
const NORMAL_SETTLE_RATIO = 0.05; // 5% micro-settle for normal slides
const MAX_FLICK_RATIO = 0.5; // 50% strict cap for fast flicks

let installed = false;

function isExcludedElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target.closest(
      'canvas, select, input[type="range"], [contenteditable="true"], [data-native-scroll], .touch-none'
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

function pruneSamples(samples: TouchSample[], now: number): void {
  while (samples.length > 2 && now - samples[0].t > VELOCITY_WINDOW_MS) {
    samples.shift();
  }
}

function computeReleaseVelocity(samples: TouchSample[], axis: 'x' | 'y', now: number): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  if (now - last.t > STALE_TOUCH_MS) return 0;

  let first = samples[0];
  for (let i = samples.length - 2; i >= 0; i -= 1) {
    if (last.t - samples[i].t >= 20) {
      first = samples[i];
      break;
    }
  }
  const dt = last.t - first.t;
  if (dt < 8) return 0;
  const delta = axis === 'y' ? last.y - first.y : last.x - first.x;
  return delta / dt; // px / ms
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
  let glideRafId = 0;

  const stopGlide = () => {
    if (glideRafId !== 0) {
      cancelAnimationFrame(glideRafId);
      glideRafId = 0;
    }
  };

  const clearActive = () => {
    active = null;
  };

  const startGlide = (
    target: ScrollTarget,
    axis: 'x' | 'y',
    rawDeltaPx: number,
    durationMs: number
  ) => {
    stopGlide();
    const { el, isDocument } = target;
    const startPos = axis === 'y' ? el.scrollTop : el.scrollLeft;
    const maxPos =
      axis === 'y' ? getMaxScrollTop(el, isDocument) : getMaxScrollLeft(el, isDocument);
    const targetPos = Math.max(0, Math.min(maxPos, startPos + rawDeltaPx));
    const actualDelta = targetPos - startPos;
    if (Math.abs(actualDelta) < 1) return;

    const startTime = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      // Smooth cubic ease-out deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextPos = startPos + actualDelta * eased;
      if (axis === 'y') {
        el.scrollTop = nextPos;
      } else {
        el.scrollLeft = nextPos;
      }
      if (progress < 1) {
        glideRafId = requestAnimationFrame(step);
      } else {
        if (axis === 'y') {
          el.scrollTop = targetPos;
        } else {
          el.scrollLeft = targetPos;
        }
        glideRafId = 0;
      }
    };
    glideRafId = requestAnimationFrame(step);
  };

  const onTouchStart = (e: TouchEvent) => {
    // Always stop any ongoing auto-scroll immediately on new touch
    stopGlide();

    if (e.touches.length !== 1) {
      clearActive();
      return;
    }
    if (isExcludedElement(e.target)) {
      clearActive();
      return;
    }
    const touch = e.touches[0];
    const now = performance.now();
    const { yTarget, xTarget } = findScrollTargets(e.target);

    active = {
      identifier: touch.identifier,
      startX: touch.clientX,
      startY: touch.clientY,
      dragStartX: touch.clientX,
      dragStartY: touch.clientY,
      axis: null,
      yTarget,
      xTarget,
      samples: [{ x: touch.clientX, y: touch.clientY, t: now }],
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

    const now = performance.now();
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
      active.dragStartX = touch.clientX;
      active.dragStartY = touch.clientY;
      active.samples = [{ x: touch.clientX, y: touch.clientY, t: now }];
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

    active.samples.push({ x: touch.clientX, y: touch.clientY, t: now });
    pruneSamples(active.samples, now);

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

  const onTouchEnd = (e: TouchEvent) => {
    const ended = active;
    clearActive();
    if (!ended || e.type === 'touchcancel') return;
    if (ended.axis !== 'y' && ended.axis !== 'x') return;

    const target = ended.axis === 'y' ? ended.yTarget : ended.xTarget;
    if (!target) return;

    const now = performance.now();
    pruneSamples(ended.samples, now);
    const velocity = computeReleaseVelocity(ended.samples, ended.axis, now);
    const speed = Math.abs(velocity);
    if (speed < 0.04) return;

    const containerSpan =
      ended.axis === 'y'
        ? target.isDocument
          ? window.innerHeight
          : target.el.clientHeight
        : target.isDocument
        ? window.innerWidth
        : target.el.clientWidth;

    const lastSample = ended.samples[ended.samples.length - 1];
    const dragDist = lastSample
      ? Math.abs(
          ended.axis === 'y' ? lastSample.y - ended.dragStartY : lastSample.x - ended.dragStartX
        )
      : 0;

    // Direction: finger moving UP (negative velocity) scrolls content DOWN (+delta)
    const dir = velocity < 0 ? 1 : -1;

    if (speed < FLICK_VELOCITY_THRESHOLD) {
      // Normal smooth slide (up or down): tiny 5% settle only, then stop cleanly
      const settleDist = Math.min(dragDist * NORMAL_SETTLE_RATIO, containerSpan * NORMAL_SETTLE_RATIO);
      if (settleDist >= 1.5) {
        startGlide(target, ended.axis, dir * settleDist, 130);
      }
      return;
    }

    // Fast/strong flick: smooth auto-scroll capped strictly at 50% of container span
    const normFlick = Math.min(
      1,
      (speed - FLICK_VELOCITY_THRESHOLD) / (FLICK_MAX_VELOCITY - FLICK_VELOCITY_THRESHOLD)
    );
    const glideRatio =
      NORMAL_SETTLE_RATIO +
      (MAX_FLICK_RATIO - NORMAL_SETTLE_RATIO) * (1 - Math.pow(1 - normFlick, 1.8));
    const glideDist = Math.min(containerSpan * MAX_FLICK_RATIO, containerSpan * glideRatio);
    const durationMs = Math.round(240 + normFlick * 240);

    startGlide(target, ended.axis, dir * glideDist, durationMs);
  };

  document.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
  document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
  document.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
  document.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true });

  return () => {
    installed = false;
    stopGlide();
    clearActive();
    document.removeEventListener('touchstart', onTouchStart, true);
    document.removeEventListener('touchmove', onTouchMove, true);
    document.removeEventListener('touchend', onTouchEnd, true);
    document.removeEventListener('touchcancel', onTouchEnd, true);
  };
}
