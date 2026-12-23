import '@fontsource-variable/figtree/wght.css';
import './ui/tokens.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { watchInstall } from './app/install';
import { router } from './app/router';
import { syncBrowserColor } from './app/theme';
import { ToastProvider } from './ui/toast';

syncBrowserColor();
watchInstall();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncBrowserColor);

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root ausente');

createRoot(root).render(
  <StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </StrictMode>,
);
