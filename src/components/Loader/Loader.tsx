import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';

/**
 * Loader — an indeterminate progress indicator, in three shapes.
 *
 * Indeterminate only. A loader that knows its percentage is a different control
 * with different semantics (`role="progressbar"` plus `aria-valuenow`), and
 * bolting a `value` prop onto this one would mean a component that silently
 * switches ARIA roles depending on which props you passed.
 *
 * ── How it announces ────────────────────────────────────────────────────────
 * The graphic is `aria-hidden` and `label` is rendered as text inside a
 * `role="status"` wrapper — a polite live region, which is right here in a way it
 * is not for Alert: a loader is inserted *because* something started, so there is
 * a change to announce, and polite means it waits its turn rather than cutting
 * off whatever is being read.
 *
 * Note what that text is: the region's *content*, not its accessible name. The
 * `status` role takes a name from the author only, never from content, so
 * `toHaveAccessibleName` on one of these is empty by design — a live region is
 * announced by what is inside it. Adding `aria-label` as well would give screen
 * readers both a name and identical content to read, hence "Loading… Loading…".
 *
 * Three things this deliberately does not do:
 *
 *  - It does not set `aria-busy` on itself. That attribute belongs on the region
 *    whose content is being replaced, marking *that* as stale — on the loader it
 *    only says the spinner is busy drawing itself. Put it on your container.
 *  - It does not try to make announcement reliable on its own. A live region
 *    inserted into the DOM is announced inconsistently across screen readers; a
 *    container that is always mounted and swaps its children is the robust
 *    pattern. Use `decorative` here when you have one.
 */

const loaderClass = variants({
  base: 'uilib-loader',
  variants: {
    variant: {
      spinner: 'uilib-loader--spinner',
      dots: 'uilib-loader--dots',
      bar: 'uilib-loader--bar',
    },
    size: {
      sm: 'uilib-loader--sm',
      md: 'uilib-loader--md',
      lg: 'uilib-loader--lg',
    },
    tone: {
      primary: 'uilib-loader--primary',
      current: 'uilib-loader--current',
      muted: 'uilib-loader--muted',
    },
    overlay: { true: 'uilib-loader--overlay' },
    labelled: { true: 'uilib-loader--labelled' },
  },
  defaults: { variant: 'spinner', size: 'md', tone: 'primary' },
});

export type LoaderVariant = 'spinner' | 'dots' | 'bar';
export type LoaderSize = 'sm' | 'md' | 'lg';
export type LoaderTone = 'primary' | 'current' | 'muted';

export interface LoaderOwnProps {
  /** Which shape to draw. */
  variant?: LoaderVariant;
  /** Indicator and label size. */
  size?: LoaderSize;
  /**
   * Colour source. `current` inherits `currentColor`, which is what you want
   * inside a Button — the spinner then matches whatever variant the button is.
   */
  tone?: LoaderTone;
  /** The text announced by the live region, and shown when `showLabel` is set. */
  label?: React.ReactNode;
  /** Render the label as visible text instead of only for screen readers. */
  showLabel?: boolean;
  /**
   * Drop out of the accessibility tree entirely: no role, no name.
   *
   * For when the loading state is already announced by something else — a button
   * whose text reads "Saving…", or a container carrying `aria-busy`. Two things
   * announcing one state is worse than one.
   */
  decorative?: boolean;
  /**
   * Cover the nearest positioned ancestor with a scrim and centre the indicator.
   *
   * Requires that ancestor to establish a containing block (`position: relative`
   * or similar) — this library has no portal, so an overlay with no positioned
   * parent will size itself against the page instead.
   */
  overlay?: boolean;
  /**
   * Render nothing until this many milliseconds have passed.
   *
   * A spinner that appears and vanishes inside 100ms reads as a glitch, so for
   * work that is usually fast this is how you avoid the flash. Note that the
   * request still starts immediately; only the indicator waits.
   */
  delayMs?: number;
}

/**
 * Two native attributes are omitted, because ours mean something narrower and an
 * interface cannot narrow a member it inherits:
 *
 *  - `role`     — derived from `decorative`, so the role and the name it needs
 *                 can never disagree.
 *  - `children` — the loader draws itself; anything nested inside would sit
 *                 inside a live region and be announced as part of it.
 */
export interface LoaderProps
  extends
    LoaderOwnProps,
    Omit<React.HTMLAttributes<HTMLSpanElement>, 'role' | 'children'> {}

export const Loader = React.forwardRef<HTMLSpanElement, LoaderProps>(
  function Loader(
    {
      variant = 'spinner',
      size,
      tone,
      label = 'Loading…',
      showLabel,
      decorative,
      overlay,
      delayMs = 0,
      className,
      ...rest
    },
    ref,
  ) {
    /*
     * Start hidden only when there is a delay to wait out. Initialising to
     * `true` in the no-delay case matters: it keeps the common path a single
     * render, rather than mounting empty and flipping on an effect.
     */
    const [elapsed, setElapsed] = React.useState(delayMs <= 0);

    React.useEffect(() => {
      if (delayMs <= 0) {
        setElapsed(true);
        return;
      }
      setElapsed(false);
      const timer = setTimeout(() => setElapsed(true), delayMs);
      return () => clearTimeout(timer);
    }, [delayMs]);

    if (!elapsed) return null;

    const classes = loaderClass({
      variant,
      size,
      tone,
      overlay,
      // Drives the gap and, for the bar, the stacked layout — set only when
      // there is visible text, so an unlabelled loader has no stray spacing.
      labelled: Boolean(showLabel),
      className,
    });

    /*
     * The indicator's inner markup is the only thing that differs between the
     * three shapes; the wrapper, the sizing and the tone are shared. The spinner
     * needs no children at all — it is drawn with a border and a rotation, so
     * there is nothing to nest inside it.
     */
    const indicator = (
      <span className="uilib-loader__indicator" aria-hidden="true">
        {variant === 'dots' && (
          <>
            <span className="uilib-loader__dot" />
            <span className="uilib-loader__dot" />
            <span className="uilib-loader__dot" />
          </>
        )}
        {variant === 'bar' && <span className="uilib-loader__fill" />}
      </span>
    );

    /*
     * A <span>, not a <div>: a loader belongs inside buttons and paragraphs, and
     * a <div> inside a <p> is invalid HTML that the parser silently reparents —
     * moving the loader out of the element it was written in.
     */
    if (decorative) {
      return (
        <span ref={ref} className={classes} aria-hidden="true" {...rest}>
          {indicator}
        </span>
      );
    }

    return (
      <span ref={ref} className={classes} role="status" {...rest}>
        {indicator}
        {/*
          Exactly one copy of the label, ever. Rendering the visible text and an
          sr-only clone would name the region twice, and a screen reader would
          read "Loading… Loading…".
        */}
        <span className={showLabel ? 'uilib-loader__label' : 'uilib-sr-only'}>
          {label}
        </span>
      </span>
    );
  },
);

/**
 * A convenience wrapper for the overlay case, where the parent must establish a
 * containing block for the loader to cover. Saves consumers from discovering the
 * `position: relative` requirement the hard way.
 */
export type LoaderOverlayProps = React.HTMLAttributes<HTMLDivElement>;

export const LoaderOverlay = React.forwardRef<
  HTMLDivElement,
  LoaderOverlayProps
>(function LoaderOverlay({ className, ...rest }, ref) {
  return (
    <div ref={ref} className={cx('uilib-loader-host', className)} {...rest} />
  );
});
