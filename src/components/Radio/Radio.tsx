import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';
import { mergeRefs } from '../../utils/mergeRefs';
import { Field, useFieldA11y } from '../Field';
import { RadioGroupContext } from './RadioGroup';

/*
 * Radio is Checkbox's twin — a real <input type="radio"> kept in the DOM and
 * hidden, with a sibling <span> that draws the state from CSS. See the note at
 * the top of Checkbox.tsx for why the native element is worth keeping.
 *
 * What differs is where the state lives. A checkbox owns its own value; a radio's
 * value belongs to the set it is part of, so when a RadioGroup is above it in the
 * tree this component reads `name`, the current selection and `onChange` from
 * context instead of from its own props.
 *
 * Note what is NOT here: no arrow-key handling. Browsers already move focus
 * between same-`name` radios with the arrow keys and select as they go. Adding a
 * keydown handler would duplicate that and, in practice, fight it.
 */

const rootClass = variants({
  base: 'uilib-radio',
  variants: {
    size: {
      sm: 'uilib-radio--sm',
      md: 'uilib-radio--md',
      lg: 'uilib-radio--lg',
    },
    invalid: { true: 'uilib-radio--invalid' },
    disabled: { true: 'uilib-radio--disabled' },
  },
  defaults: { size: 'md' },
});

export type RadioSize = 'sm' | 'md' | 'lg';

/** Radio's own props — see the note in Button.tsx for why this is split out. */
export interface RadioOwnProps {
  /** Dot and label size. Inherited from RadioGroup when not set here. */
  size?: RadioSize;
  /** Label rendered beside the dot. Clicking it selects the radio. */
  label?: React.ReactNode;
  /** Helper text under this option. Group-wide help belongs on RadioGroup. */
  description?: React.ReactNode;
  /** Error text under this option. Its presence also marks it invalid. */
  error?: React.ReactNode;
  /** Mark the control invalid without supplying error text. */
  invalid?: boolean;
  /** Show a `*` next to the label. */
  required?: boolean;
  /** Stretch to fill the container's width. */
  fullWidth?: boolean;
  /** Class for the inner `<input>`. `className` targets the outer wrapper. */
  inputClassName?: string;
  /** Class for the `<label>` text beside the dot. */
  labelClassName?: string;
}

/**
 * `size` is omitted from the native attributes because the DOM `size` is a
 * number, which collides with our `'sm' | 'md' | 'lg'` — same reasoning as
 * Input. `type` is omitted because it is always `radio`.
 */
export interface RadioProps
  extends
    RadioOwnProps,
    Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'type'> {}

export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  function Radio(
    {
      size,
      label,
      description,
      error,
      invalid,
      required,
      fullWidth,
      inputClassName,
      labelClassName,
      className,
      id,
      name,
      value,
      checked,
      disabled,
      onChange,
      ...rest
    },
    ref,
  ) {
    const innerRef = React.useRef<HTMLInputElement | null>(null);
    // null outside a RadioGroup — a standalone radio then behaves like any
    // other controlled or uncontrolled input.
    const group = React.useContext(RadioGroupContext);

    const a11y = useFieldA11y({ id, description, error, invalid });

    // Own props win over the group's, so one option can opt out of a group-wide
    // size or be disabled on its own.
    const resolvedSize = size ?? group?.size;
    const resolvedDisabled = disabled ?? group?.disabled;
    const resolvedInvalid = a11y.invalid || Boolean(group?.invalid);

    const stringValue = value == null ? '' : String(value);
    const resolvedChecked = group ? group.value === stringValue : checked;

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      // The group is told first so its state is what the caller's own handler
      // sees if it reads from the same source.
      group?.onChange(stringValue, event);
      onChange?.(event);
    };

    return (
      /*
       * `description` is rendered below the row rather than handed to Field —
       * see the note in Checkbox.tsx for why Field's order is wrong for a
       * control whose label sits inline. A RadioGroup's own description is
       * different: it precedes the options, because the <legend> precedes it.
       */
      <Field
        error={error}
        fullWidth={fullWidth}
        errorId={a11y.errorId}
        className={className}
      >
        <label
          className={rootClass({
            size: resolvedSize,
            invalid: resolvedInvalid,
            disabled: resolvedDisabled,
          })}
        >
          <input
            ref={mergeRefs(ref, innerRef)}
            type="radio"
            className={cx('uilib-radio__input', inputClassName)}
            name={group ? group.name : name}
            value={value}
            disabled={resolvedDisabled}
            required={required}
            onChange={handleChange}
            // Inside a group the selection is always the group's to decide, so
            // `checked` is passed unconditionally and the input is controlled.
            // Standalone, it is passed through only when the caller supplied it,
            // leaving an uncontrolled radio uncontrolled.
            {...(resolvedChecked !== undefined
              ? { checked: resolvedChecked }
              : {})}
            {...a11y.controlProps}
            {...rest}
          />

          {/*
            aria-hidden: this span is the picture of the state, and the input
            beside it already conveys that state.
          */}
          <span className="uilib-radio__box" aria-hidden="true">
            <span className="uilib-radio__dot" />
          </span>

          {label != null && (
            <span className={cx('uilib-radio__label', labelClassName)}>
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
            className="uilib-radio__description uilib-field__description"
            id={a11y.descriptionId}
          >
            {description}
          </p>
        )}
      </Field>
    );
  },
);
