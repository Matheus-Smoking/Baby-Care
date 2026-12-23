import { Baby, CalendarDays, House, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { cx } from '@/ui/tone';
import { PwaProvider } from './pwa';

/** Moldura de todas as telas, com ou sem login. */
export function Layout() {
  return (
    <PwaProvider>
      <main className="mx-auto min-h-dvh max-w-3xl px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[calc(7rem+env(safe-area-inset-bottom))] md:px-8 md:pb-12 print:max-w-none print:p-0">
        <Outlet />
      </main>
      <ScrollRestoration />
    </PwaProvider>
  );
}

const links = [
  { to: '/', label: 'Início', Icon: House, end: true },
  { to: '/historico', label: 'Histórico', Icon: CalendarDays, end: false },
  { to: '/bebe', label: 'Bebê', Icon: Baby, end: false },
  { to: '/ajustes', label: 'Ajustes', Icon: Settings, end: false },
];

/** Área com login: barra inferior no celular, ao alcance do polegar; lateral em telas largas. */
export function Shell({ children, notice }: { children: ReactNode; notice: ReactNode }) {
  return (
    <div className="md:pl-28 xl:pl-0 print:pl-0">
      {notice && <div className="mb-4 rounded-2xl bg-sunken px-4 py-3 print:hidden">{notice}</div>}
      {children}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 flex print:hidden border-t border-line bg-raised pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-28 md:flex-col md:justify-center md:gap-2 md:border-t-0 md:border-r md:p-2"
      >
        {links.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm md:flex-none md:rounded-2xl',
                isActive ? 'font-semibold text-accent md:bg-sunken' : 'text-muted',
              )
            }
          >
            <Icon aria-hidden size={22} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
