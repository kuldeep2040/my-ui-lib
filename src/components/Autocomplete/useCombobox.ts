import React from 'react';
import type {
  AutocompletePlacement,
  AutocompleteRow,
  ComboboxInputProps,
  OptionAccessors,
} from './types';

/**
 * All of Autocomplete's behaviour — state, keyboard handling, filtering, ARIA
 * wiring — with no markup.
 *
 * Kept separate from the component for three reasons: the accessibility logic is
 * the hard part and deserves to be readable on its own; it is pure enough to test
 * without a DOM tree; and if this ever needs to be swapped for a battle-tested
 * primitive, the change is contained to one file.
 *
 * Implements the ARIA 1.2 combobox pattern. The single most important detail:
 * DOM focus never leaves the input. The highlighted option is communicated with
 * `aria-activedescendant` instead. Moving real focus onto options would stop the
 * user from typing, which is the whole point of a combobox.
 */

export interface UseComboboxOptions<T> extends OptionAccessors<T> {
  /** Every available option. Pass an already-filtered list when `filter` is false. */
  options: T[];
  /** Allow more than one selection, rendered as removable chips. */
  multiple?: boolean;

  /** Controlled selection. */
  value?: T | T[] | null;
  defaultValue?: T | T[] | null;
  onChange?: (value: T | T[] | null) => void;

  /** Controlled query text. */
  inputValue?: string;
  onInputChange?: (value: string) => void;

  /** Controlled open state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;

  /**
   * Client-side filtering. `false` disables it entirely, which is what you want
   * when a server is already filtering.
   */
  filter?: ((options: T[], query: string) => T[]) | false;
  /** Cap how many options are rendered. Cheap protection against huge lists. */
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
  /** Keep text that doesn't match an option, instead of reverting on blur. */
  freeText?: boolean;
  /** Open as soon as the control receives focus. */
  openOnFocus?: boolean;
  /**
   * Delay `onInputChange` — for remote search. Ignored when `inputValue` is
   * controlled, since delaying the callback would then also delay what the user
   * sees themselves type.
   */
  debounceMs?: number;

  loading?: boolean;
  disabled?: boolean;
  readOnly?: boolean;

  /** Used to derive stable ids for the listbox and each option. */
  id: string;
  /** Used only to decide whether the listbox should flip above the control. */
  maxListboxHeight?: number;
}

export interface UseComboboxResult<T> {
  open: boolean;
  inputValue: string;
  activeIndex: number;
  selected: T[];
  /** Options after filtering and `limit`. `activeIndex` indexes into this. */
  filtered: T[];
  /** Flattened render list, with group headings interleaved. */
  rows: AutocompleteRow<T>[];
  placement: AutocompletePlacement;
  /** True when `creatable` and the query matches no existing option exactly. */
  canCreate: boolean;
  /** Text for the screen-reader live region. */
  announcement: string;
  listboxId: string;

  // Written as RefObject<T> rather than RefObject<T | null> so these stay
  // assignable to `ref` props — React 18's Ref<T> does not accept the latter.
  rootRef: React.RefObject<HTMLDivElement>;
  controlRef: React.RefObject<HTMLDivElement>;
  listboxRef: React.RefObject<HTMLUListElement>;
  inputRef: React.RefObject<HTMLInputElement>;

  labelOf: (option: T) => string;
  valueOf: (option: T) => string;

  setOpen: (open: boolean) => void;
  selectAt: (index: number) => void;
  removeSelected: (option: T) => void;
  clear: () => void;
  create: () => void;

  getInputProps: () => ComboboxInputProps;
  getListboxProps: () => React.HTMLAttributes<HTMLUListElement> & {
    id: string;
    role: 'listbox';
    'aria-multiselectable': true | undefined;
  };
  getOptionProps: (row: Extract<AutocompleteRow<T>, { kind: 'option' }>) => {
    id: string;
    role: 'option';
    'aria-selected': boolean;
    'aria-disabled': true | undefined;
    'data-index': number;
    onClick: () => void;
    onMouseMove: () => void;
  };
}

/** Case-insensitive substring match on the option's label. */
function defaultFilter<T>(
  options: T[],
  query: string,
  labelOf: (o: T) => string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  return options.filter((o) => labelOf(o).toLowerCase().includes(q));
}

export function useCombobox<T>(
  options: UseComboboxOptions<T>,
): UseComboboxResult<T> {
  const {
    options: allOptions,
    multiple = false,
    value,
    defaultValue,
    onChange,
    inputValue: inputValueProp,
    onInputChange,
    open: openProp,
    onOpenChange,
    getOptionValue,
    getOptionLabel,
    isOptionDisabled,
    getOptionGroup,
    filter,
    limit,
    minCharsToOpen = 0,
    autoHighlight = false,
    creatable = false,
    onCreate,
    maxSelected,
    freeText = false,
    openOnFocus = false,
    debounceMs = 0,
    loading = false,
    disabled,
    readOnly,
    id,
    maxListboxHeight = 260,
  } = options;

  const listboxId = `${id}-listbox`;

  const rootRef = React.useRef<HTMLDivElement>(null);
  const controlRef = React.useRef<HTMLDivElement>(null);
  const listboxRef = React.useRef<HTMLUListElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // ── Accessors ─────────────────────────────────────────────────────────────
  // Default to the { value, label } shape. Cast through a minimal structural
  // type rather than `any` so a wrong option shape still fails at the call site.
  const labelOf = React.useCallback(
    (option: T): string =>
      getOptionLabel
        ? getOptionLabel(option)
        : String((option as { label?: unknown }).label ?? ''),
    [getOptionLabel],
  );
  const valueOf = React.useCallback(
    (option: T): string =>
      getOptionValue
        ? getOptionValue(option)
        : String((option as { value?: unknown }).value ?? ''),
    [getOptionValue],
  );
  const disabledOf = React.useCallback(
    (option: T): boolean =>
      isOptionDisabled
        ? isOptionDisabled(option)
        : Boolean((option as { disabled?: unknown }).disabled),
    [isOptionDisabled],
  );
  const groupOf = React.useCallback(
    (option: T): string | undefined =>
      getOptionGroup
        ? getOptionGroup(option)
        : ((option as { group?: string }).group ?? undefined),
    [getOptionGroup],
  );

  // ── Selection (controlled or not) ─────────────────────────────────────────
  const toArray = (v: T | T[] | null | undefined): T[] =>
    v == null ? [] : Array.isArray(v) ? v : [v];

  const selectionControlled = value !== undefined;
  const [internalSelected, setInternalSelected] = React.useState<T[]>(() =>
    toArray(defaultValue),
  );
  const selected = selectionControlled ? toArray(value) : internalSelected;

  const commitSelection = (next: T[]) => {
    if (!selectionControlled) setInternalSelected(next);
    onChange?.(multiple ? next : (next[0] ?? null));
  };

  // ── Query text (controlled or not) ────────────────────────────────────────
  const inputControlled = inputValueProp !== undefined;
  const [internalInput, setInternalInput] = React.useState('');
  const inputValue = inputControlled ? inputValueProp : internalInput;

  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  React.useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    [],
  );

  const commitInput = (next: string) => {
    if (!inputControlled) setInternalInput(next);
    if (inputControlled || !debounceMs) {
      onInputChange?.(next);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => onInputChange?.(next), debounceMs);
  };

  // ── Open state (controlled or not) ────────────────────────────────────────
  const openControlled = openProp !== undefined;
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = openControlled ? openProp : internalOpen;

  const setOpen = (next: boolean) => {
    if (next === open) return;
    if (!openControlled) setInternalOpen(next);
    onOpenChange?.(next);
    if (!next) setActiveIndex(-1);
  };

  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [placement, setPlacement] =
    React.useState<AutocompletePlacement>('bottom');

  // ── Derived list ──────────────────────────────────────────────────────────
  const selectedValues = new Set(selected.map(valueOf));

  let filtered =
    filter === false
      ? allOptions
      : filter
        ? filter(allOptions, inputValue)
        : defaultFilter(allOptions, inputValue, labelOf);

  if (typeof limit === 'number') filtered = filtered.slice(0, limit);

  const atMax =
    typeof maxSelected === 'number' && selected.length >= maxSelected;

  const query = inputValue.trim();
  const canCreate =
    creatable &&
    query.length > 0 &&
    !atMax &&
    !allOptions.some((o) => labelOf(o).toLowerCase() === query.toLowerCase());

  // Flatten into rows, inserting a heading the first time each group appears.
  const rows: AutocompleteRow<T>[] = [];
  let lastGroup: string | undefined;
  filtered.forEach((option, index) => {
    const group = groupOf(option);
    if (group && group !== lastGroup) {
      rows.push({
        kind: 'group',
        label: group,
        id: `${id}-group-${rows.length}`,
      });
    }
    lastGroup = group;
    rows.push({
      kind: 'option',
      option,
      index,
      id: `${id}-option-${index}`,
      // An option already chosen in multi-select can't be chosen again.
      disabled:
        disabledOf(option) || (atMax && !selectedValues.has(valueOf(option))),
      selected: selectedValues.has(valueOf(option)),
    });
  });

  // ── Navigation ────────────────────────────────────────────────────────────
  const isEnabled = (index: number) => {
    const option = filtered[index];
    if (!option) return false;
    return !(
      disabledOf(option) ||
      (atMax && !selectedValues.has(valueOf(option)))
    );
  };

  const firstEnabled = () => {
    for (let i = 0; i < filtered.length; i++) if (isEnabled(i)) return i;
    return -1;
  };
  const lastEnabled = () => {
    for (let i = filtered.length - 1; i >= 0; i--) if (isEnabled(i)) return i;
    return -1;
  };

  /** Step in `delta` direction, skipping disabled options and wrapping around. */
  const nextEnabled = (from: number, delta: number) => {
    if (filtered.length === 0) return -1;
    let cursor = from;
    for (let step = 0; step < filtered.length; step++) {
      cursor = cursor + delta;
      if (cursor < 0) cursor = filtered.length - 1;
      if (cursor >= filtered.length) cursor = 0;
      if (isEnabled(cursor)) return cursor;
    }
    return from;
  };

  /** Jump by a page, clamping rather than wrapping. */
  const pageBy = (delta: number) => {
    if (filtered.length === 0) return -1;
    const target = Math.max(
      0,
      Math.min(
        filtered.length - 1,
        (activeIndex < 0 ? 0 : activeIndex) + delta,
      ),
    );
    if (isEnabled(target)) return target;
    return nextEnabled(target, delta > 0 ? 1 : -1);
  };

  // ── Actions ───────────────────────────────────────────────────────────────
  const selectAt = (index: number) => {
    const option = filtered[index];
    if (!option || !isEnabled(index)) return;

    if (multiple) {
      const alreadyIn = selectedValues.has(valueOf(option));
      const next = alreadyIn
        ? selected.filter((o) => valueOf(o) !== valueOf(option))
        : [...selected, option];
      commitSelection(next);
      // Clear the query so the next search starts fresh, and stay open so more
      // can be picked.
      commitInput('');
      setActiveIndex(-1);
    } else {
      commitSelection([option]);
      commitInput(labelOf(option));
      setOpen(false);
    }
  };

  const removeSelected = (option: T) => {
    commitSelection(selected.filter((o) => valueOf(o) !== valueOf(option)));
  };

  const clear = () => {
    commitSelection([]);
    commitInput('');
    inputRef.current?.focus();
  };

  const create = () => {
    if (!canCreate) return;
    onCreate?.(query);
    commitInput(multiple ? '' : query);
    if (!multiple) setOpen(false);
  };

  // ── Keyboard ──────────────────────────────────────────────────────────────
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled || readOnly) return;

    // Alt+Arrow opens/closes without changing the highlight — the APG shortcut
    // for "show me the list" versus "move through it".
    if (event.altKey && event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) setOpen(true);
      return;
    }
    if (event.altKey && event.key === 'ArrowUp') {
      event.preventDefault();
      if (open) setOpen(false);
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!open) {
          setOpen(true);
          setActiveIndex(firstEnabled());
        } else {
          setActiveIndex(nextEnabled(activeIndex, 1));
        }
        return;

      case 'ArrowUp':
        event.preventDefault();
        if (!open) {
          setOpen(true);
          setActiveIndex(lastEnabled());
        } else {
          setActiveIndex(nextEnabled(activeIndex, -1));
        }
        return;

      // When closed, Home/End must keep their normal caret behaviour.
      case 'Home':
        if (!open) return;
        event.preventDefault();
        setActiveIndex(firstEnabled());
        return;

      case 'End':
        if (!open) return;
        event.preventDefault();
        setActiveIndex(lastEnabled());
        return;

      case 'PageDown':
        if (!open) return;
        event.preventDefault();
        setActiveIndex(pageBy(10));
        return;

      case 'PageUp':
        if (!open) return;
        event.preventDefault();
        setActiveIndex(pageBy(-10));
        return;

      case 'Enter':
        if (open && activeIndex >= 0) {
          event.preventDefault();
          selectAt(activeIndex);
        } else if (open && canCreate) {
          event.preventDefault();
          create();
        }
        // Otherwise deliberately not prevented, so Enter still submits a form.
        return;

      case 'Escape':
        // APG order: close first; only clear the text when already closed.
        if (open) {
          event.preventDefault();
          setOpen(false);
        } else if (inputValue) {
          event.preventDefault();
          commitInput('');
        }
        return;

      case 'Tab':
        // Close but never preventDefault — focus must be allowed to move on.
        // Deliberately does NOT commit the highlighted option: silently
        // selecting something on tab-out surprises people.
        if (open) setOpen(false);
        return;

      case 'Backspace':
        if (multiple && inputValue === '' && selected.length > 0) {
          removeSelected(selected[selected.length - 1]);
        }
        return;

      default:
        return;
    }
  };

  const onInputChangeEvent = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    commitInput(next);
    if (next.length >= minCharsToOpen) setOpen(true);
    else setOpen(false);
    setActiveIndex(-1);
  };

  const onFocus = () => {
    if (openOnFocus && !disabled && !readOnly) {
      if (inputValue.length >= minCharsToOpen) setOpen(true);
    }
  };

  const onBlur = () => {
    setOpen(false);
    setActiveIndex(-1);
    // Without this a rejected query lingers in the box, implying it's the value.
    if (!freeText) {
      if (multiple) {
        if (inputValue) commitInput('');
      } else {
        const label = selected[0] ? labelOf(selected[0]) : '';
        if (inputValue !== label) commitInput(label);
      }
    }
  };

  // ── Effects ───────────────────────────────────────────────────────────────

  // Auto-highlight the first option whenever the visible list changes.
  const filteredKey = filtered.map(valueOf).join(' ');
  React.useEffect(() => {
    if (!open || !autoHighlight) return;
    setActiveIndex(() => {
      for (let i = 0; i < filtered.length; i++) if (isEnabled(i)) return i;
      return -1;
    });
    // filteredKey stands in for the list contents; including `filtered` itself
    // would refire on every render since it's rebuilt each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoHighlight, filteredKey]);

  // Close on any pointer press outside the component.
  React.useEffect(() => {
    if (!open) return;
    const handler = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        if (!openControlled) setInternalOpen(false);
        onOpenChange?.(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, openControlled]);

  // Keep the highlighted option visible while arrowing through a long list.
  React.useEffect(() => {
    if (!open || activeIndex < 0) return;
    listboxRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  /*
   * Flip above the control when there isn't room below.
   *
   * This is the honest limit of a zero-dependency popover: it decides between
   * "below" and "above" from a bounding-rect measurement, and does nothing about
   * horizontal collisions or clipping ancestors. A listbox inside an
   * `overflow: hidden` container will still be cut off — documented rather than
   * hidden. Real collision handling needs a positioning engine.
   */
  React.useEffect(() => {
    if (!open) return;
    const measure = () => {
      const element = controlRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const needed = Math.min(maxListboxHeight, 220);
      setPlacement(
        spaceBelow < needed && spaceAbove > spaceBelow ? 'top' : 'bottom',
      );
    };
    measure();
    window.addEventListener('resize', measure);
    // Capture phase, so scrolling any ancestor re-measures too.
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, maxListboxHeight]);

  // ── Live-region text ──────────────────────────────────────────────────────
  const optionCount = rows.filter((r) => r.kind === 'option').length;
  const announcement = !open
    ? ''
    : loading
      ? 'Loading options'
      : optionCount === 0
        ? canCreate
          ? `Press Enter to create ${query}`
          : 'No results available'
        : `${optionCount} result${optionCount === 1 ? '' : 's'} available`;

  // ── Prop getters ──────────────────────────────────────────────────────────
  const getInputProps = (): ComboboxInputProps => ({
    id,
    role: 'combobox',
    // Native autofill would cover the listbox with the browser's own dropdown.
    autoComplete: 'off',
    'aria-expanded': open,
    'aria-controls': listboxId,
    'aria-autocomplete': 'list',
    'aria-activedescendant':
      open && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined,
    value: inputValue,
    disabled,
    readOnly,
    onChange: onInputChangeEvent,
    onKeyDown,
    onFocus,
    onBlur,
  });

  const getListboxProps = () => ({
    id: listboxId,
    role: 'listbox' as const,
    'aria-multiselectable': multiple ? (true as const) : undefined,
    ref: listboxRef,
    /*
     * The blur-vs-click race, solved.
     *
     * Pressing the mouse inside the listbox would move focus off the input,
     * firing blur — which closes the listbox — and the click would then land on
     * nothing. Preventing the default on mousedown stops focus moving at all, so
     * blur never fires and the subsequent click hits the option. (Preventing
     * mousedown does not suppress click.)
     */
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
  });

  const getOptionProps = (
    row: Extract<AutocompleteRow<T>, { kind: 'option' }>,
  ) => ({
    id: row.id,
    role: 'option' as const,
    'aria-selected': row.selected,
    'aria-disabled': row.disabled ? (true as const) : undefined,
    'data-index': row.index,
    onClick: () => selectAt(row.index),
    // Hovering moves the highlight, so mouse and keyboard agree on "active".
    onMouseMove: () => {
      if (!row.disabled && activeIndex !== row.index) setActiveIndex(row.index);
    },
  });

  return {
    open,
    inputValue,
    activeIndex,
    selected,
    filtered,
    rows,
    placement,
    canCreate,
    announcement,
    listboxId,
    rootRef,
    controlRef,
    listboxRef,
    inputRef,
    labelOf,
    valueOf,
    setOpen,
    selectAt,
    removeSelected,
    clear,
    create,
    getInputProps,
    getListboxProps,
    getOptionProps,
  };
}
