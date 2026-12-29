import {
  CloudBrokerMaintenanceConfig,
  DEFAULT_BROKER_MAINTENANCE_CONFIG,
  fetchBrokerMaintenanceConfigOnce,
  saveBrokerMaintenanceConfig,
  subscribeBrokerMaintenanceConfig,
} from '../firebase';

const STORAGE_KEY = 'qx_broker_maintenance_v1';

type Listener = (config: CloudBrokerMaintenanceConfig) => void;

function readCachedConfig(): CloudBrokerMaintenanceConfig {
  if (typeof window === 'undefined') return DEFAULT_BROKER_MAINTENANCE_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BROKER_MAINTENANCE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<CloudBrokerMaintenanceConfig>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_BROKER_MAINTENANCE_CONFIG;
    return {
      ...DEFAULT_BROKER_MAINTENANCE_CONFIG,
      ...parsed,
      configId: 'global',
      maintenanceEnabled: Boolean(parsed.maintenanceEnabled),
      estimatedReturnAtMs: Number.isFinite(Number(parsed.estimatedReturnAtMs))
        ? Math.max(0, Math.floor(Number(parsed.estimatedReturnAtMs)))
        : 0,
      autoDisableOnReturn: parsed.autoDisableOnReturn !== false,
      showSupportLink: Boolean(parsed.showSupportLink),
      allowRetryButton: Boolean(parsed.allowRetryButton),
      tradingPaused: Boolean(parsed.tradingPaused),
      readOnlyMode: Boolean(parsed.readOnlyMode),
      blockNewRegistrations: Boolean(parsed.blockNewRegistrations),
      bannerNoticeEnabled: Boolean(parsed.bannerNoticeEnabled),
      updatedAtMs: Number.isFinite(Number(parsed.updatedAtMs))
        ? Math.max(0, Number(parsed.updatedAtMs))
        : 0,
    };
  } catch {
    return DEFAULT_BROKER_MAINTENANCE_CONFIG;
  }
}

function writeCachedConfig(config: CloudBrokerMaintenanceConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage access errors
  }
}

let currentConfig: CloudBrokerMaintenanceConfig = readCachedConfig();
let unsubscribeFirestore: (() => void) | null = null;
let listenerErrorReported = false;
const listeners = new Set<Listener>();

function notifyAll(): void {
  listeners.forEach((cb) => {
    try {
      cb(currentConfig);
    } catch {
      // Never break sibling subscribers
    }
  });
}

function setConfigInternal(next: CloudBrokerMaintenanceConfig): void {
  currentConfig = next;
  writeCachedConfig(next);
  notifyAll();
}

export function getBrokerMaintenanceConfig(): CloudBrokerMaintenanceConfig {
  return currentConfig;
}

export function isBrokerMaintenanceEffectivelyActive(
  config: CloudBrokerMaintenanceConfig,
  nowMs: number = Date.now()
): boolean {
  if (!config.maintenanceEnabled) return false;
  if (
    config.autoDisableOnReturn &&
    config.estimatedReturnAtMs > 0 &&
    nowMs >= config.estimatedReturnAtMs
  ) {
    return false;
  }
  return true;
}

export function isBrokerMaintenanceLiveSynced(): boolean {
  return unsubscribeFirestore !== null;
}

export function ensureBrokerMaintenanceListener(): void {
  if (typeof window === 'undefined' || unsubscribeFirestore) return;
  try {
    unsubscribeFirestore = subscribeBrokerMaintenanceConfig(
      (next) => {
        listenerErrorReported = false;
        setConfigInternal(next);
      },
      () => {
        if (!listenerErrorReported) {
          listenerErrorReported = true;
        }
      }
    );
  } catch {
    unsubscribeFirestore = null;
  }
}

export function detachBrokerMaintenanceListenerIfIdle(): void {
  if (listeners.size > 0) return;
  if (unsubscribeFirestore) {
    try {
      unsubscribeFirestore();
    } catch {
      // Ignore cleanup errors
    }
    unsubscribeFirestore = null;
  }
}

export function subscribeBrokerMaintenanceState(listener: Listener): () => void {
  listeners.add(listener);
  ensureBrokerMaintenanceListener();
  listener(currentConfig);
  return () => {
    listeners.delete(listener);
    detachBrokerMaintenanceListenerIfIdle();
  };
}

export async function refreshBrokerMaintenanceConfig(): Promise<CloudBrokerMaintenanceConfig> {
  const fresh = await fetchBrokerMaintenanceConfigOnce();
  setConfigInternal(fresh);
  return fresh;
}

export async function publishBrokerMaintenanceConfig(
  draft: Omit<CloudBrokerMaintenanceConfig, 'configId' | 'updatedByEmail' | 'updatedAtMs'>
): Promise<CloudBrokerMaintenanceConfig> {
  const saved = await saveBrokerMaintenanceConfig(draft);
  setConfigInternal(saved);
  return saved;
}
