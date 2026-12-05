import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { cardVariants } from './variants';

/** The white bordered surface used for panels, tables and details. */
export function Card({
  className,
  padding,
  ...props
}: ComponentProps<'div'> & VariantProps<typeof cardVariants>) {
  return <div className={cn(cardVariants({ padding }), className)} {...props} />;
}
