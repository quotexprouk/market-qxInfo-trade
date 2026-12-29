import React, { useEffect, useRef, useState } from 'react';
import { getActiveManualPullRefresh } from '../utils/manualPullRefresh';

const ENGAGE_PX = 18;
const TRIGGER_PX = 76;
const MAX_PULL_PX = 96;
const RING_RADIUS = 13;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function isMobileTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (!hasTouch) return false;
  const coarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return coarse || window.innerWidth < 1024;
}

function isAtDocumentTop(): boolean {
  const scrollY = window.scrollY ?? window.pageYOffset ?? 0;
  const docTop = document.documentElement?.scrollTop ?? 0;
  const bodyTop = document.body?.scrollTop ?? 0;
  return scrollY <= 0 && docTop <= 0 && bodyTop <= 0;
}

function areAncestorsAtTop(target: EventTarget | null): boolean {
  let node: HTMLElement | null =
    target instanceof HTMLElement
      ? target
      : target instanceof Node
      ? target.parentElement
      : null;

  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      node.scrollHeight > node.clientHeight + 1 &&
      node.scrollTop > 0
    ) {
      return false;
    }
    node = node.parentElement;
  }
  return true;
}

function isExcludedTarget(target: EventTarget | null, allowInsideModal: boolean): boolean {
  const el = target instanceof Element ? target : null;
  if (!el) return false;
  const selectors = [
    'input',
    'textarea',
    'select',
    '[contenteditable="true"]',
    'canvas',
    '.touch-none',
    '[aria-label="Advance chart preview"]',
    '[data-no-pull-refresh]',
    '.qx-account-panel',
    '.qx-notif-dropdown',
    '.qx-notif-mobile-sheet',
  ];
  if (!allowInsideModal) {
    selectors.push('[role="dialog"]', '[aria-modal="true"]');
  }
  return Boolean(el.closest(selectors.join(',')));
}

function computePullPx(rawDy: number): number {
  const delta = Math.max(0, rawDy - ENGAGE_PX);
  if (delta <= 0) return 0;
  return Math.min(MAX_PULL_PX, Math.pow(delta, 0.88) * 1.45);
}

export const PullToReload: React.FC = () => {
  const [phase, setPhase] = useState<'idle' | 'pulling' | 'reloading' | 'manualRefreshing'>('idle');
  const [armed, setArmed] = useState(false);
  const [manualLabel, setManualLabel] = useState('Refreshing...');

  const indicatorRef = useRef<HTMLDivElement>(null);
  const progressArcRef = useRef<SVGCircleElement>(null);
  const ringGroupRef = useRef<SVGGElement>(null);
  const reloadTimerRef = useRef<number | null>(null);
  const armedRef = useRef(false);

  const stateRef = useRef<{
    active: boolean;
    engaged: boolean;
    reloading: boolean;
    identifier: number | null;
    startX: number;
    startY: number;
    pullPx: number;
  }>({
    active: false,
    engaged: false,
    reloading: false,
    identifier: null,
    startX: 0,
    startY: 0,
    pullPx: 0,
  });

  useEffect(() => {
    const applyVisual = (pullPx: number, snapping: boolean) => {
      const el = indicatorRef.current;
      const arc = progressArcRef.current;
      const grp = ringGroupRef.current;
      const progress = Math.max(0, Math.min(1, pullPx / TRIGGER_PX));

      if (el) {
        el.style.transition = snapping
          ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'none';
        el.style.transform = `translate3d(-50%, ${pullPx.toFixed(1)}px, 0)`;
        el.style.opacity = pullPx > 1 ? String(Math.min(1, 0.25 + progress * 0.75)) : '0';
      }

      if (arc) {
        const offset = RING_CIRCUMFERENCE * (1 - progress * 0.85);
        arc.style.strokeDashoffset = String(offset.toFixed(2));
      }

      if (grp) {
        const deg = progress * 240;
        grp.setAttribute('transform', `rotate(${deg.toFixed(1)} 18 18)`);
      }
    };

    const setArmedSafe = (next: boolean) => {
      if (armedRef.current !== next) {
        armedRef.current = next;
        setArmed(next);
      }
    };

    const resetGesture = (snapBack: boolean) => {
      const st = stateRef.current;
      st.active = false;
      st.engaged = false;
      st.identifier = null;
      st.pullPx = 0;
      setArmedSafe(false);
      if (snapBack) {
        applyVisual(0, true);
      }
      setPhase('idle');
    };

    const triggerFullReload = () => {
      const st = stateRef.current;
      if (st.reloading) return;
      const customHandler = getActiveManualPullRefresh();
      if (customHandler) {
        st.reloading = true;
        st.active = false;
        st.engaged = false;
        st.identifier = null;
        setArmedSafe(false);
        applyVisual(0, true);
        setManualLabel(customHandler.label || 'Refreshing...');
        setPhase('manualRefreshing');
        Promise.resolve(customHandler.onRefresh())
          .catch(() => {
            // Errors are surfaced by each individual section
          })
          .finally(() => {
            reloadTimerRef.current = window.setTimeout(() => {
              reloadTimerRef.current = null;
              stateRef.current.reloading = false;
              setPhase('idle');
            }, 220);
          });
        return;
      }

      st.reloading = true;
      st.active = false;
      st.engaged = false;
      st.identifier = null;
      setArmedSafe(true);
      setPhase('reloading');

      if (indicatorRef.current) {
        indicatorRef.current.style.transition =
          'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease';
        indicatorRef.current.style.transform = `translate3d(-50%, ${TRIGGER_PX}px, 0)`;
        indicatorRef.current.style.opacity = '1';
      }

      // Allow one paint frame so the dark striped skeleton + circular Quotex spinner
      // remain visibly displayed right as the real browser full-page reload starts.
      requestAnimationFrame(() => {
        reloadTimerRef.current = window.setTimeout(() => {
          reloadTimerRef.current = null;
          window.location.reload();
        }, 70);
      });
    };

    const onTouchStart = (e: TouchEvent) => {
      if (stateRef.current.reloading || document.hidden) return;
      if (!isMobileTouchDevice()) return;
      if (e.touches.length !== 1) return;
      const hasCustomHandler = Boolean(getActiveManualPullRefresh());
      if (!hasCustomHandler && !isAtDocumentTop()) return;
      if (isExcludedTarget(e.target, hasCustomHandler)) return;
      if (!areAncestorsAtTop(e.target)) return;

      const t = e.touches[0];
      const maxStartY = hasCustomHandler ? window.innerHeight * 0.55 : window.innerHeight * 0.2;
      if (t.clientY > maxStartY) return;
      stateRef.current.active = true;
      stateRef.current.engaged = false;
      stateRef.current.identifier = t.identifier;
      stateRef.current.startX = t.clientX;
      stateRef.current.startY = t.clientY;
      stateRef.current.pullPx = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      const st = stateRef.current;
      if (!st.active || st.reloading) return;
      if (e.touches.length !== 1) {
        resetGesture(st.engaged);
        return;
      }

      let touch: Touch | null = null;
      for (let i = 0; i < e.touches.length; i += 1) {
        if (e.touches[i].identifier === st.identifier) {
          touch = e.touches[i];
          break;
        }
      }
      if (!touch) {
        resetGesture(st.engaged);
        return;
      }

      const dx = touch.clientX - st.startX;
      const dy = touch.clientY - st.startY;

      if (!st.engaged) {
        // Cancel immediately on upward swipe or horizontal gesture
        if (dy < -6 || Math.abs(dx) > Math.max(14, Math.abs(dy) * 0.7)) {
          resetGesture(false);
          return;
        }
        // Re-verify still at absolute top before engaging
        const hasCustomHandler = Boolean(getActiveManualPullRefresh());
        if ((!hasCustomHandler && !isAtDocumentTop()) || !areAncestorsAtTop(e.target)) {
          resetGesture(false);
          return;
        }
        if (dy >= ENGAGE_PX && dy > Math.abs(dx) * 1.5) {
          st.engaged = true;
          setPhase('pulling');
        } else {
          return;
        }
      }

      if (dy <= ENGAGE_PX) {
        st.pullPx = 0;
        setArmedSafe(false);
        applyVisual(0, false);
        return;
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const pullPx = computePullPx(dy);
      st.pullPx = pullPx;
      setArmedSafe(pullPx >= TRIGGER_PX);
      applyVisual(pullPx, false);
    };

    const onTouchEnd = () => {
      const st = stateRef.current;
      if (!st.active || st.reloading) return;
      if (st.engaged && st.pullPx >= TRIGGER_PX) {
        triggerFullReload();
        return;
      }
      resetGesture(st.engaged);
    };

    const onPageShow = () => {
      if (reloadTimerRef.current !== null) {
        window.clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }
      stateRef.current.reloading = false;
      stateRef.current.active = false;
      stateRef.current.engaged = false;
      stateRef.current.identifier = null;
      stateRef.current.pullPx = 0;
      setArmedSafe(false);
      setPhase('idle');
      applyVisual(0, false);
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('pageshow', onPageShow);

    return () => {
      if (reloadTimerRef.current !== null) {
        window.clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  return (
    <>
      {/* Top-edge Pull-to-Refresh Circular Indicator (tracks finger smoothly with zero layout shift) */}
      <div
        ref={indicatorRef}
        aria-hidden={phase === 'idle'}
        style={{
          top: 'calc(env(safe-area-inset-top, 0px) - 48px)',
          transform: 'translate3d(-50%, 0px, 0)',
          opacity: 0,
        }}
        className={`fixed left-1/2 z-[260] w-[42px] h-[42px] rounded-full bg-white shadow-[0_6px_22px_rgba(0,0,0,0.38)] flex items-center justify-center pointer-events-none select-none will-change-transform ${
          phase === 'reloading' || phase === 'manualRefreshing' ? 'opacity-0 invisible' : ''
        }`}
      >
        <svg viewBox="0 0 36 36" className="w-[36px] h-[36px]" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(0, 149, 255, 0.2)"
            strokeWidth="2.4"
          />
          <g ref={ringGroupRef} transform="rotate(0 18 18)">
            <circle
              ref={progressArcRef}
              cx="18"
              cy="18"
              r={RING_RADIUS}
              fill="none"
              stroke={armed ? '#0095FF' : '#35B2FF'}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE}
            />
          </g>
        </svg>
        <div
          aria-hidden="true"
          className="absolute w-[18px] h-[18px] bg-[#EC3B36] [mask-image:url('/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png')] [mask-size:contain] [mask-repeat:no-repeat] [mask-position:center] [-webkit-mask-image:url('/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png')] [-webkit-mask-size:contain] [-webkit-mask-repeat:no-repeat] [-webkit-mask-position:center]"
        />
      </div>

      {/* Compact in-place spinner pill for manual admin section refreshes */}
      {phase === 'manualRefreshing' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 z-[260] pointer-events-none select-none"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 14px)' }}
        >
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#13192B]/95 border border-[#0095FF]/45 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md">
            <span className="w-4 h-4 rounded-full border-2 border-[#0095FF]/30 border-t-[#0095FF] animate-spin" />
            <span className="text-[12px] font-bold text-[#DCEBFF] whitespace-nowrap">
              {manualLabel}
            </span>
          </div>
        </div>
      )}

      {/* Full-page dark striped reload skeleton + centered Quotex circular spinner matching reference video */}
      {phase === 'reloading' && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Reloading page"
          className="fixed inset-0 z-[150] bg-[#1C1F2D] flex flex-col overflow-hidden pointer-events-auto select-none qx-ptr-fade-in"
        >
          {/* Top header skeleton bars */}
          <div className="pt-[env(safe-area-inset-top,0px)] h-[calc(44px+env(safe-area-inset-top,0px))] px-[10px] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <div className="h-[26px] w-[112px] rounded-[4px] bg-[#2B3040]" />
              <div className="h-[26px] w-[52px] rounded-[4px] bg-[#2B3040]" />
            </div>
            <div className="h-[26px] w-[72px] rounded-[4px] bg-[#2B3040]" />
          </div>

          {/* Diagonal striped chart skeleton region */}
          <div className="flex-1 min-h-0 qx-ptr-skeleton-bg relative flex items-center justify-center">
            <div className="relative w-[78px] h-[78px] flex items-center justify-center">
              <div
                className="absolute w-[64px] h-[64px] rounded-full bg-white shadow-[0_6px_24px_rgba(0,0,0,0.34)]"
                aria-hidden="true"
              />
              <svg viewBox="0 0 60 60" className="w-full h-full relative z-10" aria-hidden="true">
                <circle
                  cx="30"
                  cy="30"
                  r="26"
                  fill="none"
                  stroke="rgba(0, 149, 255, 0.22)"
                  strokeWidth="1.8"
                />
                <circle
                  cx="30"
                  cy="30"
                  r="26"
                  fill="none"
                  stroke="#0095FF"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeDasharray="82 164"
                  className="qx-ptr-spinner-arc"
                />
              </svg>
              <div
                aria-hidden="true"
                className="absolute z-20 w-[34px] h-[34px] bg-[#EC3B36] [mask-image:url('/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png')] [mask-size:contain] [mask-repeat:no-repeat] [mask-position:center] [-webkit-mask-image:url('/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png')] [-webkit-mask-size:contain] [-webkit-mask-repeat:no-repeat] [-webkit-mask-position:center]"
              />
            </div>
          </div>

          {/* Bottom trading dock skeleton */}
          <div className="shrink-0 px-[10px] pt-[12px] pb-[calc(14px+env(safe-area-inset-bottom,0px))] bg-[#1C1F2D] flex flex-col gap-[10px]">
            <div className="h-[28px] w-[140px] rounded-[4px] bg-[#282C3C]" />
            <div className="grid grid-cols-2 gap-[10px]">
              <div className="h-[42px] rounded-[6px] bg-[#282C3C]" />
              <div className="h-[42px] rounded-[6px] bg-[#282C3C]" />
            </div>
            <div className="grid grid-cols-2 gap-[10px]">
              <div className="h-[44px] rounded-[6px] bg-[#282C3C]" />
              <div className="h-[44px] rounded-[6px] bg-[#282C3C]" />
            </div>
            <div className="flex items-center justify-around pt-[6px]">
              <div className="w-[18px] h-[18px] rounded-full bg-[#2B3040]" />
              <div className="w-[18px] h-[18px] rounded-full bg-[#2B3040]" />
              <div className="w-[18px] h-[18px] rounded-full bg-[#2B3040]" />
              <div className="w-[18px] h-[18px] rounded-full bg-[#2B3040]" />
              <div className="w-[18px] h-[18px] rounded-full bg-[#2B3040]" />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
