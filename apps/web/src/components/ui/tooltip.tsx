import type { ReactElement } from 'react';
import { Tooltip as RadixTooltip } from 'radix-ui';

interface TooltipProps {
  /** One short line, shown on hover and on keyboard focus. */
  label: string;
  /** The control it describes; it must accept a ref (e.g. Button). */
  children: ReactElement;
}

/** A short hint beside a control, on hover and on focus. Not for anything the user must read. */
export function Tooltip({ label, children }: TooltipProps) {
  return (
    <RadixTooltip.Provider delayDuration={200}>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            sideOffset={6}
            className="z-50 max-w-64 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-md"
          >
            {label}
            <RadixTooltip.Arrow className="fill-slate-900" />
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  );
}
