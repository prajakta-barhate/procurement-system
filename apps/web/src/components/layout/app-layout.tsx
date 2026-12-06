import { PackageCheck } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { cn } from '@/lib/utils';
import { UserSwitcher } from './user-switcher';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/vendors', label: 'Vendors', end: false },
  { to: '/items', label: 'Items', end: false },
] as const;

export function AppLayout() {
  return (
    <div className="min-h-svh">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-2 font-semibold">
              <PackageCheck aria-hidden className="size-5 text-brand" />
              Procurement
            </span>
            <nav aria-label="Main" className="flex gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'rounded-md px-3 py-1.5 text-sm',
                      isActive ? 'bg-slate-100 font-medium' : 'text-slate-600 hover:bg-slate-50',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <UserSwitcher />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
