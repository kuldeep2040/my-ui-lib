import React from 'react';

/**
 * All of Menu's behaviour — open state, focus movement, keyboard handling, ARIA
 * wiring — with no markup. Split out for the same reasons as useCombobox: the
 * accessibility logic is the hard part and reads better on its own.
 *
 * Implements the ARIA menu-button pattern, which differs from the combobox
 * pattern in exactly one decisive way: **real DOM focus moves onto the items.**
 * A combobox must keep focus in its input so the user can keep typing, so it
 * points at the highlighted option with `aria-activedescendant`. A menu has
 * nothing to type into, and moving true focus is what gives us Enter/Space
 * activation, `:focus` styling and correct screen-reader announcement for free.
 *
 * Two hooks live here. `useMenu` owns a root menu; `useMenuSub` owns one
 * submenu's open state and hands back the extra keys a submenu needs
 * (ArrowRight to enter, ArrowLeft to leave). Everything else — arrowing,
 * typeahead, Home/End — is shared, because it is driven entirely by the DOM
 * rather than by per-menu state, so the same functions serve both.
 */

/** The four edges a dropdown can sit against. */
export type MenuSide = 'bottom' | 'top' | 'left' | 'right';
/** Where it lines up along that edge. */
export type MenuAlignment = 'start' | 'center' | 'end';
/** `side` on its own means centre-aligned, matching the usual convention. */
export type MenuPosition = MenuSide | `${MenuSide}-start` | `${MenuSide}-end`;
export type MenuTriggerMode = 'click' | 'hover' | 'click-hover';

/** Pointer coordinates a context menu was opened at, relative to the root. */
export interface MenuAnchor {
  x: number;
  y: number;
}

/**
 * Where focus goes once the dropdown has actually rendered. `'none'` is the
 * hover case: opening because a pointer crossed the target must not yank focus
 * off whatever the user was really working in.
 */
type FocusIntent = 'first' | 'last' | 'none';

/*
 * Items are found by querying the DOM rather than by having each item register
 * itself in a context-held array.
 *
 * The DOM is already an ordered, always-correct registry: it survives arbitrary
 * wrappers (`Menu.Sub`, `Menu.RadioGroup`, a consumer's own `<div>`), gets
 * conditional rendering right for free, and cannot drift out of sync the way a
 * parallel array can when children mount in a surprising order. The cost is a
 * querySelectorAll per keystroke, on a list of at most a few dozen nodes.
 */
const ITEM_SELECTOR =
  '[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"]';
const MENU_SELECTOR = '[role="menu"]';

const OPPOSITE: Record<MenuSide, MenuSide> = {
  bottom: 'top',
  top: 'bottom',
  left: 'right',
  right: 'left',
};

/** `'bottom-end'` → `{ side: 'bottom', alignment: 'end' }`. */
function parsePosition(position: MenuPosition): {
  side: MenuSide;
  alignment: MenuAlignment;
} {
  const dash = position.indexOf('-');
  if (dash === -1) {
    return { side: position as MenuSide, alignment: 'center' };
  }
  return {
    side: position.slice(0, dash) as MenuSide,
    alignment: position.slice(dash + 1) as MenuAlignment,
  };
}

/* ── Shared navigation ───────────────────────────────────────────────────────
 * These take the menu element itself, so a submenu navigates with exactly the
 * same code as the root. Nothing here reads state.
 */

/**
 * Focusable items belonging to `menu`, in DOM order.
 *
 * Disabled items are excluded, so the keyboard skips them — they stay visible
 * and announced via `aria-disabled`, they are simply not stops on the way past.
 *
 * The `closest` check is what keeps submenus separate. An open submenu's
 * dropdown is a DOM descendant of its parent's, so a bare `querySelectorAll`
 * would let the parent's arrow keys walk into the submenu's rows and its
 * typeahead match them. A submenu *target* is unaffected: it is an item in the
 * parent's own menu, so `closest` returns the parent and it stays a stop.
 */
function itemsWithin(menu: HTMLElement | null): HTMLElement[] {
  if (!menu) return [];
  return Array.from(menu.querySelectorAll<HTMLElement>(ITEM_SELECTOR)).filter(
    (element) =>
      element.getAttribute('aria-disabled') !== 'true' &&
      element.closest(MENU_SELECTOR) === menu,
  );
}

function focusAt(list: HTMLElement[], index: number): void {
  const element = list[index];
  if (element) element.focus();
}

/** Step through `menu`'s items, wrapping at both ends unless `loop` is off. */
function focusStep(menu: HTMLElement | null, delta: number, loop: boolean) {
  const list = itemsWithin(menu);
  if (list.length === 0) return;

  const from = list.indexOf(document.activeElement as HTMLElement);
  // With focus not yet on an item, ArrowDown means "the first" and ArrowUp
  // "the last", which falls out of starting one step behind either end.
  const start = from === -1 ? (delta > 0 ? -1 : 0) : from;
  const next = loop
    ? (start + delta + list.length) % list.length
    : Math.min(Math.max(start + delta, 0), list.length - 1);
  focusAt(list, next);
}

/**
 * The text typeahead matches against.
 *
 * Menu.Item wraps its children in `[data-menu-label]`, and that subtree is
 * preferred over the whole item: sections and a chevron also live inside the
 * button, so a text or emoji leftSection would otherwise sit at the front of
 * `textContent` and stop any prefix from ever matching.
 */
function labelOf(element: HTMLElement): string {
  const label = element.querySelector('[data-menu-label]');
  return ((label ?? element).textContent ?? '').trim().toLowerCase();
}

/** Does this key event belong to `menu`, or to a submenu nested inside it? */
function ownsEvent(event: React.KeyboardEvent<HTMLElement>): boolean {
  return (
    (event.target as HTMLElement).closest(MENU_SELECTOR) === event.currentTarget
  );
}

/** Printable key with no modifier — the kind that drives typeahead. */
function isTypeaheadKey(event: React.KeyboardEvent<HTMLElement>): boolean {
  return (
    event.key.length === 1 &&
    // Space is an activation key on a <button> item and must reach it.
    event.key !== ' ' &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey
  );
}

/** A per-menu typeahead buffer. Root and each submenu get their own. */
function useTypeahead(timeout: number) {
  const buffer = React.useRef('');
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (menu: HTMLElement | null, char: string): void => {
    const list = itemsWithin(menu);
    if (list.length === 0) return;

    buffer.current += char.toLowerCase();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      buffer.current = '';
    }, timeout);

    const query = buffer.current;
    const from = list.indexOf(document.activeElement as HTMLElement);

    /*
     * A single character starts searching *after* the current item, so pressing
     * "s" repeatedly cycles through every item beginning with S. Once the buffer
     * is longer the search restarts at the current item, so continuing to type
     * refines the match already found instead of skipping past it.
     */
    const start = query.length === 1 ? from + 1 : Math.max(from, 0);

    for (let step = 0; step < list.length; step++) {
      const element = list[(start + step + list.length) % list.length];
      if (labelOf(element).startsWith(query)) {
        element.focus();
        return;
      }
    }
  };
}

/** Hover-intent timer shared by the root's and each submenu's hover handling. */
function useHoverTimer() {
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const clear = React.useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  React.useEffect(() => clear, [clear]);

  return {
    clear,
    after: (delay: number, run: () => void) => {
      clear();
      timer.current = setTimeout(run, delay);
    },
  };
}

/* ── Root menu ─────────────────────────────────────────────────────────────── */

export interface UseMenuOptions {
  /** Used to derive stable ids for the target and the dropdown. */
  id: string;
  /** Controlled open state. */
  opened?: boolean;
  defaultOpened?: boolean;
  onChange?: (opened: boolean) => void;
  /** Fired alongside `onChange`, for consumers that only care about one edge. */
  onOpen?: () => void;
  onClose?: () => void;
  /** Disables the target; the menu cannot be opened. */
  disabled?: boolean;
  /** How long typed characters accumulate before the search buffer resets. */
  typeaheadTimeout?: number;
  /** Only used to decide whether the dropdown should flip to the opposite side. */
  maxHeight?: number;
  /** Which edge to sit against, and where along it. */
  position?: MenuPosition;
  /** Gap between target and dropdown, in pixels. Feeds the flip measurement. */
  offset?: number;
  /** What opens the menu. */
  trigger?: MenuTriggerMode;
  /** Hover intent, in milliseconds. Only used by the hover triggers. */
  openDelay?: number;
  closeDelay?: number;
  /** Wrap around the ends when arrowing. */
  loop?: boolean;
  /** Default for whether activating an item closes the menu. */
  closeOnItemClick?: boolean;
  closeOnClickOutside?: boolean;
  closeOnEscape?: boolean;
  /** Send focus back to the target when the menu closes. */
  returnFocus?: boolean;
  /**
   * `0` makes items reachable with Tab, for a navigation menu that behaves more
   * like a list of links than like an application menu.
   */
  menuItemTabIndex?: -1 | 0;
}

/** Per-item behaviour, supplied by each item component to `getItemProps`. */
export interface MenuItemBehaviour {
  role?: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
  /**
   * Ticked state, for the two checkable roles. Set here rather than by the item
   * component so that a role requiring `aria-checked` can never be rendered
   * without it — ARIA treats a `menuitemcheckbox` with no checked state as
   * malformed, and nothing would report it.
   */
  checked?: boolean;
  disabled?: boolean;
  /** Close the menu after activating. Defaults to the root's `closeOnItemClick`. */
  closeMenuOnClick?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  onMouseMove?: React.MouseEventHandler<HTMLButtonElement>;
}

export interface UseMenuResult {
  opened: boolean;
  /** Resolved edge, after any flip. */
  side: MenuSide;
  alignment: MenuAlignment;
  menuId: string;
  targetId: string;
  disabled: boolean;
  /** Set while the menu was opened by right-click, cleared on any other open. */
  anchor: MenuAnchor | null;

  // Written as RefObject<T> rather than RefObject<T | null> so these stay
  // assignable to `ref` props — React 18's Ref<T> does not accept the latter.
  rootRef: React.RefObject<HTMLDivElement>;
  /** Whatever Menu.Target cloned onto, or Menu.ContextMenu's wrapper. */
  targetRef: React.RefObject<HTMLElement>;
  menuRef: React.RefObject<HTMLDivElement>;
  /** Set by Menu.Search when one is rendered; it then owns the opening focus. */
  searchRef: React.RefObject<HTMLInputElement>;

  setOpened: (opened: boolean) => void;
  /** Open at pointer coordinates instead of against the target. */
  openAt: (anchor: MenuAnchor) => void;
  /**
   * `restoreFocus` sends focus back to the target. True for Escape, Tab and
   * selection — the keyboard user must land somewhere predictable. False for an
   * outside click, where the user has already chosen where to go and pulling
   * focus back would fight them. The `returnFocus` option overrides both.
   */
  close: (restoreFocus?: boolean) => void;

  /** Hover handlers for the wrapper. Empty unless a hover trigger is set. */
  getRootProps: () => React.HTMLAttributes<HTMLDivElement>;
  getTargetProps: () => React.HTMLAttributes<HTMLElement> & {
    id: string;
    'aria-haspopup': 'menu';
    'aria-expanded': boolean;
    'aria-controls': string | undefined;
  };
  getDropdownProps: () => React.HTMLAttributes<HTMLDivElement> & {
    id: string;
    role: 'menu';
    'aria-labelledby': string | undefined;
  };
  getItemProps: (
    behaviour: MenuItemBehaviour,
  ) => React.ButtonHTMLAttributes<HTMLButtonElement> & {
    type: 'button';
    role: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
    tabIndex: -1 | 0;
    'aria-checked': boolean | undefined;
    'aria-disabled': true | undefined;
  };
}

export function useMenu(options: UseMenuOptions): UseMenuResult {
  const {
    id,
    opened: openedProp,
    defaultOpened = false,
    onChange,
    onOpen,
    onClose,
    disabled = false,
    typeaheadTimeout = 500,
    maxHeight = 300,
    position,
    offset = 4,
    trigger = 'click',
    openDelay = 0,
    closeDelay = 100,
    loop = true,
    closeOnItemClick = true,
    closeOnClickOutside = true,
    closeOnEscape = true,
    returnFocus = true,
    menuItemTabIndex = -1,
  } = options;

  const targetId = `${id}-target`;
  const menuId = `${id}-dropdown`;

  const rootRef = React.useRef<HTMLDivElement>(null);
  const targetRef = React.useRef<HTMLElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  const openedControlled = openedProp !== undefined;
  const [internalOpened, setInternalOpened] = React.useState(defaultOpened);
  const opened = openedControlled ? openedProp : internalOpened;

  const [anchor, setAnchor] = React.useState<MenuAnchor | null>(null);

  // What the consumer asked for, before any flip.
  const requested = position ? parsePosition(position) : null;
  const requestedSide: MenuSide = requested?.side ?? 'bottom';
  const alignment: MenuAlignment = requested?.alignment ?? 'start';

  const [flipped, setFlipped] = React.useState(false);
  const side = flipped ? OPPOSITE[requestedSide] : requestedSide;

  // The dropdown is not in the DOM at the moment a key is pressed, so the item
  // to focus cannot be focused from the handler — the intent is recorded here
  // and an effect acts on it after the commit.
  const pendingFocus = React.useRef<FocusIntent | null>(null);

  const hover = useHoverTimer();
  const typeahead = useTypeahead(typeaheadTimeout);

  const setOpened = (next: boolean) => {
    if (next === opened) return;
    if (!openedControlled) setInternalOpened(next);
    onChange?.(next);
    if (next) onOpen?.();
    else onClose?.();
  };

  /** Open against the target, discarding any stale right-click coordinates. */
  const openFrom = (focus: FocusIntent) => {
    pendingFocus.current = focus;
    setAnchor(null);
    setOpened(true);
  };

  const openAt = (next: MenuAnchor) => {
    // Focus goes to the first row: a right-click is a deliberate request for
    // the menu, unlike a pointer merely crossing a hover target.
    pendingFocus.current = 'first';
    setAnchor(next);
    setOpened(true);
  };

  const close = (restoreFocus = true) => {
    // A pending hover-open would otherwise reopen the menu a moment after
    // Escape closed it.
    hover.clear();
    if (opened) {
      if (!openedControlled) setInternalOpened(false);
      onChange?.(false);
      onClose?.();
    }
    // Synchronous, and deliberately not inside the `if`: the focus has to move
    // before the browser processes the key's default action. See the Tab case.
    if (restoreFocus && returnFocus) targetRef.current?.focus();
  };

  // ── Keyboard ──────────────────────────────────────────────────────────────
  const onTargetKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (disabled) return;

    /*
     * Enter and Space are deliberately absent: on a real <button> they already
     * fire a click, which the target's onClick turns into an open. Handling
     * them here as well would open and immediately re-close.
     */
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const intent = event.key === 'ArrowDown' ? 'first' : 'last';
        /*
         * Already open means a hover opened it and focus is still out here, so
         * the post-commit effect will not run again — move focus now instead.
         */
        if (opened) {
          const list = itemsWithin(menuRef.current);
          focusAt(list, intent === 'first' ? 0 : list.length - 1);
        } else {
          openFrom(intent);
        }
        return;
      }

      case 'Escape':
        if (opened && closeOnEscape) {
          event.preventDefault();
          close();
        }
        return;

      default:
        return;
    }
  };

  const onDropdownKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    // A submenu handles its own keys. Its dropdown is a DOM descendant of this
    // one, so without this guard every key pressed inside it would be handled
    // twice — once there and again here.
    if (!ownsEvent(event)) return;

    const menu = event.currentTarget;
    // Arrows and Escape still work from inside the search box, but the keys
    // that edit text — printable characters, Home, End — must be left to it.
    const fromSearch = event.target === searchRef.current;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusStep(menu, 1, loop);
        return;

      case 'ArrowUp':
        event.preventDefault();
        focusStep(menu, -1, loop);
        return;

      case 'Home':
        if (fromSearch) return;
        event.preventDefault();
        focusAt(itemsWithin(menu), 0);
        return;

      case 'End': {
        if (fromSearch) return;
        event.preventDefault();
        const list = itemsWithin(menu);
        focusAt(list, list.length - 1);
        return;
      }

      case 'Escape':
        if (!closeOnEscape) return;
        /*
         * preventDefault does more than stop a scroll here. A Menu inside a
         * Modal sits inside a native <dialog>, whose Escape handling is the
         * browser's own — and preventing the default on this keydown is what
         * stops one Escape from closing both the menu and the dialog.
         */
        event.preventDefault();
        close();
        return;

      case 'Tab':
        /*
         * Never prevented — Tab must be allowed to move focus onward.
         *
         * Focusing the target synchronously, before the browser computes the
         * default action, is what makes the next stop the element *after* the
         * target rather than nothing at all: the dropdown is about to unmount,
         * and a tab sequence computed from a node that is disappearing lands on
         * the body. Shift+Tab lands before the target, equally correctly.
         */
        close();
        return;

      default:
        if (!fromSearch && isTypeaheadKey(event)) {
          event.preventDefault();
          typeahead(menu, event.key);
        }
        return;
    }
  };

  // ── Effects ───────────────────────────────────────────────────────────────

  // Move focus into the dropdown once it exists. Defaults to the first item, so
  // a mouse-opened menu is immediately arrow-navigable too.
  React.useEffect(() => {
    if (!opened) return;
    const intent = pendingFocus.current ?? 'first';
    pendingFocus.current = null;
    if (intent === 'none') return;

    /*
     * A search box takes the opening focus when there is one. Sending it to the
     * first row instead would route the user's first keystrokes into typeahead,
     * which is the one thing a searchable menu must not do.
     */
    if (searchRef.current) {
      searchRef.current.focus();
      return;
    }

    const list = itemsWithin(menuRef.current);
    focusAt(list, intent === 'last' ? list.length - 1 : 0);
    // The refs above are refs, not state, so they are intentionally not deps.
  }, [opened]);

  // Close on any pointer press outside the component, without stealing focus.
  React.useEffect(() => {
    if (!opened || !closeOnClickOutside) return;
    const handler = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      if (!openedControlled) setInternalOpened(false);
      onChange?.(false);
      onClose?.();
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, openedControlled, closeOnClickOutside]);

  /*
   * Flip to the opposite side when there isn't room on the requested one.
   *
   * The same honest limit as Autocomplete's listbox: a bounding-rect
   * measurement choosing between one side and its opposite, with nothing done
   * about clipping ancestors. A menu inside an `overflow: hidden` container will
   * still be cut off, and the two horizontal sides are not flipped at all —
   * both need a positioning engine, which this library does not have.
   */
  React.useEffect(() => {
    if (!opened) return;
    if (requestedSide === 'left' || requestedSide === 'right') {
      setFlipped(false);
      return;
    }
    const measure = () => {
      const element = targetRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - offset;
      const above = rect.top - offset;
      const needed = Math.min(maxHeight, 220);
      const [preferred, other] =
        requestedSide === 'top' ? [above, below] : [below, above];
      setFlipped(preferred < needed && other > preferred);
    };
    measure();
    window.addEventListener('resize', measure);
    // Capture phase, so scrolling any ancestor re-measures too.
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [opened, maxHeight, requestedSide, offset]);

  // ── Prop getters ──────────────────────────────────────────────────────────
  const hoverOpens = trigger === 'hover' || trigger === 'click-hover';

  /*
   * The handlers sit on the wrapper, not the target, and that is the whole
   * trick: the dropdown is a child of the wrapper, so moving the pointer from
   * target to dropdown never leaves it and there is no gap to bridge with a
   * "safe triangle".
   */
  const getRootProps = (): React.HTMLAttributes<HTMLDivElement> =>
    hoverOpens
      ? {
          onPointerEnter: () => {
            if (disabled) return;
            hover.after(openDelay, () => openFrom('none'));
          },
          onPointerLeave: () => {
            hover.after(closeDelay, () => {
              // Never restores focus: the pointer has wandered off, and the
              // keyboard user it would serve is not the one who did this.
              close(false);
            });
          },
        }
      : {};

  const getTargetProps = () => ({
    id: targetId,
    'aria-haspopup': 'menu' as const,
    'aria-expanded': opened,
    // Only while open: pointing at an element that isn't in the DOM is a
    // dangling reference some screen readers report as an error.
    'aria-controls': opened ? menuId : undefined,
    onClick: () => {
      if (disabled) return;
      if (opened) {
        /*
         * In pure hover mode a click does NOT close. The pointer is by
         * definition already on the target, so hovering has just opened the
         * menu and treating the click as a toggle would shut it the instant a
         * mouse user tried to click through to it. Click still opens, below —
         * dropping it entirely is what makes a hover menu unreachable by touch.
         */
        if (trigger === 'hover') return;
        // Focus is already on the target — the click put it there.
        close(false);
      } else {
        openFrom('first');
      }
    },
    onKeyDown: onTargetKeyDown,
  });

  const getDropdownProps = () => ({
    id: menuId,
    role: 'menu' as const,
    // The target's own text names the menu, which is what a screen reader
    // announces on entry — "Actions menu" rather than just "menu". A context
    // menu has no such text, so Menu.Dropdown supplies an aria-label instead.
    'aria-labelledby': anchor ? undefined : targetId,
    // Navigation is handled here, not per item: keydowns from the focused item
    // bubble to this node, so one handler covers every item including ones a
    // consumer wrapped in markup of their own.
    onKeyDown: onDropdownKeyDown,
  });

  const getItemProps = (behaviour: MenuItemBehaviour) => {
    const {
      role = 'menuitem',
      checked,
      disabled: itemDisabled,
      // Plain items follow the root's `closeOnItemClick` (you picked an action
      // and it is done); checkbox and radio items pass false explicitly, since
      // toggling several in a row is the point.
      closeMenuOnClick = closeOnItemClick,
      onClick,
      onMouseMove,
    } = behaviour;

    return {
      type: 'button' as const,
      role,
      // -1 by default: focus is moved programmatically, and Tab is defined to
      // leave the menu entirely rather than walk through it.
      tabIndex: menuItemTabIndex,
      // Omitted entirely for a plain menuitem, where a checked state would be
      // meaningless, and always present for the two checkable roles.
      'aria-checked': role === 'menuitem' ? undefined : Boolean(checked),
      /*
       * aria-disabled, never the `disabled` attribute. A disabled <button> is
       * dropped from the accessibility tree, so a screen-reader user would never
       * learn the item exists; this way it is announced as present-but-disabled.
       * The trade-off is that clicks still arrive, hence the guard below.
       */
      'aria-disabled': itemDisabled ? (true as const) : undefined,
      onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
        if (itemDisabled) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
        if (closeMenuOnClick) close();
      },
      onMouseMove: (event: React.MouseEvent<HTMLButtonElement>) => {
        onMouseMove?.(event);
        /*
         * Hover moves real focus, so the mouse and the keyboard share one
         * "current item" and two rows can never look active at once. mousemove
         * rather than mouseenter, so a menu opening under a stationary cursor
         * does not have its focused item yanked out from under the keyboard.
         */
        if (!itemDisabled && document.activeElement !== event.currentTarget) {
          event.currentTarget.focus();
        }
      },
    };
  };

  return {
    opened,
    side,
    alignment,
    menuId,
    targetId,
    disabled,
    anchor,
    rootRef,
    targetRef,
    menuRef,
    searchRef,
    setOpened,
    openAt,
    close,
    getRootProps,
    getTargetProps,
    getDropdownProps,
    getItemProps,
  };
}

/* ── Submenu ───────────────────────────────────────────────────────────────── */

export interface UseMenuSubOptions {
  /** Used to derive stable ids for the submenu target and dropdown. */
  id: string;
  openDelay?: number;
  closeDelay?: number;
  typeaheadTimeout?: number;
  loop?: boolean;
  disabled?: boolean;
}

export interface UseMenuSubResult {
  opened: boolean;
  subId: string;
  subTargetId: string;
  /** Resolved horizontal edge, after any flip away from the viewport border. */
  side: 'left' | 'right';

  wrapperRef: React.RefObject<HTMLDivElement>;
  targetRef: React.RefObject<HTMLElement>;
  menuRef: React.RefObject<HTMLDivElement>;

  close: (restoreFocus?: boolean) => void;

  getWrapperProps: () => React.HTMLAttributes<HTMLDivElement>;
  getSubTargetProps: () => React.HTMLAttributes<HTMLElement> & {
    id: string;
    'aria-haspopup': 'menu';
    'aria-expanded': boolean;
    'aria-controls': string | undefined;
  };
  getSubDropdownProps: () => React.HTMLAttributes<HTMLDivElement> & {
    id: string;
    role: 'menu';
    'aria-labelledby': string;
  };
}

/**
 * One submenu's open state, plus the two keys that make a submenu a submenu:
 * ArrowRight enters it, ArrowLeft leaves. Everything else is the shared
 * navigation above, operating on the submenu's own dropdown element.
 *
 * Deliberately not a second `useMenu`. A submenu has no target of its own to
 * measure against a viewport edge, no click-outside handling (the root's
 * covers the whole tree) and no controlled-open contract — reusing the root
 * hook would mean disabling three of its behaviours at every call site.
 */
export function useMenuSub(options: UseMenuSubOptions): UseMenuSubResult {
  const {
    id,
    openDelay = 100,
    closeDelay = 150,
    typeaheadTimeout = 500,
    loop = true,
    disabled = false,
  } = options;

  const subId = `${id}-sub`;
  const subTargetId = `${id}-sub-target`;

  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const targetRef = React.useRef<HTMLElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const [opened, setOpened] = React.useState(false);
  const [flipped, setFlipped] = React.useState(false);
  const side = flipped ? 'left' : 'right';

  const pendingFocus = React.useRef<FocusIntent | null>(null);
  const hover = useHoverTimer();
  const typeahead = useTypeahead(typeaheadTimeout);

  const open = (focus: FocusIntent) => {
    if (disabled) return;
    pendingFocus.current = focus;
    setOpened(true);
  };

  const close = (restoreFocus = true) => {
    hover.clear();
    setOpened(false);
    // Back onto the row that owns the submenu, so ArrowLeft returns the user
    // exactly where ArrowRight took them from.
    if (restoreFocus) targetRef.current?.focus();
  };

  React.useEffect(() => {
    if (!opened) return;
    const intent = pendingFocus.current ?? 'none';
    pendingFocus.current = null;
    if (intent === 'none') return;

    const list = itemsWithin(menuRef.current);
    focusAt(list, intent === 'last' ? list.length - 1 : 0);
  }, [opened]);

  /*
   * Flip to the left when a right-opening submenu would run off the screen.
   *
   * Same honest limit as the root's vertical flip: one bounding-rect
   * measurement, nothing done about clipping ancestors. Note that a scrolling
   * parent dropdown *will* clip a submenu — `overflow-y: auto` creates a
   * clipping context, and escaping it needs a portal.
   */
  React.useEffect(() => {
    if (!opened) return;
    const measure = () => {
      const target = targetRef.current;
      const menu = menuRef.current;
      if (!target || !menu) return;
      const rect = target.getBoundingClientRect();
      const width = menu.offsetWidth;
      setFlipped(
        rect.right + width > window.innerWidth && rect.left - width > 0,
      );
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [opened]);

  /*
   * Hover handlers go on the wrapper for the same reason the root's do: the
   * submenu dropdown is a child of it, so travelling from the row to the
   * submenu never leaves the element. The visual gap between them is bridged in
   * CSS by a transparent strip on the dropdown — the zero-dependency stand-in
   * for a safe-triangle polygon.
   */
  const getWrapperProps = (): React.HTMLAttributes<HTMLDivElement> => ({
    onPointerEnter: () => {
      if (disabled) return;
      hover.after(openDelay, () => open('none'));
    },
    onPointerLeave: () => {
      hover.after(closeDelay, () => setOpened(false));
    },
    /*
     * Arrowing past a submenu's row in the parent must not leave the submenu
     * hanging open beside an unrelated item. React's onBlur is focusout, so it
     * bubbles and `relatedTarget` is whatever is gaining focus — inside the
     * wrapper (the submenu itself) means the user went *in*, not away.
     */
    onBlur: (event: React.FocusEvent<HTMLDivElement>) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
        return;
      }
      hover.clear();
      setOpened(false);
    },
  });

  const getSubTargetProps = () => ({
    id: subTargetId,
    'aria-haspopup': 'menu' as const,
    'aria-expanded': opened,
    'aria-controls': opened ? subId : undefined,
    onClick: () => {
      if (disabled) return;
      // Toggling would fight the hover triggers, which have very likely already
      // opened this submenu by the time a pointer reaches it to click.
      open('first');
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key !== 'ArrowRight') return;
      event.preventDefault();
      // Stopped so an enclosing submenu does not read the same key as a request
      // to open *itself* one level further out.
      event.stopPropagation();
      open('first');
    },
  });

  const getSubDropdownProps = () => ({
    id: subId,
    role: 'menu' as const,
    'aria-labelledby': subTargetId,
    onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!ownsEvent(event)) return;
      const menu = event.currentTarget;

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          focusStep(menu, 1, loop);
          return;

        case 'ArrowUp':
          event.preventDefault();
          focusStep(menu, -1, loop);
          return;

        case 'Home':
          event.preventDefault();
          focusAt(itemsWithin(menu), 0);
          return;

        case 'End': {
          event.preventDefault();
          const list = itemsWithin(menu);
          focusAt(list, list.length - 1);
          return;
        }

        case 'ArrowLeft':
        case 'Escape':
          event.preventDefault();
          /*
           * Stopped, and this is the load-bearing part: both keys mean "leave
           * this submenu", and letting either reach the root dropdown would
           * close the entire menu instead of stepping out one level.
           */
          event.stopPropagation();
          close();
          return;

        case 'Tab':
          // Left alone entirely, so it bubbles to the root and closes the lot.
          return;

        default:
          if (isTypeaheadKey(event)) {
            event.preventDefault();
            typeahead(menu, event.key);
          }
          return;
      }
    },
  });

  return {
    opened,
    subId,
    subTargetId,
    side,
    wrapperRef,
    targetRef,
    menuRef,
    close,
    getWrapperProps,
    getSubTargetProps,
    getSubDropdownProps,
  };
}
