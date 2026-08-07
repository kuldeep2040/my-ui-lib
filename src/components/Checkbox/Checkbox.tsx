import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';
import { mergeRefs } from '../../utils/mergeRefs';
import { Field, useFieldA11y } from '../Field';

/*
 * Checkbox wraps a real <input type="checkbox">, kept in the DOM and merely
 * hidden, rather than a <div role="checkbox">.
 *
 * That native element brings the space-key handling, the form-value
 * participation, the `required` validation and the "mixed" state mapping for
 * screen readers — all things a div would have to reimplement, and typically
 * reimplement incompletely. The visible box is a sibling <span> that reacts to
 * the input's own :checked / :indeterminate / :focus-visible state in CSS, so
 * the visuals never drift out of sync with the real state.
 *
 * Layout differs from Input on purpose: a text field's label sits above it,
 * a checkbox's label sits beside it. So Field is used here only for the
 * description/error rows and their id wiring — the label is rendered inline,
 * inside the clickable <label> element.
 */

const rootClass = variants({
  base: 'uilib-checkbox',
  variants: {
    size: {
      sm: 'uilib-checkbox--sm',
      md: 'uilib-checkbox--md',
      lg: 'uilib-checkbox--lg',
    },
    invalid: { true: 'uilib-checkbox--invalid' },
    disabled: { true: 'uilib-checkbox--disabled' },
  },
  defaults: { size: 'md' },
});

export type CheckboxSize = 'sm' | 'md' | 'lg';

/** Checkbox's own props — see the note in Button.tsx for why this is split out. */
export interface CheckboxOwnProps {
  /** Box and label size. */
  size?: CheckboxSize;
  /** Label rendered beside the box. Clicking it toggles the checkbox. */
  label?: React.ReactNode;
  /** Helper text under the control. */
  description?: React.ReactNode;
  /** Error text under the control. Its presence also marks the field invalid. */
  error?: React.ReactNode;
  /** Mark the control invalid without supplying error text. */
  invalid?: boolean;
  /** Show a `*` next to the label. */
  required?: boolean;
  /**
   * Render the "partially checked" dash. Independent of `checked` — the classic
   * use is a parent whose children are only some-selected.
   */
  indeterminate?: boolean;
  /** Stretch to fill the container's width. */
  fullWidth?: boolean;
  /** Class for the inner `<input>`. `className` targets the outer wrapper. */
  inputClassName?: string;
  /** Class for the `<label>` text beside the box. */
  labelClassName?: string;
}

/**
 * `size` must be omitted from the native attributes: the DOM `size` is a
 * *number*, which collides with our `'sm' | 'md' | 'lg'`. Same reasoning as
 * Input — see the note there.
 */
export interface CheckboxProps
  extends
    CheckboxOwnProps,
    Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'type'> {}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    {
      size,
      label,
      description,
      error,
      invalid,
      required,
      indeterminate,
      fullWidth,
      inputClassName,
      labelClassName,
      className,
      id,
      disabled,
      ...rest
    },
    ref,
  ) {
    const innerRef = React.useRef<HTMLInputElement | null>(null);
    const a11y = useFieldA11y({ id, description, error, invalid });

    /*
     * `indeterminate` exists only as a DOM property — there is no HTML
     * attribute for it, so React cannot set it from JSX. It has to be assigned
     * to the node imperatively after every render that could change it.
     *
     * Setting the property is also what makes assistive tech announce the
     * control as "mixed"; no aria-checked is needed, and adding one by hand
     * would risk contradicting the real state.
     */
    React.useEffect(() => {
      const node = innerRef.current;
      if (node) node.indeterminate = Boolean(indeterminate);
    }, [indeterminate]);

    return (
      /*
       * `description` is deliberately NOT handed to Field, which renders it
       * above its children. That is right for Input, whose label sits on its own
       * line above the control — but here the label is inline with the box, so
       * Field's order puts the helper text before anything it could describe.
       * It is rendered below the row instead, and Field still owns the error.
       */
      <Field
        error={error}
        fullWidth={fullWidth}
        errorId={a11y.errorId}
        className={className}
      >
        <label
          className={rootClass({
            size,
            invalid: a11y.invalid,
            disabled,
            // Not passed as a variant: `fullWidth` on the Field already
            // stretches the wrapper, and the label should stay only as wide as
            // its content so the click target doesn't span empty space.
          })}
        >
          <input
            ref={mergeRefs(ref, innerRef)}
            type="checkbox"
            className={cx('uilib-checkbox__input', inputClassName)}
            disabled={disabled}
            required={required}
            {...a11y.controlProps}
            {...rest}
          />

          {/*
            aria-hidden: this span is the picture of the state, and the input
            beside it already conveys that state. Left announceable it would be
            read as a second, empty control.
          */}
          <span className="uilib-checkbox__box" aria-hidden="true">
            <svg
              className="uilib-checkbox__check"
              viewBox="0 0 12 12"
              focusable="false"
            >
              <path
                d="M2.5 6.2l2.3 2.3 4.7-4.9"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </svg>
            <svg
              className="uilib-checkbox__dash"
              viewBox="0 0 12 12"
              focusable="false"
            >
              <path
                d="M3 6h6"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </span>

          {label != null && (
            <span className={cx('uilib-checkbox__label', labelClassName)}>
              {label}
              {required && (
                // aria-hidden because the input's own `required` attribute is
                // what assistive tech reads; this asterisk is decoration.
                <span className="uilib-field__required" aria-hidden="true">
                  *
                </span>
              )}
            </span>
          )}
        </label>

        {description != null && (
          <p
            className="uilib-checkbox__description uilib-field__description"
            id={a11y.descriptionId}
          >
            {description}
          </p>
        )}
      </Field>
    );
  },
);
