import { ROLE_LABELS } from '@procurement/shared';
import { useCurrentUser } from '@/lib/current-user-context';

export function UserSwitcher() {
  const { currentUser, users, switchUser } = useCurrentUser();

  return (
    <label className="flex min-w-0 items-center gap-2 text-sm">
      <span className="sr-only text-slate-600 sm:not-sr-only">Acting as</span>
      <select
        id="current-user"
        value={currentUser.id}
        onChange={(event) => {
          switchUser(event.target.value);
        }}
        className="h-9 min-w-0 rounded-md border border-slate-300 bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-brand"
      >
        {users.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name} · {ROLE_LABELS[user.role]} · {user.department.code}
          </option>
        ))}
      </select>
    </label>
  );
}
