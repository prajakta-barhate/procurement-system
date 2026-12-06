import { cva } from 'class-variance-authority';

/*
 * Every reusable style lives here as a variant, so components share one look and a
 * style change is made once. Components take `variant`/`tone`/`padding` props for
 * these and a `className` for one-off layout tweaks (margins, widths), never colours.
 */

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-brand text-brand-foreground hover:bg-brand/90',
        outline: 'border border-slate-300 bg-white hover:bg-slate-100',
        danger: 'bg-red-700 text-white hover:bg-red-800',
        'danger-outline': 'border border-slate-300 bg-white text-red-700 hover:bg-red-50',
        ghost: 'hover:bg-slate-100',
        'danger-ghost': 'text-red-700 hover:bg-red-50',
      },
      size: {
        default: 'h-10 px-4',
        sm: 'h-9 px-3',
        icon: 'size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export const textLinkVariants = cva(
  'rounded text-brand underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand',
  {
    variants: {
      variant: {
        default: 'underline hover:text-brand/80',
        /** Underlined on hover only, e.g. record names in a table. */
        subtle: 'font-medium hover:underline',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export const fieldVariants = cva(
  'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-base placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-brand aria-invalid:border-red-500 sm:text-sm',
);

export const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
  {
    variants: {
      tone: {
        green: 'bg-green-100 text-green-800',
        slate: 'bg-slate-200 text-slate-700',
        red: 'bg-red-100 text-red-800',
        blue: 'bg-blue-100 text-blue-800',
        amber: 'bg-amber-100 text-amber-900',
      },
    },
    defaultVariants: { tone: 'slate' },
  },
);

export const alertVariants = cva('rounded-md border text-sm', {
  variants: {
    tone: {
      error: 'border-red-200 bg-red-50 text-red-800',
      success: 'border-green-200 bg-green-50 text-green-800',
      info: 'border-blue-200 bg-blue-50 text-blue-900',
    },
    padding: {
      default: 'p-3',
      roomy: 'p-4',
    },
  },
  defaultVariants: { tone: 'error', padding: 'default' },
});

export const cardVariants = cva('rounded-lg border border-slate-200 bg-white', {
  variants: {
    padding: {
      default: 'p-5',
      none: 'overflow-hidden',
    },
  },
  defaultVariants: { padding: 'default' },
});

/** Secondary text: notes under a section, record codes beside a name. */
export const mutedTextVariants = cva('text-slate-500', {
  variants: {
    size: {
      sm: 'text-sm',
      xs: 'text-xs',
    },
  },
  defaultVariants: { size: 'sm' },
});
