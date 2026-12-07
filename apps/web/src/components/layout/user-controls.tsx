import { ROLE_LABELS, ROLES, type UserSummary } from '@procurement/shared';
import { Info, LogOut, UserRound } from 'lucide-react';
import { Popover } from 'radix-ui';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { useCurrentUser } from '@/lib/current-user-context';

/** Why there is a user dropdown at all: a prototype stand-in for real sign-in. */
export function DemoUsersInfo() {
  const { users } = useCurrentUser();

  return (
    <Drawer
      title="Demo users"
      description="This prototype has no real sign-in. The user dropdown is provided only for the prototype, so every role can be tried."
      trigger={
        <Button
          variant="ghost"
          size="icon"
          aria-label="About demo users"
          className="size-8 rounded-full text-slate-500 hover:text-brand"
        >
          <Info aria-hidden className="size-4.5" />
        </Button>
      }
    >
      <section aria-labelledby="demo-production-heading" className="space-y-2 text-sm">
        <h3 id="demo-production-heading" className="font-medium">
          In a real deployment
        </h3>
        <p className="text-slate-600">
          People would sign in with their company account, and their role and department would come
          from the company directory. The dropdown would not exist.
        </p>
        <p className="text-slate-600">
          Even here, the server checks every action against the selected user’s role and department:
          the screens only hide what the server would refuse anyway.
        </p>
      </section>

      <section aria-labelledby="demo-users-heading" className="space-y-2">
        <h3 id="demo-users-heading" className="font-medium">
          The demo users
        </h3>
        <dl className="divide-y divide-slate-100 text-sm">
          {ROLES.map((role) => {
            const holders = users.filter((user) => user.role === role);
            if (holders.length === 0) return null;
            return (
              <div key={role} className="grid grid-cols-[8rem_1fr] gap-3 py-2">
                <dt className="font-medium">{ROLE_LABELS[role]}</dt>
                <dd className="text-slate-600">
                  {holders.map((user) => `${user.name} (${user.department.name})`).join(', ')}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
    </Drawer>
  );
}

const initialsOf = (user: UserSummary) =>
  user.name
    .split(' ')
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** The signed-in user's icon; opens their details. */
export function UserMenu() {
  const { currentUser } = useCurrentUser();

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-full bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
        >
          <span aria-hidden>{initialsOf(currentUser)}</span>
          <span className="sr-only">Signed in as {currentUser.name}</span>
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          aria-label="Signed-in user"
          className="z-50 w-64 space-y-1 rounded-md border border-slate-200 bg-white p-4 text-sm shadow-lg"
        >
          <p className="flex items-center gap-2 font-medium">
            <UserRound aria-hidden className="size-4 text-slate-500" />
            {currentUser.name}
          </p>
          <p className="text-slate-600">
            {ROLE_LABELS[currentUser.role]} · {currentUser.department.name}
          </p>
          <p className="text-slate-600">{currentUser.email}</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function SignOutButton() {
  const { signOut } = useCurrentUser();

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Sign out"
      title="Sign out"
      className="size-8 rounded-full text-slate-500 hover:text-slate-900"
      onClick={signOut}
    >
      <LogOut aria-hidden className="size-4" />
    </Button>
  );
}
