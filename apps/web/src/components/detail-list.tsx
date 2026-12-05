import type { ReactNode } from 'react';
import { cardVariants } from '@/components/ui/variants';

/** A read-only grid of label/value pairs for record details pages. */
export function DetailList({ children }: { children: ReactNode }) {
  return <dl className={`${cardVariants()} grid gap-5 sm:grid-cols-2`}>{children}</dl>;
}

export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}
