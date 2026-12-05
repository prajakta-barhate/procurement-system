import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const fieldClassName =
  'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-base sm:text-sm placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-brand aria-invalid:border-red-500';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldClassName, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(fieldClassName, 'h-auto min-h-20 py-2', className)} {...props} />;
}

export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(fieldClassName, 'pr-8', className)} {...props} />;
}
