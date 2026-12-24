import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void (async () => {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      const hadRegistrations = registrations.length > 0;
      await Promise.all(registrations.map((registration) => registration.unregister()));

      let clearedCaches = false;
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        if (keys.length > 0) {
          await Promise.all(keys.map((key) => caches.delete(key)));
          clearedCaches = true;
        }
      }

      if (
        (hadRegistrations || clearedCaches) &&
        !sessionStorage.getItem('sweetener_sw_reset_done')
      ) {
        sessionStorage.setItem('sweetener_sw_reset_done', '1');
        window.location.reload();
      }
    } catch {
      // Ignore cleanup errors
    }
  })();
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
