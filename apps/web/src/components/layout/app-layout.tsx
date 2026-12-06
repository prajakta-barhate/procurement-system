import { APPROVER_ROLES, type Role, hasRole } from '@procurement/shared';
import { PackageCheck } from 'lucide-react';
import { NavLink, Outlet, useNavigation } from 'react-router';
import { useCurrentUser } from '@/lib/current-user-context';
import { cn } from '@/lib/utils';
import { UserSwitcher } from './user-switcher';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  /** Shown only to these roles; everyone when absent. */
  roles?: readonly Role[];
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Home', end: true },
  { to: '/vendors', label: 'Vendors' },
  { to: '/items', label: 'Items' },
  { to: '/requisitions', label: 'Requisitions' },
  { to: '/approvals', label: 'Approvals', roles: APPROVER_ROLES },
];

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
  const { role } = useCurrentUser().currentUser;
  const navItems = NAV_ITEMS.filter((item) => !item.roles || hasRole(role, item.roles));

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
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end ?? false}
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
