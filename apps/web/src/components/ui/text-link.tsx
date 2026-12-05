import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/utils';
import { textLinkVariants } from './variants';

/** An underlined in-app link, e.g. "Back to vendors". */
type TextLinkVariants = VariantProps<typeof textLinkVariants>;

export function TextLink({ className, variant, ...props }: LinkProps & TextLinkVariants) {
  return <Link className={cn(textLinkVariants({ variant }), className)} {...props} />;
}

/** The same look for plain anchors: mailto:, tel: and other sites. */
export function TextAnchor({
  className,
  variant,
  ...props
}: ComponentProps<'a'> & TextLinkVariants) {
  return <a className={cn(textLinkVariants({ variant }), className)} {...props} />;
}
