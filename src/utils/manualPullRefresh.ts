import { useEffect, useRef } from 'react';

export interface ManualPullRefreshEntry {
  id: string;
  label: string;
  onRefresh: () => Promise<void> | void;
}

const handlerStack: ManualPullRefreshEntry[] = [];

export function registerManualPullRefresh(entry: ManualPullRefreshEntry): () => void {
  // Remove any stale entry with the same id so re-registrations move to top
  const existingIdx = handlerStack.findIndex((item) => item.id === entry.id);
  if (existingIdx !== -1) {
    handlerStack.splice(existingIdx, 1);
  }
  handlerStack.push(entry);

  return () => {
    const idx = handlerStack.indexOf(entry);
    if (idx !== -1) {
      handlerStack.splice(idx, 1);
    }
  };
}

export function getActiveManualPullRefresh(): ManualPullRefreshEntry | null {
  if (handlerStack.length === 0) return null;
  return handlerStack[handlerStack.length - 1];
}

/**
 * Registers an in-place manual pull-to-refresh handler while `active` is true.
 * Uses a LIFO stack so the topmost open admin overlay handles pull-to-refresh
 * without triggering a full browser reload or reading other admin collections.
 */
export function useManualPullRefresh(
  active: boolean,
  id: string,
  label: string,
  onRefresh: (() => Promise<void> | void) | undefined
): void {
  const fnRef = useRef(onRefresh);
  fnRef.current = onRefresh;

  useEffect(() => {
    if (!active || !fnRef.current) return;
    const entry: ManualPullRefreshEntry = {
      id,
      label,
      onRefresh: () => fnRef.current?.(),
    };
    return registerManualPullRefresh(entry);
  }, [active, id, label]);
}
