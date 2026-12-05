import type { ComponentProps } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/utils';
import { textLinkVariants } from './variants';

/** An underlined in-app link, e.g. "Back to vendors". */
export function TextLink({ className, ...props }: LinkProps) {
  return <Link className={cn(textLinkVariants(), className)} {...props} />;
}

/** The same look for plain anchors: mailto:, tel: and other sites. */
export function TextAnchor({ className, ...props }: ComponentProps<'a'>) {
  return <a className={cn(textLinkVariants(), className)} {...props} />;
}
