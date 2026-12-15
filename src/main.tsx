import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AppProviders } from './app/providers';
import { router } from './app/router';
import { reportCrash } from './lib/crash';
import './styles/globals.css';

// Errors outside React rendering (event handlers, timers, failed promises) are reported too.
window.addEventListener('error', (e) => reportCrash(e.error ?? e.message, { context: { kind: 'window.error', source: e.filename, line: e.lineno } }));
window.addEventListener('unhandledrejection', (e) => reportCrash(e.reason, { context: { kind: 'unhandledrejection' } }));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
