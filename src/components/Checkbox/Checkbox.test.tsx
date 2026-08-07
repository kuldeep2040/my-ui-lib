import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Checkbox } from './Checkbox';

/*
 * Deliberately short. These cover the things that can break WITHOUT anything
 * else complaining: DOM properties TypeScript cannot see, id wiring nothing
 * validates, and the click target being the label rather than the box.
 *
 * Not covered on purpose: which classes the size variants emit (the `variants`
 * helper is tested once in utils/variants.test.ts, and asserting class strings
 * here would only restate the component's source), and the visual state itself,
 * which is pure CSS and invisible to jsdom.
 */

describe('Checkbox', () => {
  it('sets and clears indeterminate, which exists only as a DOM property', () => {
    // The reason this is test #1: there is no `indeterminate` HTML attribute,
    // so nothing but a live assertion catches the effect regressing.
    const { rerender } = render(<Checkbox label="Parent" indeterminate />);
    const box = screen.getByRole('checkbox') as HTMLInputElement;
    expect(box.indeterminate).toBe(true);

    rerender(<Checkbox label="Parent" indeterminate={false} />);
    expect(box.indeterminate).toBe(false);
  });

  it('is toggled by clicking its label text', async () => {
    render(<Checkbox label="Accept terms" />);
    // Found by accessible name: proves the wrapping <label> names the control
    // and that the decorative box span stays out of the name.
    const box = screen.getByRole('checkbox', { name: 'Accept terms' });

    await userEvent.click(screen.getByText('Accept terms'));
    expect(box).toBeChecked();
  });

  it('describes itself with both the description and the error', () => {
    render(
      <Checkbox label="Ship it" description="Sends today" error="Pick one" />,
    );
    const box = screen.getByRole('checkbox');

    const describedBy = box.getAttribute('aria-describedby') ?? '';
    const ids = describedBy.split(' ').filter(Boolean);
    expect(ids).toHaveLength(2);

    const texts = ids.map((id) => document.getElementById(id)?.textContent);
    expect(texts).toEqual(['Sends today', 'Pick one']);

    // Both must follow the control in document order. Field renders a
    // description ABOVE its children, which is right for Input but would put
    // this one before the label it describes — so Checkbox renders its own.
    for (const id of ids) {
      const position = box.compareDocumentPosition(
        document.getElementById(id)!,
      );
      expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('an error marks the control invalid without needing the invalid prop', () => {
    render(<Checkbox label="Ship it" error="Pick one" />);
    expect(screen.getByRole('checkbox')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('does not toggle while disabled', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Locked" disabled onChange={onChange} />);

    await userEvent.click(screen.getByText('Locked'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('stays controlled when `checked` is supplied', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Controlled" checked={false} onChange={onChange} />);
    const box = screen.getByRole('checkbox');

    await userEvent.click(box);
    // The parent owns the value: the event fires but the box must not move on
    // its own, or a controlled consumer briefly renders a lie.
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(box).not.toBeChecked();
  });

  it('forwards a ref to the input, not to the wrapper', () => {
    const ref = { current: null as HTMLInputElement | null };
    render(<Checkbox label="Focus me" ref={ref} />);

    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    ref.current?.focus();
    expect(screen.getByRole('checkbox')).toHaveFocus();
  });
});
