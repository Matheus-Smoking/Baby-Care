import { createHashRouter } from 'react-router';
import { PrivacyScreen } from '@/features/settings/privacy-screen';
import { Skeleton } from '@/ui/states';
import { AuthGate } from './auth-gate';
import { RouteError } from './error-pages';
import { Layout } from './layout';

// Rotas com hash: recarregar funciona no GitHub Pages sem configuração de servidor (ADR-03).
export const router = createHashRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    HydrateFallback: Skeleton,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { path: 'privacidade', element: <PrivacyScreen /> },
          // Vitrine do design system: fora do menu, acessível pelo endereço.
          {
            path: 'componentes',
            lazy: async () => ({ Component: (await import('./components-page')).ComponentsPage }),
          },
          { path: '*', element: <AuthGate /> },
        ],
      },
    ],
  },
]);
