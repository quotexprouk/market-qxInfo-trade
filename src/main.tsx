import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { FirestoreMaintenanceGate } from './components/FirestoreMaintenanceGate';
import { PullToReload } from './components/PullToReload';
import './index.css';
import { installFirestoreQuotaMonitors } from './utils/firestoreQuotaMonitor';
import {installZeroInertiaTouchScroll} from './utils/zeroInertiaTouchScroll';

installZeroInertiaTouchScroll();
installFirestoreQuotaMonitors();

createRoot(document.getElementById('root')!).render(
  <FirestoreMaintenanceGate>
    <App />
    <PullToReload />
  </FirestoreMaintenanceGate>
);
