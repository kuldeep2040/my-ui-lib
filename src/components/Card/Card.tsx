import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';

const cardClass = variants({
  base: 'uilib-card',
  variants: {
    variant: {
      outlined: 'uilib-card--outlined',
      elevated: 'uilib-card--elevated',
      filled: 'uilib-card--filled',
    },
    padding: {
      none: 'uilib-card--pad-none',
      sm: 'uilib-card--pad-sm',
      md: 'uilib-card--pad-md',
      lg: 'uilib-card--pad-lg',
    },
    radius: {
      none: 'uilib-card--radius-none',
      sm: 'uilib-card--radius-sm',
      md: 'uilib-card--radius-md',
      lg: 'uilib-card--radius-lg',
    },
    interactive: { true: 'uilib-card--interactive' },
    divided: { true: 'uilib-card--divided' },
    fullWidth: { true: 'uilib-card--block' },
    clip: { true: 'uilib-card--clip' },
  },
  defaults: { variant: 'outlined', padding: 'md', radius: 'lg' },
});

export type CardVariant = 'outlined' | 'elevated' | 'filled';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';
export type CardRadius = 'none' | 'sm' | 'md' | 'lg';

/* ── Sections ──────────────────────────────────────────────────────────────
 * Optional building blocks. Using any of them switches the Card's own padding
 * off, because each section brings its own — see `hasSections` below.
 */

export type CardSectionProps = React.HTMLAttributes<HTMLDivElement>;

export const CardHeader = React.forwardRef<HTMLDivElement, CardSectionProps>(
  function CardHeader({ className, ...rest }, ref) {
    return (
      <div
        ref={ref}
        className={cx('uilib-card__header', className)}
        {...rest}
      />
    );
  },
);

export const CardBody = React.forwardRef<HTMLDivElement, CardSectionProps>(
  function CardBody({ className, ...rest }, ref) {
    return (
      <div ref={ref} className={cx('uilib-card__body', className)} {...rest} />
    );
  },
);

export const CardFooter = React.forwardRef<HTMLDivElement, CardSectionProps>(
  function CardFooter({ className, ...rest }, ref) {
    return (
      <div
        ref={ref}
        className={cx('uilib-card__footer', className)}
        {...rest}
      />
    );
  },
);

/**
 * Media bleeds to the card's edges. Put an `<img style={{width:'100%'}}>` inside;
 * the corner rounding is handled by CSS depending on whether it is first or last.
 */
export const CardMedia = React.forwardRef<HTMLDivElement, CardSectionProps>(
  function CardMedia({ className, ...rest }, ref) {
    return (
      <div ref={ref} className={cx('uilib-card__media', className)} {...rest} />
    );
  },
);

const SECTION_TYPES: readonly unknown[] = [
  CardHeader,
  CardBody,
  CardFooter,
  CardMedia,
];

/* ── Card ──────────────────────────────────────────────────────────────────*/

export interface CardOwnProps {
  /** Border, shadow, or tinted background. */
  variant?: CardVariant;
  /** Inner spacing. Ignored — and forced to `none` — when sections are used. */
  padding?: CardPadding;
  /** Corner rounding. */
  radius?: CardRadius;
  /** Convenience heading. Renders a header section. */
  title?: React.ReactNode;
  /** Draw separators between sections. */
  divided?: boolean;
  /** Stretch to fill the container's width. */
  fullWidth?: boolean;
  /** Renders the whole card as a link. */
  href?: string;
  /** Where a link card opens. */
  target?: string;
  /**
   * Make the whole card one clickable control. Renders a `<button>` unless
   * `href` is given. See the warning in the docs about nesting other
   * interactive elements inside.
   */
  interactive?: boolean;
  /** Button mode only. */
  disabled?: boolean;
}

/**
 * `title` is omitted from the native attributes deliberately. On a `<div>` the DOM
 * `title` is the tooltip string, but here it is the card's rendered heading and
 * accepts arbitrary nodes.
 */
export interface CardProps
  extends CardOwnProps, Omit<React.HTMLAttributes<HTMLElement>, 'title'> {}

/**
 * Ref is typed as `HTMLElement` because the rendered tag varies — `div`, `a`, or
 * `button` depending on `href` / `interactive`.
 */
export const CardRoot = React.forwardRef<HTMLElement, CardProps>(function Card(
  {
    variant,
    padding,
    radius,
    title,
    divided,
    fullWidth,
    href,
    target,
    interactive,
    disabled,
    className,
    children,
    ...rest
  },
  ref,
) {
  /*
   * Detect section children so the Card can drop its own padding.
   *
   * Without this you get double padding the moment anyone composes sections, and
   * the alternative — telling people to remember `padding="none"` — is a footgun.
   * Done in React rather than with CSS `:has()`, which would raise the library's
   * browser floor for something purely cosmetic.
   */
  const childArray = React.Children.toArray(children);

  const hasSections =
    title != null ||
    childArray.some(
      (child) =>
        React.isValidElement(child) && SECTION_TYPES.includes(child.type),
    );

  /*
   * Only clip overflow when there is actually media to clip.
   *
   * Media must be cut to the card's rounded corners, which needs
   * `overflow: hidden`. But clipping unconditionally would also cut off any
   * popover opened inside the card — an Autocomplete in a card-shaped form is
   * far too common to break for the sake of a corner. So the clip is applied
   * only when a Card.Media child is present.
   */
  const hasMedia = childArray.some(
    (child) => React.isValidElement(child) && child.type === CardMedia,
  );

  const isLink = href != null;
  const isButton = !isLink && Boolean(interactive);
  const clickable = isLink || isButton;

  const classes = cardClass({
    variant,
    padding: hasSections ? 'none' : padding,
    radius,
    interactive: clickable,
    divided,
    fullWidth,
    clip: hasMedia,
    className,
  });

  const content = (
    <>
      {title != null && (
        <div className="uilib-card__header">
          <h2 className="uilib-card__title">{title}</h2>
        </div>
      )}
      {/* Loose children are wrapped only in "sections mode", so that a plain
          <Card>text</Card> keeps the Card's own padding and nothing else. */}
      {title != null ? (
        <div className="uilib-card__body">{children}</div>
      ) : (
        children
      )}
    </>
  );

  if (isLink) {
    return (
      <a
        ref={ref as React.Ref<HTMLAnchorElement>}
        className={classes}
        href={href}
        target={target}
        rel={target === '_blank' ? 'noreferrer noopener' : undefined}
        {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
      >
        {content}
      </a>
    );
  }

  if (isButton) {
    return (
      <button
        ref={ref as React.Ref<HTMLButtonElement>}
        // Same reasoning as Button: an omitted type submits inside a form.
        type="button"
        className={classes}
        disabled={disabled}
        {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {content}
      </button>
    );
  }

  return (
    <div ref={ref as React.Ref<HTMLDivElement>} className={classes} {...rest}>
      {content}
    </div>
  );
});

export const Card = Object.assign(CardRoot, {
  Media: CardMedia,
  Header: CardHeader,
  Body: CardBody,
  Footer: CardFooter,
});
