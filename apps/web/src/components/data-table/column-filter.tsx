import { ListFilter } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ColumnFilterProps<T extends string> {
  /** The column's name, e.g. "Status". */
  label: string;
  options: readonly T[];
  labels: Record<T, string>;
  /** The values ticked now; undefined or empty means "no filter". */
  value: readonly T[] | undefined;
  onChange: (value: T[]) => void;
}

/**
 * A filter icon for a table header. It opens a list of checkboxes; ticking several shows
 * rows matching any of them. The icon is filled while the filter is on.
 */
export function ColumnFilter<T extends string>({
  label,
  options,
  labels,
  value = [],
  onChange,
}: ColumnFilterProps<T>) {
  const legendId = useId();
  const selected = new Set(value);
  const isActive = selected.size > 0;

  const toggle = (option: T, checked: boolean) => {
    // Keep the options' order, whatever order they were ticked in.
    onChange(options.filter((o) => (o === option ? checked : selected.has(o))));
  };

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={
            isActive ? `Filter ${label}, ${String(selected.size)} selected` : `Filter ${label}`
          }
          className={cn(
            'relative inline-flex size-6 items-center justify-center rounded hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-brand',
            isActive ? 'text-brand' : 'text-slate-400',
          )}
        >
          <ListFilter aria-hidden className="size-3.5" strokeWidth={isActive ? 3 : 2} />
          {isActive && (
            <span
              aria-hidden
              className="absolute -top-1 -right-1 min-w-3.5 rounded-full bg-brand px-0.5 text-[10px] leading-3.5 text-brand-foreground"
            >
              {selected.size}
            </span>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="z-50 w-56 space-y-2 rounded-md border border-slate-200 bg-white p-3 text-sm font-normal text-slate-900 shadow-lg"
        >
          <fieldset aria-labelledby={legendId} className="space-y-1">
            <legend id={legendId} className="mb-1 font-medium">
              Filter {label.toLowerCase()}
            </legend>
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {options.map((option) => (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-brand"
                    checked={selected.has(option)}
                    onChange={(event) => {
                      toggle(option, event.target.checked);
                    }}
                  />
                  {labels[option]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-between border-t border-slate-100 pt-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={!isActive}
              onClick={() => {
                onChange([]);
              }}
            >
              Clear
            </Button>
            <Popover.Close asChild>
              <Button variant="outline" size="sm">
                Done
              </Button>
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
