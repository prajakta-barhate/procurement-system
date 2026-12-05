import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { fieldVariants } from './variants';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldVariants(), className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(fieldVariants(), 'h-auto min-h-20 py-2', className)} {...props} />;
}

export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(fieldVariants(), 'pr-8', className)} {...props} />;
}
