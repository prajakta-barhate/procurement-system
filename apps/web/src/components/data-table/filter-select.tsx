import { NativeSelect } from '@/components/ui/input';

interface FilterSelectProps<T extends string> {
  /** Accessible name, e.g. "Status". */
  label: string;
  /** Text of the "no filter" option, e.g. "All statuses". */
  allLabel: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T | undefined;
  onChange: (value: string) => void;
}

/** A list filter dropdown; the first option clears the filter. */
export function FilterSelect<T extends string>({
  label,
  allLabel,
  options,
  labels,
  value,
  onChange,
}: FilterSelectProps<T>) {
  return (
    <NativeSelect
      aria-label={label}
      value={value ?? ''}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      className="w-auto"
    >
      <option value="">{allLabel}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {labels[option]}
        </option>
      ))}
    </NativeSelect>
  );
}
