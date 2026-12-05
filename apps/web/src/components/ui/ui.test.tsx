import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Alert } from './alert';
import { Badge } from './badge';
import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';

function renderConfirm(confirmVariant?: 'danger' | 'default') {
  render(
    <ConfirmDialog
      open
      onOpenChange={() => undefined}
      title="Approve PR-0001?"
      description="It moves to purchasing."
      confirmLabel="Approve"
      {...(confirmVariant && { confirmVariant })}
      onConfirm={() => undefined}
    />,
  );
  return screen.getByRole('button', { name: 'Approve' });
}

describe('shared UI variants', () => {
  it('announces errors at once and success politely', () => {
    render(
      <>
        <Alert>Could not save</Alert>
        <Alert tone="success">Saved</Alert>
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save');
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });

  it('applies variants and keeps a one-off className', () => {
    render(
      <>
        <Button variant="danger-ghost" className="ml-2">
          Delete
        </Button>
        <Badge tone="green">Active</Badge>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('text-red-700', 'ml-2');
    expect(screen.getByText('Active')).toHaveClass('bg-green-100');
  });

  it('makes the confirm button red by default and brand-coloured on request', () => {
    expect(renderConfirm()).toHaveClass('bg-red-700');
  });

  it('uses the brand colour for non-destructive confirmations', () => {
    expect(renderConfirm('default')).toHaveClass('bg-brand');
  });
});
