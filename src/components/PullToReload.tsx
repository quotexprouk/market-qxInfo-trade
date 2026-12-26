import React, { useEffect, useRef } from 'react';

const ENGAGE_PX = 14;
const TRIGGER_PX = 86;

function isEligibleTopBarStart(target: EventTarget | null, clientY: number): boolean {
  const el = target instanceof Element ? target : null;
  if (el) {
    if (el.closest('[aria-label="Advance chart preview"]')) return false;
    if (el.closest('input, textarea, select, [contenteditable="true"]')) return false;

    const header = el.closest('header');
    if (header) {
      const rect = header.getBoundingClientRect();
      if (rect.top <= 30 && clientY <= rect.bottom + 10) {
        return true;
      }
    }
  }

  const topZonePx = window.innerWidth < 768 ? 64 : 74;
  return clientY >= 0 && clientY <= topZonePx;
}

export const PullToReload: React.FC = () => {
  const pullDistRef = useRef(0);
  const stateRef = useRef<{
    active: boolean;
    engaged: boolean;
    reloading: boolean;
    startX: number;
    startY: number;
    kind: 'touch' | 'mouse' | null;
  }>({
    active: false,
    engaged: false,
    reloading: false,
    startX: 0,
    startY: 0,
    kind: null,
  });

  useEffect(() => {
    const reset = () => {
      stateRef.current.active = false;
      stateRef.current.engaged = false;
      stateRef.current.kind = null;
      pullDistRef.current = 0;
    };

    const handleMove = (clientX: number, clientY: number, preventDefault?: () => void) => {
      const st = stateRef.current;
      if (!st.active || st.reloading) return;

      const dx = clientX - st.startX;
      const dy = clientY - st.startY;

      if (!st.engaged) {
        if (dy < -8 || Math.abs(dx) > Math.max(18, Math.abs(dy) * 0.9)) {
          reset();
          return;
        }
        if (dy >= ENGAGE_PX && dy > Math.abs(dx) * 1.35) {
          st.engaged = true;
        } else {
          return;
        }
      }

      if (dy <= 0) {
        pullDistRef.current = 0;
        return;
      }

      if (preventDefault) preventDefault();
      pullDistRef.current = Math.round(dy * 0.88);
    };

    const handleEnd = () => {
      const st = stateRef.current;
      if (!st.active || st.reloading) return;
      if (st.engaged && pullDistRef.current >= TRIGGER_PX) {
        st.reloading = true;
        st.active = false;
        st.engaged = false;
        window.location.reload();
        return;
      }
      reset();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (stateRef.current.reloading || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (!isEligibleTopBarStart(e.target, t.clientY)) return;
      stateRef.current.active = true;
      stateRef.current.engaged = false;
      stateRef.current.kind = 'touch';
      stateRef.current.startX = t.clientX;
      stateRef.current.startY = t.clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (stateRef.current.kind !== 'touch' || e.touches.length !== 1) return;
      const t = e.touches[0];
      handleMove(t.clientX, t.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };

    const onTouchEnd = () => {
      if (stateRef.current.kind !== 'touch') return;
      handleEnd();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (stateRef.current.reloading || e.button !== 0) return;
      if (!isEligibleTopBarStart(e.target, e.clientY)) return;
      stateRef.current.active = true;
      stateRef.current.engaged = false;
      stateRef.current.kind = 'mouse';
      stateRef.current.startX = e.clientX;
      stateRef.current.startY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (stateRef.current.kind !== 'mouse') return;
      handleMove(e.clientX, e.clientY, () => e.preventDefault());
    };

    const onMouseUp = () => {
      if (stateRef.current.kind !== 'mouse') return;
      handleEnd();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('mousedown', onMouseDown, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: false });
    window.addEventListener('mouseup', onMouseUp, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  return null;
};
