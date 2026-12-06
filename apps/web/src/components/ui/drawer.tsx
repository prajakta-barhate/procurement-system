import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Button } from './button';

interface DrawerProps {
  /** The button that opens it, e.g. an info icon. */
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}

/** A panel that slides over the right edge (focus trapped, Esc closes), for help and details. */
export function Drawer({ trigger, title, description, children }: DrawerProps) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40" />
        <Dialog.Content className="fixed inset-y-0 right-0 flex w-[min(32rem,100vw)] flex-col bg-white shadow-xl">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
            <div className="space-y-1">
              <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
              <Dialog.Description className={description ? 'text-sm text-slate-600' : 'sr-only'}>
                {description ?? title}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <div className="flex-1 space-y-6 overflow-y-auto p-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
