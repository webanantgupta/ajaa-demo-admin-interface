import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Input } from './input';

describe('Input with a rule', () => {
  it('sanitises what is typed before the form sees it', () => {
    const onChange = vi.fn();
    render(<Input aria-label="phone" rule={{ kind: 'phone', max: 15 } as never} onChange={onChange} />);
    const el = screen.getByLabelText('phone') as HTMLInputElement;
    fireEvent.change(el, { target: { value: '98ab76-5' } });
    expect(el.value).toBe('9876-5');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('applies the rule max as maxLength unless one is given', () => {
    render(<Input aria-label="a" rule={{ kind: 'text', max: 5 } as never} />);
    expect(screen.getByLabelText('a')).toHaveAttribute('maxlength', '5');
  });

  it('passes values through untouched without a rule', () => {
    render(<Input aria-label="free" />);
    const el = screen.getByLabelText('free') as HTMLInputElement;
    fireEvent.change(el, { target: { value: '<b>x' } });
    expect(el.value).toBe('<b>x');
  });
});
