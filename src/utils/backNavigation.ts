import { useEffect, useRef } from 'react';

interface BackHandlerEntry {
  id: number;
  seq: number;
  priority: number;
  onBack: () => void;
}

const BACK_GUARD_STATE_KEY = '__qxBackGuard';
const BACK_ROOT_STATE_KEY = '__qxBackRoot';

let nextId = 1;
let nextSeq = 1;
let installed = false;
let lastPathname = '';
const stack: BackHandlerEntry[] = [];

function safePushState(state: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  try {
    window.history.pushState(state, '', window.location.href);
  } catch {
    // Ignore restricted history APIs (e.g., sandboxed iframes)
  }
}

function getSortedTopIndex(): number {
  if (stack.length === 0) return -1;
  let bestIdx = 0;
  for (let i = 1; i < stack.length; i++) {
    const cur = stack[i];
    const best = stack[bestIdx];
    if (cur.priority > best.priority || (cur.priority === best.priority && cur.seq > best.seq)) {
      bestIdx = i;
    }
  }
  return bestIdx;
}

function handlePopState(): void {
  if (typeof window === 'undefined') return;

  // If the actual URL pathname changed (e.g., user switched between / and /qxinfo_admin),
  // let the route-sync listener handle it normally instead of consuming it as a modal back.
  const currentPathname = window.location.pathname;
  if (lastPathname && currentPathname !== lastPathname) {
    lastPathname = currentPathname;
    return;
  }
  lastPathname = currentPathname;

  if (stack.length > 0) {
    const topIdx = getSortedTopIndex();
    const [top] = stack.splice(topIdx, 1);
    // Keep a sentinel guard entry behind so subsequent Back presses stay inside the app
    safePushState({ [BACK_GUARD_STATE_KEY]: true });
    try {
      top.onBack();
    } catch (err) {
      console.error('Back navigation handler error:', err);
    }
    return;
  }

  // Stack is empty (user is on the root screen of Website or Admin Panel).
  // Re-push the root sentinel so pressing Back does not accidentally exit the app/website.
  safePushState({ [BACK_GUARD_STATE_KEY]: true, [BACK_ROOT_STATE_KEY]: true });
}

export function installBackNavigationGuard(): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;
  lastPathname = window.location.pathname;

  // Ensure a root sentinel history entry exists right on startup
  const currentState = window.history.state as Record<string, unknown> | null;
  if (!currentState || !currentState[BACK_GUARD_STATE_KEY]) {
    safePushState({ [BACK_GUARD_STATE_KEY]: true, [BACK_ROOT_STATE_KEY]: true });
  }

  window.addEventListener('popstate', handlePopState);
}

/**
 * Registers a single-step Back button handler while `active` is true.
 * Higher `priority` closes before lower `priority`; ties close in LIFO order.
 *
 * Suggested priorities:
 *  - 0:  Base sidebar section navigation (Trade <-> More/Account/Support/etc.)
 *  - 10: Slide-panel sub-views & Admin Panel sub-pages
 *  - 20: Drawers & side panels (Settings, Menu, Help, Chart Tools, Mobile Orders)
 *  - 30: Fullscreen overlays (Leaderboard Service, Set Balance, Deposit/Withdrawal Service, Chat)
 *  - 40: Inner popups/modals (Trader Inspector, Control Modal, Users Sub-tab, Auth Gate)
 *  - 50: Inline popovers (Country Search Dropdown, Confirm Reset prompt)
 */
export function useBackHandler(
  active: boolean,
  onBack: () => void,
  priority: number = 20
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    installBackNavigationGuard();
    if (!active) return;

    const id = nextId++;
    const entry: BackHandlerEntry = {
      id,
      seq: nextSeq++,
      priority,
      onBack: () => onBackRef.current(),
    };
    stack.push(entry);

    // Push a history entry so the browser/device Back button triggers popstate instead of exiting
    safePushState({ [BACK_GUARD_STATE_KEY]: true, id });

    return () => {
      const idx = stack.findIndex((item) => item.id === id);
      if (idx !== -1) {
        stack.splice(idx, 1);
      }
    };
  }, [active, priority]);
}

/**
 * Programmatically navigates back one step using the exact same single-step stack
 * as the hardware/browser Back button (with a direct fallback if stack is empty).
 */
export function triggerSingleStepBack(fallback?: () => void): void {
  if (stack.length > 0) {
    const topIdx = getSortedTopIndex();
    const [top] = stack.splice(topIdx, 1);
    top.onBack();
    return;
  }
  fallback?.();
}
