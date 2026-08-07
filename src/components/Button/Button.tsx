import React from 'react';
import { variants } from '../../utils/variants';

/**
 * Class mapping for Button. Every legal variant value lives here, so the
 * stylesheet, the classes and the prop types all derive from one declaration.
 */
const buttonClass = variants({
  base: 'uilib-btn',
  variants: {
    variant: {
      primary: 'uilib-btn--primary',
      secondary: 'uilib-btn--secondary',
      ghost: 'uilib-btn--ghost',
      danger: 'uilib-btn--danger',
    },
    size: {
      sm: 'uilib-btn--sm',
      md: 'uilib-btn--md',
      lg: 'uilib-btn--lg',
    },
    fullWidth: {
      true: 'uilib-btn--block',
    },
  },
  defaults: { variant: 'primary', size: 'md' },
});

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Button's own props — the ones this library invented.
 *
 * Kept separate from the native attributes below so the documentation site can
 * generate a props table from exactly these, rather than the ~300 inherited DOM
 * attributes. See docs/src/props/button.ts.
 */
export interface ButtonOwnProps {
  /** Visual emphasis. */
  variant?: ButtonVariant;
  /** Control height and padding. */
  size?: ButtonSize;
  /** Stretch to fill the container's width. */
  fullWidth?: boolean;
}

// We extend the native <button> attributes so users get onClick, disabled,
// type, aria-*, etc. for free — they can use this exactly like a real button.
export interface ButtonProps
  extends ButtonOwnProps, React.ButtonHTMLAttributes<HTMLButtonElement> {}

/**
 * `forwardRef` matters more than it looks: without it, this component cannot be
 * used as a trigger for any popover/tooltip/menu primitive, which is the first
 * thing a growing library needs.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { variant, size, fullWidth, className, children, type, ...rest },
    ref,
  ) {
    return (
      <button
        ref={ref}
        // Default to "button": inside a <form>, an omitted type submits, which
        // is almost never what a library consumer means by <Button onClick>.
        type={type ?? 'button'}
        className={buttonClass({ variant, size, fullWidth, className })}
        {...rest}
      >
        {children}
      </button>
    );
  },
);
