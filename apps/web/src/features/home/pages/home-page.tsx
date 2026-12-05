import { ROLE_LABELS } from '@procurement/shared';
import { ErrorState, LoadingState } from '@/components/page-states';
import { cardVariants } from '@/components/ui/variants';
import { useCurrentUser } from '@/lib/current-user-context';
import { useHealth } from '../api';

function SystemStatus() {
  const health = useHealth();

  if (health.isPending) return <LoadingState label="Checking system status…" />;
  if (health.isError) {
    return (
      <ErrorState
        title="System status unavailable"
        error={health.error}
        onRetry={() => void health.refetch()}
      />
    );
  }

  const isUp = health.data.database === 'up';
  return (
    <p className="flex items-center gap-2 text-sm">
      <span
        aria-hidden
        className={isUp ? 'size-2 rounded-full bg-green-600' : 'size-2 rounded-full bg-red-600'}
      />
      API is running · database is {health.data.database}
    </p>
  );
}

export function HomePage() {
  const { currentUser } = useCurrentUser();

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-3xl font-semibold tracking-tight">Welcome, {currentUser.name}</h1>
        <p className="mt-2 text-slate-600">
          You are acting as {ROLE_LABELS[currentUser.role]} in {currentUser.department.name}. Use
          the switcher in the header to try another role.
        </p>
      </section>
      <section className={cardVariants()}>
        <h2 className="mb-3 font-medium">System status</h2>
        <SystemStatus />
      </section>
    </div>
  );
}
