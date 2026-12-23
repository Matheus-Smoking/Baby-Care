import { ChevronRight, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';

interface NavListProps {
  label: string;
  links: readonly { to: string; label: string; Icon: LucideIcon }[];
}

export function NavList({ label, links }: NavListProps) {
  return (
    <nav aria-label={label} className="flex flex-col gap-2">
      {links.map(({ to, label: text, Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex min-h-14 items-center gap-3 rounded-card bg-raised px-5 font-semibold shadow-card"
        >
          <Icon aria-hidden size={22} className="text-accent" />
          <span className="flex-1">{text}</span>
          <ChevronRight aria-hidden size={20} className="text-muted" />
        </Link>
      ))}
    </nav>
  );
}
