import type { UserSummary } from '@procurement/shared';
import { createContext, useContext } from 'react';

export interface CurrentUserValue {
  currentUser: UserSummary;
  users: UserSummary[];
  switchUser: (id: string) => void;
  /** Mock sign-out: the app shows the signed-out screen until `signIn`. */
  signOut: () => void;
}

export const CurrentUserContext = createContext<CurrentUserValue | null>(null);

export function useCurrentUser(): CurrentUserValue {
  const value = useContext(CurrentUserContext);
  if (!value) {
    throw new Error('useCurrentUser must be used inside <CurrentUserProvider>');
  }
  return value;
}
