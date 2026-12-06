import { RECORD_STATUS_LABELS, type RecordStatus } from '@procurement/shared';
import { Badge } from '@/components/ui/badge';

/** Active/Inactive pill for master data (vendors, items). */
export function RecordStatusBadge({ status }: { status: RecordStatus }) {
  return (
    <Badge tone={status === 'ACTIVE' ? 'green' : 'slate'}>{RECORD_STATUS_LABELS[status]}</Badge>
  );
}
