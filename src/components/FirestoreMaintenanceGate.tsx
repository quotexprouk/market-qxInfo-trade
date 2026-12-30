import React, { useCallback, useEffect, useState } from 'react';
import { CloudBrokerMaintenanceConfig } from '../firebase';
import { isStandaloneAdminUrl } from '../utils/adminRoute';
import { isStandaloneOtcDataUrl } from '../utils/otcDataRoute';
import {
  getBrokerMaintenanceConfig,
  isBrokerMaintenanceEffectivelyActive,
  refreshBrokerMaintenanceConfig,
  subscribeBrokerMaintenanceState,
} from '../utils/brokerMaintenanceStore';
import {
  FirestoreQuotaLockState,
  getFirestoreQuotaLockState,
  installFirestoreQuotaMonitors,
  probeFirestoreQuotaHealth,
  subscribeFirestoreQuotaLock,
} from '../utils/firestoreQuotaMonitor';
import { UnderMaintenanceScreen } from './UnderMaintenanceScreen';

interface FirestoreMaintenanceGateProps {
  children: React.ReactNode;
}

/**
 * Root-level gate protecting the main trading website while keeping the
 * Admin Dashboard (/qxinfo_admin, /admin_panel) permanently accessible:
 *  - On Admin Dashboard routes: ALWAYS renders children — even during
 *    Firestore quota exhaustion or when manual Broker Maintenance is ON.
 *  - On the main trading website: shows the full-screen animated
 *    Under Maintenance screen automatically if Firestore daily quota is
 *    exhausted OR whenever Admin turns Broker Maintenance ON live.
 */
export const FirestoreMaintenanceGate: React.FC<FirestoreMaintenanceGateProps> = ({
  children,
}) => {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isStandaloneAdminUrl());
  const [isOtcDataRoute, setIsOtcDataRoute] = useState<boolean>(() => isStandaloneOtcDataUrl());
  const isBypassedRoute = isAdminRoute || isOtcDataRoute;
  const [lockState, setLockState] = useState<FirestoreQuotaLockState>(() =>
    getFirestoreQuotaLockState()
  );
  const [brokerConfig, setBrokerConfig] = useState<CloudBrokerMaintenanceConfig>(() =>
    getBrokerMaintenanceConfig()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const syncRoute = () => {
      setIsAdminRoute(isStandaloneAdminUrl());
      setIsOtcDataRoute(isStandaloneOtcDataUrl());
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    installFirestoreQuotaMonitors();
    const unsubQuota = subscribeFirestoreQuotaLock((nextState) => {
      setLockState(nextState);
    });
    return () => {
      unsubQuota();
    };
  }, []);

  useEffect(() => {
    // Do NOT auto-read or listen to Broker Maintenance config on standalone Admin / OTC Data routes.
    if (isBypassedRoute) return;
    const unsubBroker = subscribeBrokerMaintenanceState((nextCfg) => {
      setBrokerConfig(nextCfg);
    });
    return () => {
      unsubBroker();
    };
  }, [isBypassedRoute]);

  const hasLiveCountdown =
    !isBypassedRoute &&
    !lockState.active &&
    brokerConfig.maintenanceEnabled &&
    brokerConfig.estimatedReturnAtMs > 0;

  useEffect(() => {
    if (!hasLiveCountdown) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasLiveCountdown, brokerConfig.estimatedReturnAtMs]);

  const handleRetryStatus = useCallback(async () => {
    setRetrying(true);
    try {
      await Promise.allSettled([
        probeFirestoreQuotaHealth(),
        refreshBrokerMaintenanceConfig(),
      ]);
    } finally {
      setRetrying(false);
    }
  }, []);

  // Standalone Admin & OTC Data Dashboards stay open at all times
  if (isBypassedRoute) {
    return <>{children}</>;
  }

  // 1) Automatic Firestore quota exhaustion lock (trading website only)
  if (lockState.active) {
    return <UnderMaintenanceScreen />;
  }

  // 2) Live Admin-controlled Broker Maintenance lock (trading website only)
  if (isBrokerMaintenanceEffectivelyActive(brokerConfig, nowMs)) {
    const remainingMs =
      brokerConfig.estimatedReturnAtMs > 0
        ? Math.max(0, brokerConfig.estimatedReturnAtMs - nowMs)
        : 0;
    return (
      <UnderMaintenanceScreen
        headline={brokerConfig.headline}
        message={brokerConfig.message}
        subBadge={brokerConfig.subBadge || brokerConfig.maintenanceReason}
        estimatedReturnAtMs={brokerConfig.estimatedReturnAtMs}
        remainingMs={remainingMs}
        showSupportLink={brokerConfig.showSupportLink}
        supportUrl={brokerConfig.supportUrl}
        supportLabel={brokerConfig.supportLabel}
        allowRetryButton={brokerConfig.allowRetryButton}
        onRetry={() => void handleRetryStatus()}
        retrying={retrying}
      />
    );
  }

  return <>{children}</>;
};
