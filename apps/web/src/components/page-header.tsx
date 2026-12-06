import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Something small right beside the title, e.g. an info button. */
  titleAside?: ReactNode;
  /** Buttons or links on the right, e.g. "Add vendor". */
  actions?: ReactNode;
  /** A "← All vendors" style link above the title; `state` restores that page's own back link. */
  back?: { to: string; label: string; state?: unknown };
}

/** The title row every page starts with. */
export function PageHeader({ title, titleAside, description, actions, back }: PageHeaderProps) {
  return (
    <div className="space-y-3">
      {back && (
        <Link
          to={back.to}
          state={back.state}
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {titleAside}
          </div>
          {description && <div className="text-sm text-slate-600">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
