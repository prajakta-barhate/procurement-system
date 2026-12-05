import { type UserSummary, userSummarySchema } from '@procurement/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import { z } from 'zod';
import { ErrorState, LoadingState } from '@/components/page-states';
import { apiGet } from './api-client';
import { CurrentUserContext, type CurrentUserValue } from './current-user-context';
import { readStoredUserId, storeUserId } from './user-storage';

const usersSchema = z.array(userSummarySchema);

const usersQueryKey = ['users'] as const;

function pickUser(users: UserSummary[], id: string | null): UserSummary | undefined {
  return users.find((user) => user.id === id) ?? users[0];
}

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState(readStoredUserId);
  const usersQuery = useQuery({
    queryKey: usersQueryKey,
    queryFn: ({ signal }) => apiGet('/api/users', usersSchema, { signal }),
  });

  const value = useMemo<CurrentUserValue | null>(() => {
    const users = usersQuery.data ?? [];
    const currentUser = pickUser(users, selectedId);
    if (!currentUser) return null;
    const switchUser = (id: string) => {
      storeUserId(id);
      setSelectedId(id);
    };
    return { currentUser, users, switchUser };
  }, [usersQuery.data, selectedId]);

  if (usersQuery.isPending) {
    return <LoadingState label="Loading demo users…" className="p-8" />;
  }
  if (usersQuery.isError) {
    return (
      <ErrorState
        className="p-8"
        title="Could not load demo users"
        error={usersQuery.error}
        onRetry={() => void usersQuery.refetch()}
      />
    );
  }
  if (!value) {
    return (
      <ErrorState
        className="p-8"
        title="No demo users found"
        error={new Error('Run "npm run db:seed" to create the demo users.')}
      />
    );
  }

  return <CurrentUserContext value={value}>{children}</CurrentUserContext>;
}
