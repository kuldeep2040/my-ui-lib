import type React from 'react';

/**
 * The option shape the library assumes when you don't supply accessors.
 *
 * Autocomplete is generic over its option type, so you can pass whatever objects
 * you already have (a `User`, a `Country`) and describe them with
 * `getOptionLabel` / `getOptionValue`. This interface is only the *default*: pass
 * plain `{ value, label }` objects and no accessors are needed.
 */
export interface AutocompleteOption {
  /** Stable identity. Used for selection comparison and form submission. */
  value: string;
  /** Text shown in the list and in the input once selected. */
  label: string;
  /** Present in the list but not selectable. */
  disabled?: boolean;
  /** Renders under a group heading. */
  group?: string;
}

/** One entry in the flattened render list: either a group heading or an option. */
export type AutocompleteRow<T> =
  | { kind: 'group'; label: string; id: string }
  | {
      kind: 'option';
      option: T;
      /** Index into the filtered options array — what `activeIndex` refers to. */
      index: number;
      id: string;
      disabled: boolean;
      selected: boolean;
    };

/** Where the listbox is drawn relative to the control. */
export type AutocompletePlacement = 'bottom' | 'top';

export interface OptionAccessors<T> {
  /** Stable identity for an option. Defaults to `option.value`. */
  getOptionValue?: (option: T) => string;
  /** Display text. Defaults to `option.label`. */
  getOptionLabel?: (option: T) => string;
  /** Whether an option cannot be selected. Defaults to `option.disabled`. */
  isOptionDisabled?: (option: T) => boolean;
  /** Group heading an option belongs under. Defaults to `option.group`. */
  getOptionGroup?: (option: T) => string | undefined;
}

/** Props to spread onto the `<input role="combobox">`. */
export interface ComboboxInputProps {
  id: string;
  role: 'combobox';
  autoComplete: 'off';
  'aria-expanded': boolean;
  'aria-controls': string;
  'aria-autocomplete': 'list';
  'aria-activedescendant': string | undefined;
  value: string;
  disabled: boolean | undefined;
  readOnly: boolean | undefined;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onFocus: () => void;
  onBlur: () => void;
}
