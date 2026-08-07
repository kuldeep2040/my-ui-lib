import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Radio } from './Radio';
import { RadioGroup } from './RadioGroup';

/*
 * Deliberately short, per CLAUDE.md. Everything here is group↔radio wiring —
 * the part with no type-level or lint-level safety net, where a mistake shows up
 * only as a control that quietly refuses to select.
 *
 * Not covered on purpose: arrow-key navigation between options (that is the
 * browser's own behaviour for same-`name` radios, not ours to test, and jsdom
 * does not implement it), size-variant classes, and anything visual.
 */

describe('Radio in a group', () => {
  it('gives every option one shared name, so the browser groups them', () => {
    render(
      <RadioGroup label="Plan">
        <Radio value="free" label="Free" />
        <Radio value="pro" label="Pro" />
      </RadioGroup>,
    );

    const [free, pro] = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(free.name).toBeTruthy();
    expect(free.name).toBe(pro.name);
  });

  it('selects by value and reports the new value to onChange', async () => {
    const onChange = vi.fn();
    render(
      <RadioGroup label="Plan" defaultValue="free" onChange={onChange}>
        <Radio value="free" label="Free" />
        <Radio value="pro" label="Pro" />
      </RadioGroup>,
    );

    expect(screen.getByRole('radio', { name: 'Free' })).toBeChecked();

    await userEvent.click(screen.getByText('Pro'));

    expect(screen.getByRole('radio', { name: 'Pro' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Free' })).not.toBeChecked();
    // Value first, event second — the signature callers actually use.
    expect(onChange).toHaveBeenCalledWith('pro', expect.anything());
  });

  it('a controlled group does not move on its own', async () => {
    const onChange = vi.fn();
    render(
      <RadioGroup label="Plan" value="free" onChange={onChange}>
        <Radio value="free" label="Free" />
        <Radio value="pro" label="Pro" />
      </RadioGroup>,
    );

    await userEvent.click(screen.getByText('Pro'));

    expect(onChange).toHaveBeenCalledWith('pro', expect.anything());
    // The parent owns the value, so the selection must not follow the click.
    expect(screen.getByRole('radio', { name: 'Pro' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Free' })).toBeChecked();
  });

  it('reaches radios nested below the immediate children', async () => {
    // The reason this component uses context rather than cloning children: a
    // consumer wrapping options in layout markup must not break the group.
    render(
      <RadioGroup label="Plan">
        <div>
          <span>
            <Radio value="pro" label="Pro" />
          </span>
        </div>
      </RadioGroup>,
    );

    await userEvent.click(screen.getByText('Pro'));
    expect(screen.getByRole('radio', { name: 'Pro' })).toBeChecked();
  });

  it('a disabled group disables every option', () => {
    render(
      <RadioGroup label="Plan" disabled>
        <Radio value="free" label="Free" />
        <Radio value="pro" label="Pro" />
      </RadioGroup>,
    );

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toBeDisabled();
    }
  });

  it('names and describes the group itself, not just the options', () => {
    render(
      <RadioGroup label="Plan" description="Change any time" error="Pick one">
        <Radio value="free" label="Free" />
      </RadioGroup>,
    );

    const group = screen.getByRole('radiogroup', { name: /Plan/ });
    expect(group).toHaveAttribute('aria-invalid', 'true');

    const ids = (group.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean);
    const texts = ids.map((id) => document.getElementById(id)?.textContent);
    expect(texts).toEqual(['Change any time', 'Pick one']);
  });
});

describe('Radio on its own', () => {
  it('stays uncontrolled outside a group', async () => {
    render(<Radio name="solo" value="one" label="One" />);
    const radio = screen.getByRole('radio', { name: 'One' });

    await userEvent.click(radio);
    // No group means no external owner, so the DOM keeps the state itself.
    expect(radio).toBeChecked();
  });
});
