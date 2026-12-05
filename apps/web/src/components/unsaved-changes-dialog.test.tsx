import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import { renderPage } from '@/test/render';
import { UnsavedChangesDialog } from './unsaved-changes-dialog';

function Editor() {
  const [text, setText] = useState('');
  const guard = useUnsavedChangesGuard(text !== '');
  const navigate = useNavigate();
  return (
    <>
      <label>
        Note
        <input
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </label>
      <Link to="/elsewhere">Leave</Link>
      <button
        type="button"
        onClick={() =>
          void guard.allowLeavingDuring(async () => {
            await navigate('/elsewhere');
          })
        }
      >
        Save
      </button>
      <UnsavedChangesDialog blocker={guard.blocker} />
    </>
  );
}

function renderEditor() {
  renderPage(<Editor />, { role: 'ADMIN', path: '/edit', route: '/edit' });
}

describe('useUnsavedChangesGuard with UnsavedChangesDialog', () => {
  it('leaves without asking when nothing changed', async () => {
    renderEditor();
    await userEvent.click(screen.getByRole('link', { name: 'Leave' }));
    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
  });

  it('asks before leaving with changes, and Keep editing stays on the page', async () => {
    renderEditor();
    await userEvent.type(screen.getByLabelText('Note'), 'draft');
    await userEvent.click(screen.getByRole('link', { name: 'Leave' }));

    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Discard unsaved changes?');
    await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Note')).toHaveValue('draft');
  });

  it('leaves when the user discards the changes', async () => {
    renderEditor();
    await userEvent.type(screen.getByLabelText('Note'), 'draft');
    await userEvent.click(screen.getByRole('link', { name: 'Leave' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
  });

  it('does not ask when leaving is part of saving', async () => {
    renderEditor();
    await userEvent.type(screen.getByLabelText('Note'), 'draft');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
  });
});
