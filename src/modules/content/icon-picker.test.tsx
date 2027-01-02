import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FieldEditor } from './field-editor';

it('chooses an icon, and Automatic clears it on an optional field', () => {
  const onChange = vi.fn();
  render(<FieldEditor field={{ kind: 'icon', key: 'icon', label: 'Icon', required: false }} value="pool" onChange={onChange} path="content.icon" errors={{}} />);
  expect(screen.getByRole('button', { name: 'Swimming pool' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Gym' }));
  expect(onChange).toHaveBeenLastCalledWith('gym');
  fireEvent.click(screen.getByRole('button', { name: 'Automatic' }));
  expect(onChange).toHaveBeenLastCalledWith(undefined);
});
