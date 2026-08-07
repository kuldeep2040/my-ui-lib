import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch } from './Switch';

/*
 * Deliberately short, and mostly not a re-run of Checkbox's file: the shared
 * label/description wiring is `useFieldA11y`, already covered there. What is
 * specific here is the role, and the fact that the checked state must come from
 * the native input rather than from an attribute we wrote ourselves.
 *
 * Not covered on purpose: the size and label-position classes (utils/variants.ts
 * is tested once), and the thumb's travel — that is pure CSS, and jsdom renders
 * none of it, so a green test would say nothing about which way the thumb sat.
 */

describe('Switch', () => {
  it('is a switch to assistive tech, with the state left to the native input', () => {
    render(<Switch label="Airplane mode" defaultChecked />);
    const control = screen.getByRole('switch', { name: 'Airplane mode' });

    // The reason this is test #1: the checked state is derived by the browser
    // from the input's own property. A hand-written aria-checked would be a
    // second source of truth, free to contradict the real one.
    expect(control).not.toHaveAttribute('aria-checked');
    expect(control).toBeChecked();
  });

  it('is toggled by clicking its label text', async () => {
    render(<Switch label="Wi-Fi" />);
    // Found by accessible name: proves the wrapping <label> names the control
    // and that the decorative track stays out of the name.
    const control = screen.getByRole('switch', { name: 'Wi-Fi' });

    await userEvent.click(screen.getByText('Wi-Fi'));
    expect(control).toBeChecked();
  });

  it('an error marks the switch invalid and describes it', () => {
    render(<Switch label="Sync" error="Not available offline" />);
    const control = screen.getByRole('switch');

    expect(control).toHaveAttribute('aria-invalid', 'true');
    // Wired to the element carrying role="switch", not to the wrapper.
    expect(control).toHaveAccessibleDescription('Not available offline');
  });

  it('does not toggle while disabled', async () => {
    const onChange = vi.fn();
    render(<Switch label="Locked" disabled onChange={onChange} />);

    await userEvent.click(screen.getByText('Locked'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  it('stays controlled when `checked` is supplied', async () => {
    const onChange = vi.fn();
    render(<Switch label="Controlled" checked={false} onChange={onChange} />);
    const control = screen.getByRole('switch');

    await userEvent.click(control);
    // The parent owns the value: the event fires but the switch must not move on
    // its own, or a controlled consumer briefly renders a lie.
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(control).not.toBeChecked();
  });
});
