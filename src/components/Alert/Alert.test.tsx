import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Alert } from './Alert';

/*
 * All four cover ARIA wiring that nothing else validates: the role a `live`
 * value resolves to, and what actually reaches assistive tech given that the
 * severity glyph is aria-hidden.
 *
 * Not covered on purpose: the severity/variant/size classes (utils/variants.ts
 * is tested once, and asserting class strings here would restate the source),
 * and the tint itself — jsdom loads no CSS, so a green pass would say nothing
 * about whether a success alert looks green.
 */

describe('Alert', () => {
  it('resolves `live` to the role carrying that urgency, and to none by default', () => {
    const { rerender } = render(<Alert live="assertive">Saved</Alert>);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(<Alert live="polite">Saved</Alert>);
    expect(screen.getByRole('status')).toBeInTheDocument();

    // The default is no live region at all, so a banner present at first paint
    // cannot interrupt whatever the user is already having read to them.
    rerender(<Alert>Saved</Alert>);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('speaks the severity, since the glyph conveying it is aria-hidden', () => {
    render(
      <Alert severity="danger" live="assertive">
        Card declined
      </Alert>,
    );
    // Exact text, not just a substring: this also proves the SVG contributes
    // nothing announceable and that the prefix precedes the message.
    expect(screen.getByRole('alert')).toHaveTextContent(
      /^Error: Card declined$/,
    );
  });

  it('drops the spoken prefix for `severityLabel={null}`, not for undefined', () => {
    // `??` in the implementation would make the prefix impossible to turn off,
    // and the failure is silent — the alert still renders, just always prefixed.
    render(
      <Alert severity="warning" severityLabel={null} live="assertive">
        Low disk
      </Alert>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/^Low disk$/);
  });

  it('renders `title` as heading text and never as the tooltip attribute', () => {
    // `title` is a legal attribute on a <div>, so leaking it into the root via
    // `rest` type-checks cleanly and shows up only as a missing heading.
    render(
      <Alert title="Payment failed" live="assertive">
        Try another card
      </Alert>,
    );
    const alert = screen.getByRole('alert');

    expect(alert).not.toHaveAttribute('title');
    expect(alert).toHaveTextContent('Payment failed');
  });

  it('offers a dismiss control only when there is something to call', async () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<Alert>Heads up</Alert>);
    expect(screen.queryByRole('button')).toBeNull();

    rerender(<Alert onDismiss={onDismiss}>Heads up</Alert>);
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
