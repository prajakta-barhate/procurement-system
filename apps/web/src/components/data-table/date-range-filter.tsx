import { Input } from '@/components/ui/input';
import { mutedTextVariants } from '@/components/ui/variants';

interface DateRange {
  from?: string | undefined;
  to?: string | undefined;
}

interface DateRangeFilterProps extends DateRange {
  /** Accessible name prefix, e.g. "Raised" gives "Raised from" and "Raised to". */
  label: string;
  /** Called with the end that changed; an empty string clears it. */
  onChange: (changes: { from: string } | { to: string }) => void;
}

/** A from/to pair of date inputs for list filters; either end may be left open. */
export function DateRangeFilter({ label, from, to, onChange }: DateRangeFilterProps) {
  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="date"
        aria-label={`${label} from`}
        value={from ?? ''}
        max={to}
        onChange={(event) => {
          onChange({ from: event.target.value });
        }}
        className="w-auto"
      />
      <span aria-hidden className={mutedTextVariants()}>
        to
      </span>
      <Input
        type="date"
        aria-label={`${label} to`}
        value={to ?? ''}
        min={from}
        onChange={(event) => {
          onChange({ to: event.target.value });
        }}
        className="w-auto"
      />
    </div>
  );
}
