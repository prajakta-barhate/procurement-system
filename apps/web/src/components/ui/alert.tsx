import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { alertVariants } from './variants';

type AlertProps = ComponentProps<'div'> & VariantProps<typeof alertVariants>;

/**
 * A coloured message box. Errors are announced at once (role="alert"); success and info
 * messages politely (role="status").
 */
export function Alert({ className, tone, padding, ...props }: AlertProps) {
  return (
    <div
      role={tone === 'success' || tone === 'info' ? 'status' : 'alert'}
      className={cn(alertVariants({ tone, padding }), className)}
      {...props}
    />
  );
}
