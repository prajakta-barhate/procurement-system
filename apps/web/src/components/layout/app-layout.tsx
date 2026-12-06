import { PackageCheck } from 'lucide-react';
import { NavLink, Outlet, useNavigation } from 'react-router';
import { cn } from '@/lib/utils';
import { UserSwitcher } from './user-switcher';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/vendors', label: 'Vendors', end: false },
  { to: '/items', label: 'Items', end: false },
  { to: '/requisitions', label: 'Requisitions', end: false },
] as const;

/** A thin bar while the next page's code loads (pages are loaded on first visit). */
function NavigationProgress() {
  const isLoading = useNavigation().state === 'loading';
  if (!isLoading) return null;
  return (
    <div role="progressbar" aria-label="Loading page" className="fixed inset-x-0 top-0 h-0.5">
      <div className="h-full w-1/3 animate-pulse bg-brand" />
    </div>
  );
}

export function AppLayout() {
  return (
    <div className="min-h-svh">
      <NavigationProgress />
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
