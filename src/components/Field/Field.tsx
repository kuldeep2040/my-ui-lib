import React from 'react';
import { cx } from '../../utils/cx';

/**
 * Field owns the bits around a form control: label, description, error, and the
 * id wiring that connects them to the control for screen readers.
 *
 * It exists as its own component so that Input and Autocomplete can share this
 * behaviour without one importing the other. Consumers rarely render it directly
 * — Input and Autocomplete accept `label`/`description`/`error` and render Field
 * internally — but it is exported for wrapping controls the library doesn't have.
 */

export interface FieldOwnProps {
  /** Visible label. Rendered as a real <label>, wired to the control by id. */
  label?: React.ReactNode;
  /** Helper text shown under the label. Announced via aria-describedby. */
  description?: React.ReactNode;
  /** Error text shown under the control. Its presence marks the field invalid. */
  error?: React.ReactNode;
  /** Show a `*` next to the label. */
  required?: boolean;
  /** Stretch to fill the container's width. */
  fullWidth?: boolean;
  /** id of the control being labelled — pass the one from `useFieldA11y`. */
  controlId?: string;
  /** id for the description element — pass the one from `useFieldA11y`. */
  descriptionId?: string;
  /** id for the error element — pass the one from `useFieldA11y`. */
  errorId?: string;
}

export interface FieldProps
  extends FieldOwnProps, React.HTMLAttributes<HTMLDivElement> {}

export interface FieldA11yOptions {
  /** Caller-supplied id. A generated one is used when omitted. */
  id?: string;
  description?: React.ReactNode;
  error?: React.ReactNode;
  /** Force the invalid state without supplying error text. */
  invalid?: boolean;
}

export interface FieldA11y {
  controlId: string;
  descriptionId: string | undefined;
  errorId: string | undefined;
  invalid: boolean;
  /** Spread straight onto the control element. */
  controlProps: {
    id: string;
    'aria-describedby': string | undefined;
    'aria-invalid': true | undefined;
  };
}

/**
 * Generate the ids and ARIA attributes tying a control to its label, description
 * and error.
 *
 * Note: the error id goes into `aria-describedby` rather than
 * `aria-errormessage`. `aria-errormessage` is the more precise attribute but
 * screen-reader support for it is still patchy, and an unannounced error is a
 * real accessibility failure — whereas an error announced as a description is
 * merely less specific.
 */
export function useFieldA11y(options: FieldA11yOptions): FieldA11y {
  const { id, description, error, invalid } = options;

  const generated = React.useId();
  const controlId = id ?? `uilib-${generated}`;

  const hasDescription = description != null && description !== false;
  const hasError = error != null && error !== false;

  const descriptionId = hasDescription ? `${controlId}-description` : undefined;
  const errorId = hasError ? `${controlId}-error` : undefined;

  const describedBy =
    cx(descriptionId, errorId).trim().length > 0
      ? cx(descriptionId, errorId)
      : undefined;

  return {
    controlId,
    descriptionId,
    errorId,
    invalid: Boolean(invalid) || hasError,
    controlProps: {
      id: controlId,
      'aria-describedby': describedBy,
      'aria-invalid': Boolean(invalid) || hasError ? true : undefined,
    },
  };
}

export const Field = React.forwardRef<HTMLDivElement, FieldProps>(
  function Field(
    {
      label,
      description,
      error,
      required,
      fullWidth,
      controlId,
      descriptionId,
      errorId,
      className,
      children,
      ...rest
    },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className={cx(
          'uilib-field',
          fullWidth && 'uilib-field--block',
          className,
        )}
        {...rest}
      >
        {label != null && (
          <label className="uilib-field__label" htmlFor={controlId}>
            {label}
            {required && (
              // aria-hidden because the control's own `required` attribute is what
              // assistive tech reads; this asterisk is decoration for sighted users.
              <span className="uilib-field__required" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}

        {description != null && (
          <p className="uilib-field__description" id={descriptionId}>
            {description}
          </p>
        )}

        {children}

        {error != null && (
          // role="alert" so an error appearing after render is announced.
          <p className="uilib-field__error" id={errorId} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);
