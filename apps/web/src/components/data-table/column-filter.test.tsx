import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ColumnFilter } from './column-filter';

const OPTIONS = ['RED', 'GREEN', 'BLUE'] as const;
const LABELS = { RED: 'Red', GREEN: 'Green', BLUE: 'Blue' };

function renderFilter(value: ('RED' | 'GREEN' | 'BLUE')[] | undefined) {
  const onChange = vi.fn();
  render(
    <ColumnFilter
      label="Colour"
      options={OPTIONS}
      labels={LABELS}
      value={value}
      onChange={onChange}
    />,
  );
  return onChange;
}

describe('ColumnFilter', () => {
  it('ticks options in their listed order and says how many are on', async () => {
    const onChange = renderFilter(['BLUE']);

    await userEvent.click(screen.getByRole('button', { name: 'Filter Colour, 1 selected' }));
    expect(screen.getByRole('group', { name: 'Filter colour' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Blue' })).toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Red' }));

    expect(onChange).toHaveBeenLastCalledWith(['RED', 'BLUE']);
  });

  it('unticks and clears', async () => {
    const onChange = renderFilter(['RED', 'BLUE']);
    await userEvent.click(screen.getByRole('button', { name: /Filter Colour/ }));

    await userEvent.click(screen.getByRole('checkbox', { name: 'Red' }));
    expect(onChange).toHaveBeenLastCalledWith(['BLUE']);
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('closes with Escape', async () => {
    renderFilter(undefined);
    await userEvent.click(screen.getByRole('button', { name: 'Filter Colour' }));

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
