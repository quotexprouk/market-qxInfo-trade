import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes idle -> auto sleep

export interface ChatSleepModeState {
  /** True only when the chat is open, tab is visible, and not idle-sleeping */
  isLiveConnected: boolean;
  /** True when the chat is open but paused due to inactivity or hidden tab */
  isSleeping: boolean;
  /** Reason for sleep state */
  sleepReason: 'idle' | 'hidden' | 'closed';
  /** Immediately wake the live sync listener and reset the idle timer */
  wake: () => void;
  /** Reset the idle countdown while staying awake (call on user activity or incoming message) */
  keepAlive: () => void;
}

/**
 * Manages on-demand Firestore listener lifecycle for live chat systems.
 * Keeps chat strictly offline (0 Firestore reads/updates) when:
 *  - chat modal/panel is closed,
 *  - browser tab is hidden / backgrounded, or
 *  - no user/message activity occurs for `idleTimeoutMs` (default 5 min).
 * Wakes instantaneously whenever opened, interacted with, or a message is sent.
 */
export function useChatSleepMode(
  isOpen: boolean,
  idleTimeoutMs: number = DEFAULT_IDLE_TIMEOUT_MS
): ChatSleepModeState {
  const [tabVisible, setTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const [idleSleeping, setIdleSleeping] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearIdleTimer = useCallback(() => {
    if (timerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleIdleTimer = useCallback(() => {
    clearIdleTimer();
    if (!isOpen || !tabVisible || typeof window === 'undefined') return;
    timerRef.current = window.setTimeout(() => {
      setIdleSleeping(true);
      timerRef.current = null;
    }, idleTimeoutMs);
  }, [clearIdleTimer, idleTimeoutMs, isOpen, tabVisible]);

  // Wake automatically when chat opens, sleep immediately when closed
  useEffect(() => {
    if (!isOpen) {
      clearIdleTimer();
      setIdleSleeping(false);
      return;
    }
    setIdleSleeping(false);
    scheduleIdleTimer();
    return () => clearIdleTimer();
  }, [isOpen, clearIdleTimer, scheduleIdleTimer]);

  // Pause/sleep immediately when tab is hidden; wake when user returns to visible tab
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => {
      const visible = document.visibilityState === 'visible';
      setTabVisible(visible);
      if (!visible) {
        clearIdleTimer();
      } else if (isOpen) {
        setIdleSleeping(false);
        scheduleIdleTimer();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [clearIdleTimer, isOpen, scheduleIdleTimer]);

  const wake = useCallback(() => {
    if (!isOpen) return;
    setIdleSleeping(false);
    scheduleIdleTimer();
  }, [isOpen, scheduleIdleTimer]);

  const keepAlive = useCallback(() => {
    if (!isOpen || !tabVisible) return;
    if (idleSleeping) {
      setIdleSleeping(false);
    }
    scheduleIdleTimer();
  }, [idleSleeping, isOpen, scheduleIdleTimer, tabVisible]);

  const isLiveConnected = Boolean(isOpen && tabVisible && !idleSleeping);
  const sleepReason: 'idle' | 'hidden' | 'closed' = !isOpen
    ? 'closed'
    : !tabVisible
    ? 'hidden'
    : idleSleeping
    ? 'idle'
    : 'closed';
  const isSleeping = Boolean(isOpen && (!tabVisible || idleSleeping));

  return {
    isLiveConnected,
    isSleeping,
    sleepReason,
    wake,
    keepAlive,
  };
}
