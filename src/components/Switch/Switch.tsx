import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';
import { Field, useFieldA11y } from '../Field';

/*
 * Switch wraps a real <input type="checkbox"> carrying `role="switch"`, kept in
 * the DOM and merely hidden — the same approach as Checkbox, for the same
 * reasons: form participation, the space key, `required` validation, and a
 * checked state the browser maps into the accessibility tree itself.
 *
 * `role="switch"` on a checkbox input rather than `<button aria-checked>`: the
 * role changes only how the state is announced ("on"/"off" instead of
 * "checked"), so there is no reason to give up everything the native control
 * brings to get it.
 *
 * A switch has no indeterminate state, and that is not an omission — `mixed` is
 * invalid for role="switch". A tri-state control is a Checkbox.
 *
 * Layout mirrors Checkbox: Field supplies the description/error rows and their
 * id wiring, while the label itself is rendered inline inside the clickable
 * <label> so the whole row toggles.
 */

const rootClass = variants({
  base: 'uilib-switch',
  variants: {
    size: {
      sm: 'uilib-switch--sm',
      md: 'uilib-switch--md',
      lg: 'uilib-switch--lg',
    },
    labelPosition: {
      start: 'uilib-switch--label-start',
      end: 'uilib-switch--label-end',
    },
    invalid: { true: 'uilib-switch--invalid' },
    disabled: { true: 'uilib-switch--disabled' },
    fullWidth: { true: 'uilib-switch--block' },
  },
  defaults: { size: 'md', labelPosition: 'end' },
});

export type SwitchSize = 'sm' | 'md' | 'lg';
export type SwitchLabelPosition = 'start' | 'end';

/** Switch's own props — see the note in Button.tsx for why this is split out. */
export interface SwitchOwnProps {
  /** Track and label size. */
  size?: SwitchSize;
  /** Label rendered beside the track. Clicking it toggles the switch. */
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
   * Which side the label sits on. `start` puts it first and, with `fullWidth`,
   * pushes the track to the far edge — the usual settings-row arrangement.
   */
  labelPosition?: SwitchLabelPosition;
  /** Stretch to fill the container's width. */
  fullWidth?: boolean;
  /** Class for the inner `<input>`. `className` targets the outer wrapper. */
  inputClassName?: string;
  /** Class for the `<label>` text beside the track. */
  labelClassName?: string;
}

/**
 * Three native attributes are omitted, because ours mean something narrower and
 * an interface cannot narrow a member it inherits:
 *
 *  - `size` — the DOM `size` is a *number*, which collides with our
 *             `'sm' | 'md' | 'lg'`. Same reasoning as Input and Checkbox.
 *  - `type` — always `'checkbox'`; the switch semantics come from the role.
 *  - `role` — always `'switch'`. Overriding it would leave the visuals of a
 *             switch announced as something else.
 */
export interface SwitchProps
  extends
    SwitchOwnProps,
    Omit<
      React.InputHTMLAttributes<HTMLInputElement>,
      'size' | 'type' | 'role'
    > {}

export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  function Switch(
    {
      size,
      label,
      description,
      error,
      invalid,
      required,
      labelPosition,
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
    const a11y = useFieldA11y({ id, description, error, invalid });

    return (
      /*
       * `description` is deliberately NOT handed to Field, which renders it
       * above its children — that is right for Input, whose label sits on its own
       * line above the control, but here the label is inline with the track, so
       * Field's order would put the helper text before anything it describes.
       * Rendered below the row instead, exactly as Checkbox does it; Field still
       * owns the error.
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
            labelPosition,
            invalid: a11y.invalid,
            disabled,
            /*
             * Passed here as well as to the Field, unlike Checkbox, which
             * deliberately keeps its label narrow. A switch row is conventionally
             * justified across its container with the track on the far edge, and
             * that only works if the label element is the full width — which also
             * makes the whole row a click target, as those rows are expected to be.
             */
            fullWidth,
          })}
        >
          {/*
            Wraps the input and the track together so the hidden input can be
            stretched over the track whatever order they end up in. Checkbox
            pins its input to the label's top-left instead, which would put it
            over the *text* once `labelPosition="start"` reverses the row.
          */}
          <span className="uilib-switch__control">
            <input
              ref={ref}
              type="checkbox"
              role="switch"
              className={cx('uilib-switch__input', inputClassName)}
              disabled={disabled}
              required={required}
              {...a11y.controlProps}
              {...rest}
            />

            {/*
              aria-hidden: the track is the picture of the state, and the input
              beside it already conveys that state. No aria-checked by hand —
              the browser derives it from the input's own checked property, and a
              second source could contradict the real one.
            */}
            <span className="uilib-switch__track" aria-hidden="true">
              <span className="uilib-switch__thumb" />
            </span>
          </span>

          {label != null && (
            <span className={cx('uilib-switch__label', labelClassName)}>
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
            className="uilib-switch__description uilib-field__description"
            id={a11y.descriptionId}
          >
            {description}
          </p>
        )}
      </Field>
    );
  },
);
