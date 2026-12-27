import React, { useEffect, useState } from 'react';
import {
  FirestoreQuotaLockState,
  getFirestoreQuotaLockState,
  installFirestoreQuotaMonitors,
  subscribeFirestoreQuotaLock,
} from '../utils/firestoreQuotaMonitor';
import { UnderMaintenanceScreen } from './UnderMaintenanceScreen';

interface FirestoreMaintenanceGateProps {
  children: React.ReactNode;
}

/**
 * Root-level gate that completely unmounts the application and displays
 * the full-screen animated Under Maintenance screen whenever Firebase
 * Firestore daily free-tier quota is exhausted.
 * Automatically restores the live app as soon as quota resets.
 */
export const FirestoreMaintenanceGate: React.FC<FirestoreMaintenanceGateProps> = ({
  children,
}) => {
  const [lockState, setLockState] = useState<FirestoreQuotaLockState>(() =>
    getFirestoreQuotaLockState()
  );

  useEffect(() => {
    installFirestoreQuotaMonitors();
    return subscribeFirestoreQuotaLock((nextState) => {
      setLockState(nextState);
    });
  }, []);

  if (lockState.active) {
    return <UnderMaintenanceScreen />;
  }

  return <>{children}</>;
};
