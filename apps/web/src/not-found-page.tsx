import { PageHeader } from '@/components/page-header';
import { TextLink } from '@/components/ui/text-link';

export function NotFoundPage() {
  return (
    <div className="space-y-3">
      <PageHeader title="Page not found" description="This page does not exist." />
      <TextLink to="/">Go to the home page</TextLink>
    </div>
  );
}
