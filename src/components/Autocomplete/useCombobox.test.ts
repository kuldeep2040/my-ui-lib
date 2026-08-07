import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type React from 'react';
import { useCombobox, type UseComboboxOptions } from './useCombobox';

/**
 * These test the combobox STATE MACHINE, not the markup.
 *
 * Because all behaviour lives in the hook, the keyboard logic can be driven by
 * handing `onKeyDown` a minimal event object — no rendering, no DOM, no
 * simulated clicks. That directness is the main practical payoff of separating
 * behaviour from markup.
 */

type Fruit = {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
};

const FRUITS: Fruit[] = [
  { value: 'apple', label: 'Apple', group: 'Common' },
  { value: 'banana', label: 'Banana', group: 'Common' },
  { value: 'cherry', label: 'Cherry', group: 'Common' },
  { value: 'durian', label: 'Durian', group: 'Exotic', disabled: true },
  { value: 'elderberry', label: 'Elderberry', group: 'Exotic' },
  { value: 'fig', label: 'Fig', group: 'Exotic' },
];

function setup(options: Partial<UseComboboxOptions<Fruit>> = {}) {
  return renderHook(() =>
    useCombobox<Fruit>({ options: FRUITS, id: 'test', ...options }),
  );
}

/** A keyboard event with only the fields the hook reads. */
function keyEvent(key: string, altKey = false) {
  return {
    key,
    altKey,
    preventDefault: vi.fn(),
  } as unknown as React.KeyboardEvent<HTMLInputElement> & {
    preventDefault: ReturnType<typeof vi.fn>;
  };
}

/** Type into the combobox the way onChange would. */
function type(
  result: { current: ReturnType<typeof useCombobox<Fruit>> },
  value: string,
) {
  act(() => {
    result.current
      .getInputProps()
      .onChange({ target: { value } } as React.ChangeEvent<HTMLInputElement>);
  });
}

function press(
  result: { current: ReturnType<typeof useCombobox<Fruit>> },
  key: string,
  altKey = false,
) {
  act(() => {
    result.current.getInputProps().onKeyDown(keyEvent(key, altKey));
  });
}

const activeLabel = (r: { current: ReturnType<typeof useCombobox<Fruit>> }) =>
  r.current.activeIndex >= 0
    ? r.current.filtered[r.current.activeIndex].label
    : null;

describe('useCombobox — opening and closing', () => {
  it('starts closed with nothing highlighted', () => {
    const { result } = setup();
    expect(result.current.open).toBe(false);
    expect(result.current.activeIndex).toBe(-1);
  });

  it('ArrowDown opens and highlights the first option', () => {
    const { result } = setup();
    press(result, 'ArrowDown');
    expect(result.current.open).toBe(true);
    expect(activeLabel(result)).toBe('Apple');
  });

  it('ArrowUp opens and highlights the last option', () => {
    const { result } = setup();
    press(result, 'ArrowUp');
    expect(activeLabel(result)).toBe('Fig');
  });

  it('Alt+ArrowDown opens WITHOUT highlighting anything', () => {
    const { result } = setup();
    press(result, 'ArrowDown', true);
    expect(result.current.open).toBe(true);
    expect(result.current.activeIndex).toBe(-1);
  });

  it('Alt+ArrowUp closes', () => {
    const { result } = setup();
    press(result, 'ArrowDown');
    press(result, 'ArrowUp', true);
    expect(result.current.open).toBe(false);
  });
});

describe('useCombobox — navigation', () => {
  it('skips disabled options', () => {
    const { result } = setup();
    press(result, 'ArrowDown'); // Apple
    press(result, 'ArrowDown'); // Banana
    press(result, 'ArrowDown'); // Cherry
    press(result, 'ArrowDown'); // Durian is disabled → Elderberry
    expect(activeLabel(result)).toBe('Elderberry');
  });

  it('wraps from last to first and back', () => {
    const { result } = setup();
    press(result, 'ArrowUp'); // opens at Fig (last)
    press(result, 'ArrowDown'); // wraps
    expect(activeLabel(result)).toBe('Apple');
    press(result, 'ArrowUp'); // wraps back
    expect(activeLabel(result)).toBe('Fig');
  });

  it('Home and End jump to the first and last ENABLED option', () => {
    const { result } = setup();
    press(result, 'ArrowDown');
    press(result, 'End');
    expect(activeLabel(result)).toBe('Fig');
    press(result, 'Home');
    expect(activeLabel(result)).toBe('Apple');
  });

  it('leaves Home and End alone while closed, so the caret still moves', () => {
    const { result } = setup();
    const event = keyEvent('Home');
    act(() => result.current.getInputProps().onKeyDown(event));
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(result.current.open).toBe(false);
  });
});

describe('useCombobox — filtering', () => {
  it('filters on label, case-insensitively', () => {
    const { result } = setup();
    type(result, 'ERR');
    expect(result.current.filtered.map((f) => f.label)).toEqual([
      'Cherry',
      'Elderberry',
    ]);
  });

  it('opens on typing', () => {
    const { result } = setup();
    type(result, 'a');
    expect(result.current.open).toBe(true);
  });

  it('does not auto-highlight by default', () => {
    const { result } = setup();
    type(result, 'a');
    expect(result.current.activeIndex).toBe(-1);
  });

  it('highlights the first match when autoHighlight is on', () => {
    const { result } = setup({ autoHighlight: true });
    type(result, 'err');
    expect(activeLabel(result)).toBe('Cherry');
  });

  it('filter={false} passes options straight through, for server-side search', () => {
    const { result } = setup({ filter: false });
    type(result, 'zzzz');
    expect(result.current.filtered).toHaveLength(FRUITS.length);
  });

  it('accepts a custom filter', () => {
    const { result } = setup({
      filter: (options, query) =>
        options.filter((o) => o.label.startsWith(query)),
    });
    type(result, 'C');
    expect(result.current.filtered.map((f) => f.label)).toEqual(['Cherry']);
  });

  it('limit caps how many options are rendered', () => {
    const { result } = setup({ limit: 2 });
    press(result, 'ArrowDown');
    expect(result.current.filtered).toHaveLength(2);
  });

  it('minCharsToOpen keeps the list shut until the query is long enough', () => {
    const { result } = setup({ minCharsToOpen: 3 });
    type(result, 'ap');
    expect(result.current.open).toBe(false);
    type(result, 'app');
    expect(result.current.open).toBe(true);
  });
});

describe('useCombobox — single select', () => {
  it('Enter selects the highlighted option, closes, and shows its label', () => {
    const onChange = vi.fn();
    const { result } = setup({ onChange });
    press(result, 'ArrowDown');
    press(result, 'Enter');
    expect(onChange).toHaveBeenCalledWith(FRUITS[0]);
    expect(result.current.open).toBe(false);
    expect(result.current.inputValue).toBe('Apple');
  });

  it('does NOT swallow Enter when nothing is highlighted, so forms still submit', () => {
    const { result } = setup();
    press(result, 'ArrowDown', true); // open, nothing active
    const event = keyEvent('Enter');
    act(() => result.current.getInputProps().onKeyDown(event));
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('refuses to select a disabled option', () => {
    const onChange = vi.fn();
    const { result } = setup({ onChange });
    press(result, 'ArrowDown');
    act(() => result.current.selectAt(3)); // Durian, disabled
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('useCombobox — Escape precedence', () => {
  it('closes first, and only clears the text once already closed', () => {
    const { result } = setup();
    type(result, 'ap');
    expect(result.current.open).toBe(true);

    press(result, 'Escape');
    expect(result.current.open).toBe(false);
    // The query must survive the first Escape.
    expect(result.current.inputValue).toBe('ap');

    press(result, 'Escape');
    expect(result.current.inputValue).toBe('');
  });
});

describe('useCombobox — Tab', () => {
  it('closes without committing the highlighted option', () => {
    const onChange = vi.fn();
    const { result } = setup({ onChange });
    press(result, 'ArrowDown');
    press(result, 'Tab');
    expect(result.current.open).toBe(false);
    // Silently selecting on tab-out is the behaviour we deliberately avoid.
    expect(onChange).not.toHaveBeenCalled();
  });

  it('never preventDefaults, so focus can move on', () => {
    const { result } = setup();
    press(result, 'ArrowDown');
    const event = keyEvent('Tab');
    act(() => result.current.getInputProps().onKeyDown(event));
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

describe('useCombobox — multi select', () => {
  it('accumulates selections and clears the query after each', () => {
    const onChange = vi.fn();
    const { result } = setup({ multiple: true, onChange });
    press(result, 'ArrowDown');
    press(result, 'Enter');
    expect(onChange).toHaveBeenLastCalledWith([FRUITS[0]]);
    expect(result.current.inputValue).toBe('');

    press(result, 'ArrowDown');
    press(result, 'ArrowDown');
    press(result, 'Enter');
    expect(onChange).toHaveBeenLastCalledWith([FRUITS[0], FRUITS[1]]);
  });

  it('selecting an already-selected option removes it', () => {
    const onChange = vi.fn();
    const { result } = setup({
      multiple: true,
      defaultValue: [FRUITS[0]],
      onChange,
    });
    press(result, 'ArrowDown');
    act(() => result.current.selectAt(0));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('Backspace removes the last chip when the query is empty', () => {
    const onChange = vi.fn();
    const { result } = setup({
      multiple: true,
      defaultValue: [FRUITS[0], FRUITS[1]],
      onChange,
    });
    press(result, 'Backspace');
    expect(onChange).toHaveBeenLastCalledWith([FRUITS[0]]);
  });

  it('Backspace does nothing while there is still a query to delete', () => {
    const onChange = vi.fn();
    const { result } = setup({
      multiple: true,
      defaultValue: [FRUITS[0]],
      onChange,
    });
    type(result, 'x');
    press(result, 'Backspace');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('maxSelected blocks further selections', () => {
    const onChange = vi.fn();
    const { result } = setup({
      multiple: true,
      maxSelected: 1,
      defaultValue: [FRUITS[0]],
      onChange,
    });
    press(result, 'ArrowDown');
    act(() => result.current.selectAt(1)); // Banana, not yet selected
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is announced as multiselectable', () => {
    const { result } = setup({ multiple: true });
    expect(result.current.getListboxProps()['aria-multiselectable']).toBe(true);
    const single = setup();
    expect(
      single.result.current.getListboxProps()['aria-multiselectable'],
    ).toBeUndefined();
  });
});

describe('useCombobox — creatable', () => {
  it('offers creation only for a query that matches no existing label', () => {
    const { result } = setup({ creatable: true });
    type(result, 'Apple');
    expect(result.current.canCreate).toBe(false);
    type(result, 'Mango');
    expect(result.current.canCreate).toBe(true);
  });

  it('Enter creates when nothing is highlighted', () => {
    const onCreate = vi.fn();
    const { result } = setup({ creatable: true, onCreate });
    type(result, 'Mango');
    press(result, 'Enter');
    expect(onCreate).toHaveBeenCalledWith('Mango');
  });

  it('never offers creation for an empty query', () => {
    const { result } = setup({ creatable: true });
    expect(result.current.canCreate).toBe(false);
  });
});

describe('useCombobox — ARIA output', () => {
  it('describes itself as a combobox controlling the listbox', () => {
    const { result } = setup();
    const props = result.current.getInputProps();
    expect(props.role).toBe('combobox');
    expect(props['aria-autocomplete']).toBe('list');
    expect(props['aria-expanded']).toBe(false);
    expect(props['aria-controls']).toBe('test-listbox');
  });

  it('points aria-activedescendant at the highlighted option only while open', () => {
    const { result } = setup();
    expect(
      result.current.getInputProps()['aria-activedescendant'],
    ).toBeUndefined();
    press(result, 'ArrowDown');
    expect(result.current.getInputProps()['aria-activedescendant']).toBe(
      'test-option-0',
    );
    press(result, 'Escape');
    expect(
      result.current.getInputProps()['aria-activedescendant'],
    ).toBeUndefined();
  });

  it('announces the result count, and says so when there are none', () => {
    const { result } = setup();
    press(result, 'ArrowDown');
    expect(result.current.announcement).toBe('6 results available');
    type(result, 'zzz');
    expect(result.current.announcement).toBe('No results available');
  });

  it('announces loading instead of a count', () => {
    const { result } = setup({ loading: true });
    press(result, 'ArrowDown');
    expect(result.current.announcement).toBe('Loading options');
  });

  it('singularises a single result', () => {
    const { result } = setup();
    type(result, 'Fig');
    expect(result.current.announcement).toBe('1 result available');
  });
});

describe('useCombobox — grouping', () => {
  it('inserts a heading row the first time each group appears', () => {
    const { result } = setup();
    press(result, 'ArrowDown');
    const groups = result.current.rows.filter((r) => r.kind === 'group');
    expect(groups.map((g) => (g.kind === 'group' ? g.label : ''))).toEqual([
      'Common',
      'Exotic',
    ]);
  });

  it('keeps option indices aligned with the filtered array, not the row list', () => {
    const { result } = setup();
    press(result, 'ArrowDown');
    const options = result.current.rows.filter((r) => r.kind === 'option');
    expect(options.map((o) => (o.kind === 'option' ? o.index : -1))).toEqual([
      0, 1, 2, 3, 4, 5,
    ]);
  });
});

describe('useCombobox — controlled usage', () => {
  it('does not mutate its own selection when value is controlled', () => {
    const onChange = vi.fn();
    const { result } = setup({ value: FRUITS[0], onChange });
    press(result, 'ArrowDown');
    press(result, 'ArrowDown');
    press(result, 'Enter');
    // It reports the change but the displayed selection stays the prop's.
    expect(onChange).toHaveBeenCalled();
    expect(result.current.selected).toEqual([FRUITS[0]]);
  });

  it('honours a controlled open prop', () => {
    const onOpenChange = vi.fn();
    const { result } = setup({ open: true, onOpenChange });
    expect(result.current.open).toBe(true);
    press(result, 'Escape');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    // Still open, because the prop hasn't changed.
    expect(result.current.open).toBe(true);
  });

  it('normalises a single controlled value into the selected array', () => {
    const { result } = setup({ value: FRUITS[2] });
    expect(result.current.selected).toEqual([FRUITS[2]]);
  });

  it('treats null as an empty selection', () => {
    const { result } = setup({ value: null });
    expect(result.current.selected).toEqual([]);
  });
});

describe('useCombobox — custom option shapes', () => {
  type User = { id: number; name: string; away?: boolean };
  const USERS: User[] = [
    { id: 1, name: 'Ada' },
    { id: 2, name: 'Alan', away: true },
  ];

  it('uses the supplied accessors for label, value and disabled', () => {
    const { result } = renderHook(() =>
      useCombobox<User>({
        options: USERS,
        id: 'u',
        getOptionLabel: (u) => u.name,
        getOptionValue: (u) => String(u.id),
        isOptionDisabled: (u) => Boolean(u.away),
      }),
    );

    act(() => {
      result.current.getInputProps().onKeyDown(keyEvent('ArrowDown') as never);
    });
    // Alan is away, so the highlight must land on Ada and go no further.
    expect(result.current.labelOf(result.current.filtered[0])).toBe('Ada');
    act(() => {
      result.current.getInputProps().onKeyDown(keyEvent('ArrowDown') as never);
    });
    expect(result.current.activeIndex).toBe(0);
  });
});
