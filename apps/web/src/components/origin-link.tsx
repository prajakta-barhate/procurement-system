import type { ComponentProps } from 'react';
import { TextLink } from '@/components/ui/text-link';
import { useLinkHereState } from '@/lib/navigation-origin';

type OriginLinkProps = Omit<ComponentProps<typeof TextLink>, 'state'> & {
  /** The Back link the next page shows to return here, e.g. "Back to approvals". */
  backLabel: string;
};

/** A link to another record whose page's Back link returns here, filters included. */
export function OriginLink({ backLabel, ...props }: OriginLinkProps) {
  const state = useLinkHereState(backLabel);
  return <TextLink state={state} {...props} />;
}
