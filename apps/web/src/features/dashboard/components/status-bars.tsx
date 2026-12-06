import { Card } from '@/components/ui/card';
import { TextLink } from '@/components/ui/text-link';
import { mutedTextVariants } from '@/components/ui/variants';
import { formatMoney } from '@/lib/format';

export interface StatusBar {
  key: string;
  label: string;
  count: number;
  totalAmount: string;
  /** The list filtered to this status. */
  to: string;
}

interface StatusBarsProps {
  title: string;
  /** What is counted, e.g. "requisitions", for the tooltip and screen readers. */
  noun: string;
  bars: readonly StatusBar[];
}

/** The longest bar leaves room for its count after it. */
const MAX_BAR_PERCENT = 85;

const share = (count: number, total: number) =>
  total === 0 ? 0 : Math.round((count / total) * 100);

/**
 * Counts by status as horizontal bars in workflow order: one hue, one baseline, the count
 * at each bar's end. Hovering or focusing a row shows its value and share.
 */
export function StatusBars({ title, noun, bars }: StatusBarsProps) {
  const total = bars.reduce((sum, bar) => sum + bar.count, 0);
  const largest = Math.max(1, ...bars.map((bar) => bar.count));
  const id = `${noun}-by-status`;

  return (
    <Card className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={id} className="font-medium">
          {title}
        </h2>
        <span className={mutedTextVariants()}>
          {total} {noun}
        </span>
      </div>
      <ul aria-labelledby={id} className="space-y-2">
        {bars.map((bar) => {
          const detail = `${String(bar.count)} ${noun}, ${formatMoney(bar.totalAmount)}, ${String(share(bar.count, total))}% of all`;
          return (
            <li
              key={bar.key}
              className="group relative grid grid-cols-[9rem_1fr] items-center gap-3 text-sm"
            >
              <TextLink
                to={bar.to}
                variant="subtle"
                className="truncate"
                aria-label={`${bar.label}: ${detail}`}
              >
                {bar.label}
              </TextLink>
              <div className="flex items-center gap-2">
                {bar.count > 0 && (
                  <div
                    aria-hidden
                    className="h-3 rounded-r bg-brand"
                    style={{ width: `${String((bar.count / largest) * MAX_BAR_PERCENT)}%` }}
                  />
                )}
                <span className="tabular-nums">{bar.count}</span>
              </div>
              <span
                aria-hidden
                className="pointer-events-none absolute top-full left-36 z-10 hidden rounded-md bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white shadow group-focus-within:block group-hover:block"
              >
                {detail}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
