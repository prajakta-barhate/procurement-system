import type { ReactNode } from 'react';

/** A read-only grid of label/value pairs for record details pages. */
export function DetailList({ children }: { children: ReactNode }) {
  return (
    <dl className="grid gap-5 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2">
      {children}
    </dl>
  );
}

export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}
