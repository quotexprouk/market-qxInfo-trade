import React, { useEffect, useRef, useState } from 'react';

interface SmoothCollapseProps {
  isOpen: boolean;
  durationMs?: number;
  children: React.ReactNode;
}

/**
 * Controlled vertical expand/collapse wrapper with zero bounce, spring, overshoot,
 * or scale transforms. Animates strictly along height + subtle opacity using a
 * monotonic ease-in-out curve (cubic-bezier(0.4, 0, 0.2, 1)).
 * Keeps children mounted during the closing transition so charts and details
 * slide smoothly upward instead of popping out.
 */
export const SmoothCollapse: React.FC<SmoothCollapseProps> = ({
  isOpen,
  durationMs = 280,
  children,
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const [mounted, setMounted] = useState<boolean>(isOpen);
  const wasOpenRef = useRef<boolean>(isOpen);

  useEffect(() => {
    const clearPending = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    if (isOpen === wasOpenRef.current) {
      return clearPending;
    }
    wasOpenRef.current = isOpen;
    clearPending();

    if (isOpen) {
      setMounted(true);
      rafRef.current = window.requestAnimationFrame(() => {
        const outer = outerRef.current;
        const inner = innerRef.current;
        if (!outer || !inner) return;
        const targetH = inner.scrollHeight;
        outer.style.transition = 'none';
        outer.style.height = '0px';
        outer.style.opacity = '0';
        // Flush starting frame so transition begins cleanly from 0
        void outer.offsetHeight;
        outer.style.transition = `height ${durationMs}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${Math.round(durationMs * 0.78)}ms cubic-bezier(0.4, 0, 0.2, 1)`;
        outer.style.height = `${targetH}px`;
        outer.style.opacity = '1';
        timerRef.current = window.setTimeout(() => {
          if (outerRef.current) {
            outerRef.current.style.height = 'auto';
            outerRef.current.style.transition = 'none';
          }
          timerRef.current = null;
        }, durationMs + 16);
      });
    } else {
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (!outer || !inner) {
        setMounted(false);
        return clearPending;
      }
      const startH = inner.scrollHeight || outer.scrollHeight;
      outer.style.transition = 'none';
      outer.style.height = `${startH}px`;
      outer.style.opacity = '1';
      void outer.offsetHeight;
      outer.style.transition = `height ${durationMs}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${Math.round(durationMs * 0.72)}ms cubic-bezier(0.4, 0, 0.2, 1)`;
      outer.style.height = '0px';
      outer.style.opacity = '0';
      timerRef.current = window.setTimeout(() => {
        setMounted(false);
        timerRef.current = null;
      }, durationMs + 16);
    }

    return clearPending;
  }, [isOpen, durationMs]);

  if (!mounted && !isOpen) {
    return null;
  }

  return (
    <div
      ref={outerRef}
      style={{
        height: isOpen ? 'auto' : '0px',
        opacity: isOpen ? 1 : 0,
        overflow: 'hidden',
      }}
    >
      <div ref={innerRef}>{children}</div>
    </div>
  );
};
