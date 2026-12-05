import type { VariantProps } from 'class-variance-authority';
import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/utils';
import { buttonVariants } from './button-variants';

type ButtonLinkProps = LinkProps & VariantProps<typeof buttonVariants>;

/** A router link styled as a button. Use it for navigation; use Button for actions. */
export function ButtonLink({ className, variant, size, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
