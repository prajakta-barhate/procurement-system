import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { TextLink } from '@/components/ui/text-link';
import { mutedTextVariants } from '@/components/ui/variants';

interface StatTileProps {
  label: string;
  /** The headline figure, e.g. a count or a compact amount. */
  value: ReactNode;
  /** One line under the figure, e.g. the exact amount behind it. */
  detail?: ReactNode;
  /** Where to see the documents behind the figure. */
  link?: { to: string; label: string };
}

/** One headline number on a dashboard, with what it means and where to see more. */
export function StatTile({ label, value, detail, link }: StatTileProps) {
  return (
    <Card className="flex flex-col gap-1">
      <h2 className={mutedTextVariants()}>{label}</h2>
      <p className="text-3xl font-semibold">{value}</p>
      {detail && <p className={mutedTextVariants()}>{detail}</p>}
      {link && (
        <TextLink to={link.to} className="mt-auto pt-2 text-sm">
          {link.label}
        </TextLink>
      )}
    </Card>
  );
}
