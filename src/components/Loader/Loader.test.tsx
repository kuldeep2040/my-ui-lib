import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { Loader } from './Loader';

/*
 * A loader is almost entirely CSS, and jsdom renders none of it — so nothing
 * here goes near the three shapes, their keyframes or the reduced-motion
 * fallback. What is left, and what these cover, is the part that has no visual
 * tell at all: whether the thing has a name in the accessibility tree, whether
 * it announces once or twice, and the delay.
 */

// Restored explicitly rather than left to the test that set them. Vitest runs
// with `isolate: false`, so files in a worker share module state and fake timers
// left installed here would hang an unrelated file later in the same worker.
afterEach(() => {
  vi.useRealTimers();
});

describe('Loader', () => {
  it('puts the label inside the live region, and nothing else', () => {
    render(<Loader />);

    /*
     * Asserted as content rather than as an accessible name, because that is
     * what a live region is read from: the `status` role takes a name from the
     * author only, so `toHaveAccessibleName` here is empty by design.
     *
     * Anchored at both ends, which is the part that earns the test — it proves
     * the indicator contributes no text of its own to what gets announced.
     */
    expect(screen.getByRole('status')).toHaveTextContent(/^Loading…$/);
  });

  it('announces the label once when it is visible, not twice', () => {
    render(<Loader showLabel label="Saving" />);

    // Rendering the visible text plus an sr-only copy would read as
    // "Saving Saving" — a failure that is inaudible unless you actually listen.
    expect(screen.getByRole('status')).toHaveTextContent(/^Saving$/);
    expect(screen.getAllByText('Saving')).toHaveLength(1);
  });

  it('leaves the accessibility tree entirely when decorative', () => {
    render(<Loader decorative label="Loading" />);

    // For a button that already says "Saving…" — two announcements of one state
    // is worse than one.
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('Loading')).toBeNull();
  });

  it('renders nothing until `delayMs` has elapsed', () => {
    vi.useFakeTimers();
    render(<Loader delayMs={300} />);

    // The point of the prop: work that finishes inside the delay never shows a
    // spinner, so a fast response doesn't flash one.
    expect(screen.queryByRole('status')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
