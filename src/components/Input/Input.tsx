import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';
import { mergeRefs } from '../../utils/mergeRefs';
import { Field, useFieldA11y } from '../Field';

const controlClass = variants({
  base: 'uilib-control',
  variants: {
    size: {
      sm: 'uilib-control--sm',
      md: 'uilib-control--md',
      lg: 'uilib-control--lg',
    },
    invalid: { true: 'uilib-control--invalid' },
    disabled: { true: 'uilib-control--disabled' },
    readOnly: { true: 'uilib-input--readonly' },
    fullWidth: { true: 'uilib-control--block' },
  },
  defaults: { size: 'md' },
});

export type InputSize = 'sm' | 'md' | 'lg';

/** Input's own props — see the note in Button.tsx for why this is split out. */
export interface InputOwnProps {
  /** Control height and font size. */
  size?: InputSize;
  /** Mark the control invalid without supplying error text. */
  invalid?: boolean;
  /** Visible label, wired to the input by id. */
  label?: React.ReactNode;
  /** Helper text under the label. */
  description?: React.ReactNode;
  /** Error text under the control. Its presence also marks the field invalid. */
  error?: React.ReactNode;
  /** Show a `*` next to the label. */
  required?: boolean;
  /** Content before the input — an icon, or a unit like `$`. */
  leftSection?: React.ReactNode;
  /** Content after the input. */
  rightSection?: React.ReactNode;
  /** Show a clear button once there is a value. */
  clearable?: boolean;
  /** Called after the value is cleared. */
  onClear?: () => void;
  /** Show a show/hide toggle. Forces the input to behave as a password field. */
  revealable?: boolean;
  /** Stretch to fill the container's width. */
  fullWidth?: boolean;
  /** Class for the inner `<input>`. `className` targets the outer wrapper. */
  inputClassName?: string;
}

/**
 * `size` must be omitted from the native attributes: on `<input>` the DOM `size`
 * is a *number* of characters, which collides with our `'sm' | 'md' | 'lg'`.
 */
export interface InputProps
  extends
    InputOwnProps,
    Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {}

/**
 * Set an input's value the way a user would, so React's own onChange fires.
 *
 * Assigning `node.value = ''` directly does not notify React — it tracks the
 * previous value on the DOM node and skips the event. Going through the
 * prototype's setter and dispatching a bubbling `input` event is the reliable
 * way, and it makes `clearable` work identically for controlled and
 * uncontrolled inputs instead of needing two code paths.
 */
function setNativeValue(node: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  );
  descriptor?.set?.call(node, value);
  node.dispatchEvent(new Event('input', { bubbles: true }));
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      size,
      invalid,
      label,
      description,
      error,
      required,
      leftSection,
      rightSection,
      clearable,
      onClear,
      revealable,
      fullWidth,
      inputClassName,
      className,
      id,
      type,
      value,
      defaultValue,
      onChange,
      disabled,
      readOnly,
      ...rest
    },
    ref,
  ) {
    const innerRef = React.useRef<HTMLInputElement | null>(null);
    const a11y = useFieldA11y({ id, description, error, invalid });

    const [revealed, setRevealed] = React.useState(false);

    // Track the value only so the clear button knows whether to appear. For a
    // controlled input the prop is the source of truth; for an uncontrolled one
    // we mirror what the user types.
    const isControlled = value !== undefined;
    const [innerValue, setInnerValue] = React.useState(() =>
      String(defaultValue ?? ''),
    );
    const currentValue = isControlled ? String(value ?? '') : innerValue;
    const hasValue = currentValue.length > 0;

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (!isControlled) setInnerValue(event.target.value);
      onChange?.(event);
    };

    const handleClear = () => {
      const node = innerRef.current;
      if (node) {
        setNativeValue(node, '');
        node.focus();
      }
      if (!isControlled) setInnerValue('');
      onClear?.();
    };

    const showClear = Boolean(clearable) && hasValue && !disabled && !readOnly;
    const showReveal = Boolean(revealable) && !disabled;
    const hasRight = rightSection != null || showClear || showReveal;

    return (
      <Field
        label={label}
        description={description}
        error={error}
        required={required}
        fullWidth={fullWidth}
        controlId={a11y.controlId}
        descriptionId={a11y.descriptionId}
        errorId={a11y.errorId}
        className={className}
      >
        <div
          className={controlClass({
            size,
            invalid: a11y.invalid,
            disabled,
            readOnly,
            fullWidth,
          })}
        >
          {leftSection != null && (
            <span className="uilib-control__section">{leftSection}</span>
          )}

          <input
            ref={mergeRefs(ref, innerRef)}
            className={cx('uilib-control__field', inputClassName)}
            // `revealable` implies a password field; the toggle swaps to text.
            type={revealable ? (revealed ? 'text' : 'password') : type}
            disabled={disabled}
            readOnly={readOnly}
            required={required}
            onChange={handleChange}
            {...(isControlled ? { value } : { defaultValue })}
            {...a11y.controlProps}
            {...rest}
          />

          {hasRight && (
            <span className="uilib-control__section">
              {rightSection}

              {showClear && (
                <button
                  type="button"
                  className="uilib-control__action"
                  // Not focusable: the clear action is always reachable by
                  // selecting the text and deleting it, and a tab stop on every
                  // input's clear button makes keyboard navigation tedious.
                  tabIndex={-1}
                  aria-label="Clear"
                  onClick={handleClear}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M3 3l6 6M9 3l-6 6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                </button>
              )}

              {showReveal && (
                <button
                  type="button"
                  className="uilib-control__action"
                  aria-label={revealed ? 'Hide password' : 'Show password'}
                  aria-pressed={revealed}
                  onClick={() => setRevealed((r) => !r)}
                >
                  {revealed ? (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 14 14"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path
                        d="M1 7s2.2-3.5 6-3.5S13 7 13 7s-2.2 3.5-6 3.5S1 7 1 7z"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        fill="none"
                      />
                      <circle
                        cx="7"
                        cy="7"
                        r="1.6"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        fill="none"
                      />
                      <path
                        d="M2 12L12 2"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 14 14"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path
                        d="M1 7s2.2-3.5 6-3.5S13 7 13 7s-2.2 3.5-6 3.5S1 7 1 7z"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        fill="none"
                      />
                      <circle
                        cx="7"
                        cy="7"
                        r="1.6"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        fill="none"
                      />
                    </svg>
                  )}
                </button>
              )}
            </span>
          )}
        </div>
      </Field>
    );
  },
);
