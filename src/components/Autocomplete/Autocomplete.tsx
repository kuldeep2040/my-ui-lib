import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';
import { mergeRefs } from '../../utils/mergeRefs';
import { Field, useFieldA11y } from '../Field';
import { useCombobox } from './useCombobox';
import type { AutocompleteRow, OptionAccessors } from './types';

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
    fullWidth: { true: 'uilib-control--block' },
  },
  defaults: { size: 'md' },
});

export type AutocompleteSize = 'sm' | 'md' | 'lg';

/**
 * Autocomplete's own props — see the note in Button.tsx for why this is split
 * out. `OptionAccessors<T>` supplies getOptionLabel / getOptionValue /
 * isOptionDisabled / getOptionGroup.
 */
export interface AutocompleteOwnProps<T> extends OptionAccessors<T> {
  /** Every available option. Pass a pre-filtered list when `filter={false}`. */
  options: T[];
  /** Allow several selections, shown as removable chips. */
  multiple?: boolean;

  /** Controlled selection. A single option, an array when `multiple`, or null. */
  value?: T | T[] | null;
  defaultValue?: T | T[] | null;
  onChange?: (value: T | T[] | null) => void;

  /** Controlled query text. */
  inputValue?: string;
  onInputChange?: (value: string) => void;

  /** Controlled open state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;

  /** Control height and font size. */
  size?: AutocompleteSize;
  /** Mark the control invalid without supplying error text. */
  invalid?: boolean;
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
  placeholder?: string;
  fullWidth?: boolean;
  disabled?: boolean;
  readOnly?: boolean;

  /** Show a button that clears the selection and the query. */
  clearable?: boolean;
  /** Show the open/close chevron. */
  showToggle?: boolean;

  /** Client-side filtering. `false` when a server already filters. */
  filter?: ((options: T[], query: string) => T[]) | false;
  /** Cap how many options render. Cheap protection against very long lists. */
  limit?: number;
  /** Don't open until the query is at least this long. */
  minCharsToOpen?: number;
  /** Highlight the first option automatically whenever the list changes. */
  autoHighlight?: boolean;
  /** Offer "Create «query»" when nothing matches exactly. */
  creatable?: boolean;
  onCreate?: (label: string) => void;
  /** Refuse further selections past this many. */
  maxSelected?: number;
  /** Keep text that matches no option instead of reverting it on blur. */
  freeText?: boolean;
  /** Open as soon as the control receives focus. */
  openOnFocus?: boolean;
  /** Delay onInputChange, for remote search. Ignored when `inputValue` is controlled. */
  debounceMs?: number;

  /** Show the loading row instead of results. */
  loading?: boolean;
  loadingMessage?: React.ReactNode;
  /** Shown when there are no results and nothing can be created. */
  noOptionsMessage?: React.ReactNode;

  /** Custom option content. Receives the option and its current state. */
  renderOption?: (
    option: T,
    state: { active: boolean; selected: boolean; disabled: boolean },
  ) => React.ReactNode;

  /** Submitted with a surrounding form — one hidden input per selected value. */
  name?: string;
  /** Max listbox height in px. Also decides when the list flips above. */
  maxListboxHeight?: number;
  /** Class for the inner `<input>`. `className` targets the outer wrapper. */
  inputClassName?: string;
}

/**
 * Native attributes that must be omitted:
 *  - `onChange` / `onSelect` — ours have different signatures than the DOM's.
 *  - `defaultValue` / `value` — ours are options, not strings.
 *  - `children` — the listbox content comes from `options`.
 */
export interface AutocompleteProps<T>
  extends
    AutocompleteOwnProps<T>,
    Omit<
      React.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'onSelect' | 'defaultValue' | 'children'
    > {}

function AutocompleteInner<T>(
  props: AutocompleteProps<T> & { forwardedRef?: React.Ref<HTMLDivElement> },
) {
  const {
    options,
    multiple,
    value,
    defaultValue,
    onChange,
    inputValue,
    onInputChange,
    open: openProp,
    onOpenChange,
    getOptionValue,
    getOptionLabel,
    isOptionDisabled,
    getOptionGroup,
    size,
    invalid,
    label,
    description,
    error,
    required,
    placeholder,
    fullWidth,
    disabled,
    readOnly,
    clearable = true,
    showToggle = true,
    filter,
    limit,
    minCharsToOpen,
    autoHighlight,
    creatable,
    onCreate,
    maxSelected,
    freeText,
    openOnFocus,
    debounceMs,
    loading,
    loadingMessage = 'Loading…',
    noOptionsMessage = 'No options',
    renderOption,
    name,
    maxListboxHeight = 260,
    inputClassName,
    className,
    id,
    forwardedRef,
    ...rest
  } = props;

  const a11y = useFieldA11y({ id, description, error, invalid });

  const combobox = useCombobox<T>({
    options,
    multiple,
    value,
    defaultValue,
    onChange,
    inputValue,
    onInputChange,
    open: openProp,
    onOpenChange,
    getOptionValue,
    getOptionLabel,
    isOptionDisabled,
    getOptionGroup,
    filter,
    limit,
    minCharsToOpen,
    autoHighlight,
    creatable,
    onCreate,
    maxSelected,
    freeText,
    openOnFocus,
    debounceMs,
    loading,
    disabled,
    readOnly,
    id: a11y.controlId,
    maxListboxHeight,
  });

  const {
    open,
    activeIndex,
    selected,
    rows,
    placement,
    canCreate,
    announcement,
    inputValue: query,
  } = combobox;

  const showChips = Boolean(multiple) && selected.length > 0;
  const hasSelection = selected.length > 0;
  const showClear =
    Boolean(clearable) &&
    (hasSelection || query.length > 0) &&
    !disabled &&
    !readOnly;

  const optionRows = rows.filter(
    (row): row is Extract<AutocompleteRow<T>, { kind: 'option' }> =>
      row.kind === 'option',
  );
  const isEmpty = optionRows.length === 0;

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
        ref={mergeRefs(forwardedRef, combobox.rootRef)}
        className={cx('uilib-ac', fullWidth && 'uilib-ac--block')}
        // Styling hook for state that has no dedicated class — the toggle
        // chevron rotates off this rather than needing a modifier on two elements.
        data-open={open ? 'true' : 'false'}
        {...rest}
      >
        {/*
          The shell is a mouse-only affordance: clicking its padding or the gap
          between chips focuses the real <input> inside it. Keyboard users reach
          that input directly with Tab, and it carries every key handler, so a
          keyboard listener here would be redundant — and giving this wrapper a
          role or tabindex would add a second, confusing stop in the tab order.
        */}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <div
          ref={combobox.controlRef}
          className={cx(
            controlClass({
              size,
              invalid: a11y.invalid,
              disabled,
              fullWidth,
            }),
            'uilib-ac__control',
          )}
          onClick={() => combobox.inputRef.current?.focus()}
        >
          {showChips && (
            <span className="uilib-ac__chips">
              {selected.map((option) => (
                <span key={combobox.valueOf(option)} className="uilib-ac__chip">
                  <span className="uilib-ac__chip-label">
                    {combobox.labelOf(option)}
                  </span>
                  <button
                    type="button"
                    className="uilib-ac__chip-remove"
                    // Same reasoning as Input's clear button: a tab stop per chip
                    // makes keyboard navigation tedious. Backspace removes the
                    // last chip instead.
                    tabIndex={-1}
                    aria-label={`Remove ${combobox.labelOf(option)}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      event.stopPropagation();
                      combobox.removeSelected(option);
                      combobox.inputRef.current?.focus();
                    }}
                  >
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 10 10"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path
                        d="M2.5 2.5l5 5M7.5 2.5l-5 5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </svg>
                  </button>
                </span>
              ))}
            </span>
          )}

          <input
            ref={combobox.inputRef}
            className={cx('uilib-control__field', inputClassName)}
            placeholder={placeholder}
            required={required}
            {...combobox.getInputProps()}
            // The Field wiring must win: it carries aria-describedby/aria-invalid,
            // and its id is the one the <label> points at.
            {...a11y.controlProps}
          />

          {(showClear || showToggle) && (
            <span className="uilib-control__section">
              {showClear && (
                <button
                  type="button"
                  className="uilib-control__action"
                  tabIndex={-1}
                  aria-label="Clear"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={(event) => {
                    event.stopPropagation();
                    combobox.clear();
                  }}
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

              {showToggle && (
                <button
                  type="button"
                  className="uilib-control__action uilib-ac__toggle"
                  tabIndex={-1}
                  // The input already exposes aria-expanded; this button is a
                  // mouse affordance, so hide it from assistive tech rather than
                  // announcing a second, redundant control.
                  aria-hidden="true"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={(event) => {
                    event.stopPropagation();
                    combobox.setOpen(!open);
                    combobox.inputRef.current?.focus();
                  }}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M2.5 4.5L6 8l3.5-3.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  </svg>
                </button>
              )}
            </span>
          )}
        </div>

        {/* Announces result counts and loading without moving focus. */}
        <div className="uilib-sr-only" aria-live="polite" role="status">
          {announcement}
        </div>

        {open && (
          <ul
            className={cx(
              'uilib-ac__listbox',
              placement === 'top' && 'uilib-ac__listbox--up',
            )}
            style={{ maxHeight: maxListboxHeight }}
            {...combobox.getListboxProps()}
          >
            {loading && (
              <li className="uilib-ac__message" role="presentation">
                {loadingMessage}
              </li>
            )}

            {!loading &&
              rows.map((row) =>
                row.kind === 'group' ? (
                  <li key={row.id} role="presentation">
                    <div className="uilib-ac__group-label" id={row.id}>
                      {row.label}
                    </div>
                  </li>
                ) : (
                  <li
                    key={row.id}
                    className={cx(
                      'uilib-ac__option',
                      row.index === activeIndex && 'uilib-ac__option--active',
                      row.selected && 'uilib-ac__option--selected',
                      row.disabled && 'uilib-ac__option--disabled',
                    )}
                    {...combobox.getOptionProps(row)}
                  >
                    {renderOption
                      ? renderOption(row.option, {
                          active: row.index === activeIndex,
                          selected: row.selected,
                          disabled: row.disabled,
                        })
                      : combobox.labelOf(row.option)}
                  </li>
                ),
              )}

            {!loading && canCreate && (
              /*
                In the aria-activedescendant pattern, options are never focusable
                and never carry key handlers — every keystroke is handled by the
                input, which reaches this row via Enter when nothing else is
                highlighted. A listener here would be unreachable.
              */
              /* eslint-disable-next-line jsx-a11y/click-events-have-key-events */
              <li
                className={cx(
                  'uilib-ac__option',
                  'uilib-ac__create',
                  activeIndex < 0 && 'uilib-ac__option--active',
                )}
                role="option"
                aria-selected={false}
                onClick={() => combobox.create()}
              >
                Create <strong>{query}</strong>
              </li>
            )}

            {!loading && isEmpty && !canCreate && (
              <li className="uilib-ac__message" role="presentation">
                {noOptionsMessage}
              </li>
            )}
          </ul>
        )}

        {/*
         * Form integration: one hidden input per selected value, so an
         * uncontrolled <form> submits this control like any native field.
         */}
        {name &&
          selected.map((option) => (
            <input
              key={combobox.valueOf(option)}
              type="hidden"
              name={name}
              value={combobox.valueOf(option)}
            />
          ))}
      </div>
    </Field>
  );
}

/**
 * `forwardRef` erases generics — `React.forwardRef<HTMLDivElement, Props<T>>`
 * has nowhere to put `T`, so the option type would collapse to `unknown` at every
 * call site. Taking the ref as an ordinary prop and re-declaring the public
 * signature keeps inference working.
 */
export const Autocomplete = React.forwardRef(function Autocomplete<T>(
  props: AutocompleteProps<T>,
  ref: React.Ref<HTMLDivElement>,
) {
  return <AutocompleteInner {...props} forwardedRef={ref} />;
}) as <T>(
  props: AutocompleteProps<T> & { ref?: React.Ref<HTMLDivElement> },
) => React.ReactElement;
