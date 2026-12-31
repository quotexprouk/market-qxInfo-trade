import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { FirestoreMaintenanceGate } from './components/FirestoreMaintenanceGate';
import { PullToReload } from './components/PullToReload';
import './index.css';
import { installFirestoreQuotaMonitors } from './utils/firestoreQuotaMonitor';
import { initResponsiveCanvas } from './utils/responsiveCanvas';
import {installZeroInertiaTouchScroll} from './utils/zeroInertiaTouchScroll';

initResponsiveCanvas();
installZeroInertiaTouchScroll();
installFirestoreQuotaMonitors();

// Lock mobile viewport against accidental pinch-zoom / gesture-zoom (iOS Safari & mobile WebViews)
// while leaving chart <canvas> interactions untouched.
if (typeof document !== 'undefined') {
  const blockZoomGesture = (e: Event) => {
    const target = e.target as Element | null;
    if (target && target.closest('canvas')) return;
    e.preventDefault();
  };
  document.addEventListener('gesturestart', blockZoomGesture, { passive: false });
  document.addEventListener('gesturechange', blockZoomGesture, { passive: false });
  document.addEventListener('gestureend', blockZoomGesture, { passive: false });
  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (e.touches.length <= 1) return;
      const target = e.target as Element | null;
      if (target && target.closest('canvas')) return;
      e.preventDefault();
    },
    { passive: false }
  );
  // Prevent accidental double-tap zoom on UI buttons/text outside canvas
  let lastTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      const target = e.target as Element | null;
      if (target && target.closest('canvas, input, textarea, select')) return;
      const now = Date.now();
      if (now - lastTouchEnd > 0 && now - lastTouchEnd <= 280) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false }
  );
}

createRoot(document.getElementById('root')!).render(
  <FirestoreMaintenanceGate>
    <App />
    <PullToReload />
  </FirestoreMaintenanceGate>
);
