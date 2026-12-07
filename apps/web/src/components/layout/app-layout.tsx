import { APPROVER_ROLES, type Role, hasRole } from '@procurement/shared';
import { PackageCheck } from 'lucide-react';
import { Link, Outlet, useLocation, useNavigation } from 'react-router';
import { useCurrentUser } from '@/lib/current-user-context';
import { rootOrigin } from '@/lib/navigation-origin';
import { cn } from '@/lib/utils';
import { PendingActions } from './pending-actions';
import { DemoUsersInfo, SignOutButton, UserMenu } from './user-controls';
import { UserSwitcher } from './user-switcher';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  /** Shown only to these roles; everyone when absent. */
  roles?: readonly Role[];
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/vendors', label: 'Vendors' },
  { to: '/items', label: 'Items' },
  { to: '/requisitions', label: 'Requisitions' },
  { to: '/approvals', label: 'Approvals', roles: APPROVER_ROLES },
  { to: '/purchase-orders', label: 'Purchase orders' },
];

/**
 * The section a page belongs to: where the journey started when it was opened from another
 * section (Approvals → requisition stays under Approvals), else its own path.
 */
function useSectionPath(): string {
  const location = useLocation();
  const origin = rootOrigin(location.state);
  return origin ? (origin.to.split('?')[0] ?? origin.to) : location.pathname;
}

function isInSection(path: string, item: NavItem): boolean {
  if (item.end) return path === item.to;
  return path === item.to || path.startsWith(`${item.to}/`);
}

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
  const sectionPath = useSectionPath();

  return (
    <div className="min-h-svh">
      <NavigationProgress />
      <header className="border-b border-slate-200 bg-white">
        {/* Name and user controls on top (controls always top right), the menu below. */}
        <div className="mx-auto max-w-6xl space-y-2 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="flex shrink-0 items-center gap-2 font-semibold">
              <PackageCheck aria-hidden className="size-5 text-brand" />
              Procurement
            </span>
            <div className="flex min-w-0 items-center gap-1.5">
              <UserSwitcher />
              <DemoUsersInfo />
              <PendingActions />
              <UserMenu />
              <SignOutButton />
            </div>
          </div>
          <nav aria-label="Main" className="-mx-3 flex gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = isInSection(sectionPath, item);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'shrink-0 rounded-md px-3 py-1.5 text-sm whitespace-nowrap',
                    isActive ? 'bg-slate-100 font-medium' : 'text-slate-600 hover:bg-slate-50',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
