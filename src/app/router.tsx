import { createHashRouter } from 'react-router';
import { Skeleton } from '@/ui/states';
import { NotFound, RouteError } from './error-pages';
import { FoundationPage } from './foundation-page';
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
          { index: true, element: <FoundationPage /> },
          {
            path: 'componentes',
            lazy: async () => ({ Component: (await import('./components-page')).ComponentsPage }),
          },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);
