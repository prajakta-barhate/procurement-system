import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Shown above a list while any column filter is on; removes them all at once. */
export function ClearFiltersButton({ onClear }: { onClear: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClear}>
      <X aria-hidden className="size-4" />
      Clear filters
    </Button>
  );
}
