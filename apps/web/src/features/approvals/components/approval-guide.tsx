import { ROLE_LABELS, type Role, type UserSummary } from '@procurement/shared';
import { Info } from 'lucide-react';
import { Timeline } from '@/components/timeline';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { useCurrentUser } from '@/lib/current-user-context';
import { formatMoney } from '@/lib/format';
import { useApprovalRules } from '../api';

const ROLE_RIGHTS: readonly { role: Role; can: string }[] = [
  { role: 'REQUESTER', can: 'Raises requisitions, edits drafts, submits, cancels and resubmits.' },
  {
    role: 'APPROVER_MANAGER',
    can: 'Approves or rejects submitted requisitions from their own department.',
  },
  {
    role: 'APPROVER_FINANCE',
    can: 'Approves or rejects manager-approved requisitions above the finance limit, from any department.',
  },
  { role: 'ADMIN', can: 'Can act at either step, for any department.' },
  { role: 'PURCHASE_OFFICER', can: 'Does not approve; turns approved requisitions into orders.' },
];

const names = (users: readonly UserSummary[]) =>
  users.length > 0 ? users.map((user) => user.name).join(', ') : 'Nobody yet: an admin decides';

/** Who approves for each department, from the demo users. */
function ApproversByDepartment({ users }: { users: readonly UserSummary[] }) {
  const departments = [
    ...new Map(
      users
        .filter((user) => user.role === 'REQUESTER' || user.role === 'APPROVER_MANAGER')
        .map((user) => [user.department.id, user.department]),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const withRole = (role: Role) => users.filter((user) => user.role === role);

  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {departments.map((department) => (
        <div key={department.id} className="flex justify-between gap-4 py-2">
          <dt className="text-slate-600">{department.name} managers</dt>
          <dd className="text-right font-medium">
            {names(
              withRole('APPROVER_MANAGER').filter((user) => user.department.id === department.id),
            )}
          </dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 py-2">
        <dt className="text-slate-600">Finance (all departments)</dt>
        <dd className="text-right font-medium">{names(withRole('APPROVER_FINANCE'))}</dd>
      </div>
      <div className="flex justify-between gap-4 py-2">
        <dt className="text-slate-600">Admins (any step)</dt>
        <dd className="text-right font-medium">{names(withRole('ADMIN'))}</dd>
      </div>
    </dl>
  );
}

/**
 * "How approvals work", behind an info button: the journey, who may do what, and who
 * approves for each department.
 */
export function ApprovalGuide() {
  return (
    <Drawer
      title="How approvals work"
      description="Every requisition follows the same route. Each approve or reject decision gets its own APR number."
      trigger={
        <Button
          variant="ghost"
          size="icon"
          aria-label="How approvals work"
          className="size-7 rounded-full text-slate-500 hover:text-brand"
        >
          <Info aria-hidden className="size-4.5" />
        </Button>
      }
    >
      <GuideContent />
    </Drawer>
  );
}

/** Mounted only while the drawer is open, so the rules are fetched on first open. */
function GuideContent() {
  const { users } = useCurrentUser();
  const rules = useApprovalRules();
  const limit = rules.data ? formatMoney(rules.data.financeThreshold) : 'the finance limit';

  return (
    <>
      <section aria-labelledby="journey-heading" className="space-y-3">
        <h3 id="journey-heading" className="font-medium">
          The approval journey
        </h3>
        <Timeline
          label="Approval journey"
          entries={[
            {
              id: 'draft',
              title: 'Draft',
              detail: 'The requester raises it, and can edit or cancel it.',
            },
            {
              id: 'submitted',
              title: 'Submitted',
              detail: 'It waits for a manager of the requester’s department.',
            },
            {
              id: 'manager',
              title: 'Manager approved',
              detail: `Only when the total is above ${limit}: it then waits for finance.`,
            },
            {
              id: 'approved',
              title: 'Approved',
              detail: 'Ready for a purchase order.',
            },
            {
              id: 'rejected',
              title: 'Rejected (at either step)',
              detail:
                'It goes back to the requester with the reason. They edit it and resubmit it, and it starts again with the manager.',
              upcoming: true,
            },
          ]}
        />
      </section>

      <section aria-labelledby="roles-heading" className="space-y-3">
        <h3 id="roles-heading" className="font-medium">
          Who can do what
        </h3>
        <dl className="divide-y divide-slate-100 text-sm">
          {ROLE_RIGHTS.map(({ role, can }) => (
            <div key={role} className="grid grid-cols-[8rem_1fr] gap-3 py-2">
              <dt className="font-medium">{ROLE_LABELS[role]}</dt>
              <dd className="text-slate-600">{can}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-slate-600">
          Nobody approves their own requisition, admins included. A rejection needs a reason; an
          approval comment is optional.
        </p>
      </section>

      <section aria-labelledby="approvers-heading" className="space-y-3">
        <h3 id="approvers-heading" className="font-medium">
          Who approves for each department
        </h3>
        <ApproversByDepartment users={users} />
        <p className="text-sm text-slate-600">
          Switch to any of them with “Acting as” in the header to try their inbox.
        </p>
      </section>
    </>
  );
}
