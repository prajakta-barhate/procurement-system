import { ROLE_LABELS } from '@procurement/shared';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { Badge } from '@/components/ui/badge';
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
      API is running · database
      <Badge tone={isUp ? 'green' : 'red'}>{health.data.database}</Badge>
    </p>
  );
}

export function HomePage() {
  const { currentUser } = useCurrentUser();

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome, ${currentUser.name}`}
        description={`You are acting as ${ROLE_LABELS[currentUser.role]} in ${currentUser.department.name}. Use the switcher in the header to try another role.`}
      />
      <section className={cardVariants()}>
        <h2 className="mb-3 font-medium">System status</h2>
        <SystemStatus />
      </section>
    </div>
  );
}
