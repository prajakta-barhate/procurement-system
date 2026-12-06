import { ROLE_LABELS, type UserSummary } from '@procurement/shared';
import { LogIn, PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/** Shown after signing out (mock sign-in: no password in this prototype). */
export function SignedOutPage({ user, onSignIn }: { user: UserSummary; onSignIn: () => void }) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-sm space-y-5 text-center">
        <PackageCheck aria-hidden className="mx-auto size-8 text-brand" />
        <div className="space-y-1">
          <h1 className="text-xl font-semibold">You have signed out</h1>
          <p className="text-sm text-slate-600">
            Last signed in as {user.name} ({ROLE_LABELS[user.role]}).
          </p>
        </div>
        <Button className="w-full" onClick={onSignIn}>
          <LogIn aria-hidden className="size-4" />
          Sign in again
        </Button>
      </Card>
    </main>
  );
}
