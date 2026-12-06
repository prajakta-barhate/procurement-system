import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TimelineEntry {
  id: string;
  title: ReactNode;
  /** Who and when, e.g. "Kavita Rao (Manager) · 5 Dec 2026, 3:45 pm". */
  meta?: ReactNode;
  /** A quoted comment or other detail. */
  detail?: ReactNode;
  /** A step still to come, drawn hollow. */
  upcoming?: boolean;
}

/** A vertical list of events, oldest first, e.g. a requisition's approval history. */
export function Timeline({ label, entries }: { label: string; entries: TimelineEntry[] }) {
  return (
    <ol aria-label={label} className="space-y-4 border-l border-slate-200 pl-5">
      {entries.map((entry) => (
        <li key={entry.id} className="relative space-y-1">
          <span
            aria-hidden
            className={cn(
              'absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2',
              entry.upcoming ? 'border-slate-300 bg-white' : 'border-brand bg-brand',
            )}
          />
          <p className={cn('text-sm font-medium', entry.upcoming && 'text-slate-500')}>
            {entry.title}
          </p>
          {entry.meta && <p className="text-xs text-slate-500">{entry.meta}</p>}
          {entry.detail && (
            <blockquote className="border-l-2 border-slate-200 pl-3 text-sm whitespace-pre-line text-slate-700">
              {entry.detail}
            </blockquote>
          )}
        </li>
      ))}
    </ol>
  );
}
