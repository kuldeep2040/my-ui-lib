import React from 'react';
import { variants } from '../../utils/variants';

/*
 * Alert — a static banner by default, a live region only when asked.
 *
 * The name invites `role="alert"` on every instance, and that is the wrong
 * default twice over:
 *
 *   1. `role="alert"` is an assertive live region. It interrupts whatever the
 *      screen reader is currently saying. Correct for "your card was declined"
 *      arriving after a submit; hostile for a banner that is simply part of the
 *      page.
 *   2. A live region only announces content that changes *after* it is in the
 *      DOM. An alert rendered on first paint typically announces nothing at
 *      all — so the role buys nothing and costs the interruption.
 *
 * Hence `live` defaults to `'off'`: a plain container whose text is read in
 * document order. Opt in with `live="polite"` (role=status) or
 * `live="assertive"` (role=alert) for alerts that appear in response to an
 * action, and keep the element mounted across the change so the region exists
 * before the text lands in it.
 */

const alertClass = variants({
  base: 'uilib-alert',
  variants: {
    severity: {
      info: 'uilib-alert--info',
      success: 'uilib-alert--success',
      warning: 'uilib-alert--warning',
      danger: 'uilib-alert--danger',
    },
    variant: {
      subtle: 'uilib-alert--subtle',
      outline: 'uilib-alert--outline',
    },
    size: {
      sm: 'uilib-alert--sm',
      md: 'uilib-alert--md',
    },
  },
  // `severity` has no default here on purpose — it is defaulted in the function
  // signature instead, because JS needs its value to pick the icon and the
  // screen-reader prefix. Declaring it in both places would be two sources of
  // truth for one default.
  defaults: { variant: 'subtle', size: 'md' },
});

export type AlertSeverity = 'info' | 'success' | 'warning' | 'danger';
export type AlertVariant = 'subtle' | 'outline';
export type AlertSize = 'sm' | 'md';
export type AlertLive = 'off' | 'polite' | 'assertive';

const LIVE_ROLE = {
  off: undefined,
  polite: 'status',
  assertive: 'alert',
} as const;

/*
 * Read before the alert's own text, visually hidden. The icon is the only thing
 * that distinguishes a warning from an error on screen, and it is decorative —
 * without this prefix the severity simply does not reach assistive tech.
 */
const SEVERITY_LABELS: Record<AlertSeverity, string> = {
  info: 'Information',
  success: 'Success',
  warning: 'Warning',
  danger: 'Error',
};

/* Stroke-only glyphs so they inherit `currentColor` and the accent tint. */
const DEFAULT_ICONS: Record<AlertSeverity, React.ReactNode> = {
  info: (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <circle cx="8" cy="8" r="6.25" />
        <path d="M8 7.4v3.6" />
        {/* A zero-length round-capped segment renders as a dot. */}
        <path d="M8 5h.01" />
      </g>
    </svg>
  ),
  success: (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="8" cy="8" r="6.25" />
        <path d="M5.4 8.3l2 2 3.3-3.9" />
      </g>
    </svg>
  ),
  warning: (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8 2.3L1.5 13.4h13z" />
        <path d="M8 6.3v3.1" />
        <path d="M8 11.5h.01" />
      </g>
    </svg>
  ),
  danger: (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <circle cx="8" cy="8" r="6.25" />
        <path d="M5.9 5.9l4.2 4.2M10.1 5.9l-4.2 4.2" />
      </g>
    </svg>
  ),
};

export interface AlertOwnProps {
  /** Which status this reports. Drives the tint, the icon and the spoken prefix. */
  severity?: AlertSeverity;
  /** Tinted panel, or transparent with a coloured edge. */
  variant?: AlertVariant;
  /** Padding and text size. */
  size?: AlertSize;
  /** Bold first line above the message. */
  title?: React.ReactNode;
  /** Replace the default severity glyph. Decorative either way — see `severityLabel`. */
  icon?: React.ReactNode;
  /** Drop the glyph entirely. */
  hideIcon?: boolean;
  /**
   * Show a ✕ and call this when it is pressed. As with Modal's `onClose`, the
   * alert does not hide itself — the consumer owns that state, so there is never
   * a second source of truth about whether it is showing.
   */
  onDismiss?: () => void;
  /** Accessible name for the ✕. */
  dismissLabel?: string;
  /** Buttons or links, laid out in a row beneath the message. */
  actions?: React.ReactNode;
  /**
   * Announce changes to this alert's content. Leave `'off'` for banners that are
   * part of the page — see the note at the top of this file.
   */
  live?: AlertLive;
  /**
   * The visually hidden prefix, e.g. `'Error: '`. Defaults per severity; pass
   * `null` when the surrounding copy already says which kind of alert this is
   * and the prefix would only be repetition.
   */
  severityLabel?: string | null;
}

/**
 * Two native attributes are omitted, because ours mean something narrower and an
 * interface cannot narrow a member it inherits:
 *
 *  - `title` — on a `<div>` this is the tooltip string; ours is the rendered
 *              heading and accepts arbitrary nodes.
 *  - `role`  — derived from `live`, so that the role and the urgency it implies
 *              can never disagree.
 */
export interface AlertProps
  extends
    AlertOwnProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'title' | 'role'> {}

export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  function Alert(
    {
      severity = 'info',
      variant,
      size,
      title,
      icon,
      hideIcon,
      onDismiss,
      dismissLabel = 'Dismiss',
      actions,
      live = 'off',
      severityLabel,
      className,
      children,
      ...rest
    },
    ref,
  ) {
    const glyph = hideIcon ? null : (icon ?? DEFAULT_ICONS[severity]);

    // `undefined` means "not supplied, use the default"; `null` means "suppress".
    // `??` would collapse the two and make the prefix impossible to turn off.
    const prefix =
      severityLabel === undefined ? SEVERITY_LABELS[severity] : severityLabel;

    return (
      <div
        ref={ref}
        className={alertClass({ severity, variant, size, className })}
        role={LIVE_ROLE[live]}
        {...rest}
      >
        {glyph != null && (
          // aria-hidden: the glyph duplicates what `prefix` already says, and
          // an SVG left announceable reads as an unnamed graphic.
          <span className="uilib-alert__icon" aria-hidden="true">
            {glyph}
          </span>
        )}

        <div className="uilib-alert__content">
          {prefix ? (
            <span className="uilib-sr-only">{`${prefix}: `}</span>
          ) : null}

          {/*
            A <div>, not an <h2>. The right heading level depends on the outline
            of the page the alert is dropped into, which a library cannot know,
            and a wrong level corrupts heading navigation more thoroughly than
            no heading does. Pass a real heading as `title` where the level is
            known.
          */}
          {title != null && <div className="uilib-alert__title">{title}</div>}

          {children}

          {actions != null && (
            <div className="uilib-alert__actions">{actions}</div>
          )}
        </div>

        {onDismiss && (
          <button
            type="button"
            // Same reasoning as Button: an omitted type submits inside a form.
            className="uilib-alert__dismiss"
            aria-label={dismissLabel}
            onClick={onDismiss}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M3.5 3.5l7 7M10.5 3.5l-7 7"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </button>
        )}
      </div>
    );
  },
);
