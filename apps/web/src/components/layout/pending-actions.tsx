import {
  APPROVER_ROLES,
  type RequisitionSummary,
  approvalInboxQuerySchema,
  hasRole,
  requisitionListQuerySchema,
} from '@procurement/shared';
import { Bell } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/text-link';
import { Toast } from '@/components/ui/toast';
import { Tooltip } from '@/components/ui/tooltip';
import { useApprovalInbox, useRequisitions } from '@/features/requisitions/api';
import { useCurrentUser } from '@/lib/current-user-context';
import { formatDateTime } from '@/lib/format';

/** How many pending documents the panel lists; the link leads to all of them. */
const SHOWN = 5;
const DAY_MS = 86_400_000;

interface PendingList {
  /** What is waiting, for a count, e.g. "3 requisitions waiting for your approval". */
  describe: (count: number) => string;
  heading: string;
  empty: string;
  link: { to: string; label: string };
  query: {
    data?: { data: readonly RequisitionSummary[]; meta: { total: number } } | undefined;
    isPending: boolean;
    isError: boolean;
  };
}

const plural = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

function waitedFor(since: string): string {
  const days = Math.max(0, Math.floor((Date.now() - Date.parse(since)) / DAY_MS));
  return days === 0 ? 'today' : plural(days, 'day', 'days');
}

/**
 * The bell: how many documents wait for the current user to act, and the oldest of them.
 * The count stays until each is acted on; it is work outstanding, not unread messages.
 */
function PendingBell({ describe, heading, empty, link, query }: PendingList) {
  const total = query.data?.meta.total ?? 0;
  const summary = query.isError ? 'Could not check pending actions' : describe(total);
  const rows = query.data?.data ?? [];
  // A reminder once per page load and per user (the bell is keyed by user), if work waits.
  const [toast, setToast] = useState<'waiting' | 'open' | 'closed'>('waiting');
  if (toast === 'waiting' && query.data) setToast(query.data.meta.total > 0 ? 'open' : 'closed');
  const closeToast = useCallback(() => {
    setToast('closed');
  }, []);

  return (
    <>
      {toast === 'open' && total > 0 && (
        <Toast onClose={closeToast}>
          <p>You have {describe(total)}. Please review them.</p>
          <TextLink to={link.to} onClick={closeToast} className="font-medium">
            Review now
          </TextLink>
        </Toast>
      )}
      <Popover.Root>
        <Tooltip label={summary}>
          <Popover.Trigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 rounded-full text-slate-500 hover:text-brand"
            >
              <Bell aria-hidden className="size-4.5" />
              <span className="sr-only">{`Pending actions: ${summary}`}</span>
              {total > 0 && (
                <span
                  aria-hidden
                  className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[0.625rem] leading-none font-semibold text-white"
                >
                  {total > 99 ? '99+' : total}
                </span>
              )}
            </Button>
          </Popover.Trigger>
        </Tooltip>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            aria-label="Pending actions"
            className="z-50 w-80 space-y-3 rounded-md border border-slate-200 bg-white p-4 text-sm shadow-lg"
          >
            <p className="font-medium">
              {heading} ({total})
            </p>
            {query.isPending && <p className="text-slate-600">Checking…</p>}
            {query.isError && <p className="text-red-700">Could not check pending actions.</p>}
            {query.data && rows.length === 0 && <p className="text-slate-600">{empty}</p>}
            {rows.length > 0 && (
              <ul className="divide-y divide-slate-100">
                {rows.map((pr) => (
                  <li key={pr.id} className="space-y-0.5 py-2 first:pt-0">
                    <Popover.Close asChild>
                      <TextLink
                        to={`/requisitions/${pr.id}`}
                        variant="subtle"
                        className="font-medium"
                      >
                        {pr.number}
                      </TextLink>
                    </Popover.Close>
                    <p className="text-slate-600">
                      {pr.requester.name} · {pr.department.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Waiting since {formatDateTime(pr.statusChangedAt)} ·{' '}
                      {waitedFor(pr.statusChangedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <Popover.Close asChild>
              <TextLink to={link.to} className="inline-block">
                {link.label}
              </TextLink>
            </Popover.Close>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}

const INBOX_QUERY = approvalInboxQuerySchema.parse({ pageSize: SHOWN });

function ApprovalsPending() {
  const query = useApprovalInbox(INBOX_QUERY);
  return (
    <PendingBell
      describe={(count) =>
        `${plural(count, 'requisition', 'requisitions')} waiting for your approval`
      }
      heading="Waiting for your approval"
      empty="Nothing is waiting for your approval."
      link={{ to: '/approvals', label: 'Open approvals' }}
      query={query}
    />
  );
}

const APPROVED_QUERY = requisitionListQuerySchema.parse({
  status: 'APPROVED',
  sortBy: 'updatedAt',
  sortOrder: 'asc',
  pageSize: SHOWN,
});

function OrdersPending() {
  const query = useRequisitions(APPROVED_QUERY);
  return (
    <PendingBell
      describe={(count) =>
        `${plural(count, 'approved requisition', 'approved requisitions')} waiting for a purchase order`
      }
      heading="Waiting for a purchase order"
      empty="Every approved requisition has an order."
      link={{ to: '/purchase-orders/new', label: 'Raise purchase orders' }}
      query={query}
    />
  );
}

function RejectedPending({ userId }: { userId: string }) {
  const query = useRequisitions(
    requisitionListQuerySchema.parse({
      status: 'REJECTED',
      requesterId: userId,
      sortBy: 'updatedAt',
      sortOrder: 'asc',
      pageSize: SHOWN,
    }),
  );
  return (
    <PendingBell
      describe={(count) =>
        `${plural(count, 'rejected requisition', 'rejected requisitions')} waiting for your changes`
      }
      heading="Rejected, waiting for your changes"
      empty="None of your requisitions is waiting for changes."
      link={{
        to: `/requisitions?status=REJECTED&requesterId=${userId}`,
        label: 'See your rejected requisitions',
      }}
      query={query}
    />
  );
}

/** The current user's bell: approvals for approvers, orders for purchasing, fixes for requesters. */
export function PendingActions() {
  const { id, role } = useCurrentUser().currentUser;
  // Keyed by user, so switching user starts afresh (and reminds them again).
  if (hasRole(role, APPROVER_ROLES)) return <ApprovalsPending key={id} />;
  if (role === 'PURCHASE_OFFICER') return <OrdersPending key={id} />;
  return <RejectedPending key={id} userId={id} />;
}
