import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';
import { useFieldA11y } from '../Field';
import type { RadioSize } from './Radio';

/*
 * RadioGroup owns what a single radio cannot: the shared `name`, which option is
 * selected, and the grouping semantics.
 *
 * A lone radio is not a usable control — "one of several" is the whole point —
 * and two of the things that make radios work are properties of the SET rather
 * than of any member:
 *
 *   - Browsers make same-`name` radios mutually exclusive and give the set
 *     roving arrow-key focus for free. Both behaviours key off `name`, so the
 *     group is the only place that can guarantee one shared, unique value.
 *   - Assistive tech announces "Label, 2 of 3" only when the radios sit inside
 *     a labelled group. That label is the <legend> rendered here.
 *
 * This is the library's first use of context. The alternative — cloning children
 * with React.Children.map to inject props — breaks the moment a consumer wraps a
 * Radio in a <div> or renders it from their own component, which is exactly what
 * happens in real layouts. Context passes through any tree depth.
 */

const groupClass = variants({
  base: 'uilib-radio-group',
  variants: {
    orientation: {
      vertical: 'uilib-radio-group--vertical',
      horizontal: 'uilib-radio-group--horizontal',
    },
  },
  defaults: { orientation: 'vertical' },
});

export type RadioGroupOrientation = 'vertical' | 'horizontal';

export interface RadioGroupContextValue {
  name: string;
  value: string | undefined;
  onChange: (value: string, event: React.ChangeEvent<HTMLInputElement>) => void;
  size: RadioSize | undefined;
  disabled: boolean | undefined;
  invalid: boolean;
}

/*
 * `null` when a Radio is rendered outside a group. Radio treats that as "manage
 * yourself" rather than throwing: a standalone radio is unusual but legitimate
 * (a consumer may be wiring up their own form state), and a hard error would
 * make the component unusable for that case.
 */
export const RadioGroupContext =
  React.createContext<RadioGroupContextValue | null>(null);

export interface RadioGroupOwnProps {
  /**
   * Shared by every radio in the group, and what makes the browser treat them
   * as one control. Generated when omitted — pass one explicitly only when the
   * form is submitted natively and the server expects a particular field name.
   */
  name?: string;
  /** Selected value. Supplying this makes the group controlled. */
  value?: string;
  /** Initial selection for an uncontrolled group. */
  defaultValue?: string;
  /**
   * The selected value is passed first because it is what callers almost always
   * want; the original event follows for the rare case that needs it.
   */
  onChange?: (
    value: string,
    event: React.ChangeEvent<HTMLInputElement>,
  ) => void;
  /** Group label, rendered as the <legend>. */
  label?: React.ReactNode;
  /** Helper text under the label. */
  description?: React.ReactNode;
  /** Error text under the options. Its presence also marks the group invalid. */
  error?: React.ReactNode;
  /** Mark the group invalid without supplying error text. */
  invalid?: boolean;
  /** Show a `*` next to the label, and require a selection before submit. */
  required?: boolean;
  /** Disable every radio in the group. */
  disabled?: boolean;
  /** Size applied to every radio in the group. */
  size?: RadioSize;
  /** Lay the options out in a row instead of a column. */
  orientation?: RadioGroupOrientation;
}

/**
 * Both omitted attributes are narrowed on purpose. The native `defaultValue` is
 * `string | number | readonly string[]`, and the native `onChange` hands back a
 * raw event — this group deals in the selected option's value, as a string.
 */
export interface RadioGroupProps
  extends
    RadioGroupOwnProps,
    Omit<
      React.FieldsetHTMLAttributes<HTMLFieldSetElement>,
      'onChange' | 'defaultValue'
    > {}

export const RadioGroup = React.forwardRef<
  HTMLFieldSetElement,
  RadioGroupProps
>(function RadioGroup(
  {
    name,
    value,
    defaultValue,
    onChange,
    label,
    description,
    error,
    invalid,
    required,
    disabled,
    size,
    orientation,
    className,
    children,
    ...rest
  },
  ref,
) {
  const generatedName = React.useId();
  const a11y = useFieldA11y({ description, error, invalid });

  const isControlled = value !== undefined;
  const [innerValue, setInnerValue] = React.useState(defaultValue);
  const selected = isControlled ? value : innerValue;

  const handleChange = React.useCallback(
    (next: string, event: React.ChangeEvent<HTMLInputElement>) => {
      if (!isControlled) setInnerValue(next);
      onChange?.(next, event);
    },
    [isControlled, onChange],
  );

  const context = React.useMemo<RadioGroupContextValue>(
    () => ({
      name: name ?? `uilib-radio-${generatedName}`,
      value: selected,
      onChange: handleChange,
      size,
      disabled,
      invalid: a11y.invalid,
    }),
    [name, generatedName, selected, handleChange, size, disabled, a11y.invalid],
  );

  return (
    /*
     * <fieldset> + <legend> is the native grouping, and the only construct that
     * makes a screen reader read the group's label before each option.
     *
     * role="radiogroup" narrows the implicit role="group": it tells assistive
     * tech the children are a single-choice set, and it is what gives
     * aria-invalid and aria-required a defined meaning on this element. Safe
     * here because the group holds nothing but radios.
     */
    <fieldset
      ref={ref}
      role="radiogroup"
      // Not `.uilib-field`: that class is `display: flex`, and a flex <fieldset>
      // renders its <legend> unpredictably across browsers. The fieldset stays a
      // block and `.uilib-radio-fieldset` spaces its rows with margins instead.
      className={cx('uilib-radio-fieldset', className)}
      aria-describedby={a11y.controlProps['aria-describedby']}
      aria-invalid={a11y.controlProps['aria-invalid']}
      aria-required={required || undefined}
      disabled={disabled}
      {...rest}
    >
      {label != null && (
        <legend className="uilib-field__label">
          {label}
          {required && (
            // aria-hidden: aria-required on the group is what AT announces;
            // this asterisk is decoration for sighted users.
            <span className="uilib-field__required" aria-hidden="true">
              *
            </span>
          )}
        </legend>
      )}

      {description != null && (
        <p className="uilib-field__description" id={a11y.descriptionId}>
          {description}
        </p>
      )}

      <div className={groupClass({ orientation })}>
        <RadioGroupContext.Provider value={context}>
          {children}
        </RadioGroupContext.Provider>
      </div>

      {error != null && (
        // role="alert" so an error appearing after render is announced.
        <p className="uilib-field__error" id={a11y.errorId} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
});
