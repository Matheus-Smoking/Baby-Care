import { Blocks, House } from 'lucide-react';
import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { cx } from '@/ui/tone';
import { PwaProvider } from './pwa';

const links = [
  { to: '/', label: 'Início', Icon: House },
  { to: '/componentes', label: 'Componentes', Icon: Blocks },
];

/** Barra inferior no celular, ao alcance do polegar; lateral em telas largas. */
export function Layout() {
  return (
    <div className="min-h-dvh md:pl-56">
      <PwaProvider>
        <main className="mx-auto max-w-3xl px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[calc(7rem+env(safe-area-inset-bottom))] md:px-8 md:pb-12">
          <Outlet />
        </main>
      </PwaProvider>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-raised pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-56 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-4"
      >
        {links.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cx(
                'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm md:min-h-12 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-2xl md:px-4 md:text-base',
                isActive ? 'font-semibold text-accent md:bg-sunken' : 'text-muted',
              )
            }
          >
            <Icon aria-hidden size={22} />
            {label}
          </NavLink>
        ))}
      </nav>
      <ScrollRestoration />
    </div>
  );
}
