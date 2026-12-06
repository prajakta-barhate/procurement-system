import { useLocation } from 'react-router';
import { z } from 'zod';

/**
 * Where a page was opened from, carried in history state: the path (with its filters), the
 * back-link label and that page's own state, so each Back step restores the one before it.
 */
export interface Origin {
  to: string;
  label: string;
  state?: OriginState | undefined;
}

export interface OriginState {
  origin?: Origin | undefined;
}

const originSchema: z.ZodType<Origin> = z.lazy(() =>
  z.object({
    to: z.string().startsWith('/'),
    label: z.string().min(1),
    state: z.object({ origin: originSchema.optional() }).optional(),
  }),
);

export function originOf(state: unknown): Origin | undefined {
  const parsed = z.object({ origin: originSchema }).safeParse(state);
  return parsed.success ? parsed.data.origin : undefined;
}

/** The page the journey started from, e.g. Approvals for Approvals → requisition → item. */
export function rootOrigin(state: unknown): Origin | undefined {
  let origin = originOf(state);
  while (origin?.state?.origin) origin = origin.state.origin;
  return origin;
}

/** Only the origin, without one-off parts such as a notice. */
export function originState(state: unknown): OriginState | undefined {
  const origin = originOf(state);
  return origin ? { origin } : undefined;
}

/** The back link for this page: where it was opened from, else `fallback`. */
export function useBackLink(fallback: Origin): Origin {
  return originOf(useLocation().state) ?? fallback;
}

/** State for a link that leaves this page, so the next page's Back returns here. */
export function useLinkHereState(label: string): OriginState {
  const location = useLocation();
  return {
    origin: {
      to: `${location.pathname}${location.search}`,
      label,
      state: originState(location.state),
    },
  };
}

/**
 * The state for going back to `path` (Cancel, or after saving): when this page was opened
 * from `path`, its own origin, so its back link still leads where it did.
 */
export function useReturnState(path: string): OriginState | undefined {
  const origin = originOf(useLocation().state);
  return origin?.to === path ? origin.state : undefined;
}
