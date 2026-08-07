import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';
import { mergeRefs } from '../../utils/mergeRefs';
import {
  useMenu,
  useMenuSub,
  type MenuAlignment,
  type MenuPosition,
  type MenuSide,
  type MenuTriggerMode,
  type UseMenuSubResult,
} from './useMenu';

/**
 * Menu — a target that opens a list of actions.
 *
 * Compound rather than a single `items` prop, because menu rows are not one
 * shape: plain actions, checkbox items, a radio set, submenus, dividers and
 * labels all live in the same dropdown. Modelling that as data means an options
 * array with a `kind` discriminant and a prop for every row feature, which is
 * strictly worse than letting JSX say it.
 *
 * The API follows Mantine's Menu — `Menu.Target` / `Menu.Dropdown`,
 * `opened`/`onChange`, `leftSection`/`rightSection`, `closeMenuOnClick` — so
 * that anyone who has used that library already knows this one. Three of
 * Mantine's props are deliberately absent, because they need a positioning
 * engine this library will not take a dependency on: `withinPortal`,
 * `withArrow` and floating-ui `middlewares`. Positioning here is in-flow, the
 * same approach Autocomplete's listbox uses.
 *
 * State lives in `useMenu` and reaches the rows through context, so a consumer
 * can wrap rows in their own markup and navigation still works — see the note
 * on DOM-order item lookup in useMenu.ts.
 */

/** Corner and elevation values name this library's tokens, not a t-shirt scale. */
export type MenuRadius = 'sm' | 'md' | 'lg' | 'pill';
export type MenuShadow = 'none' | 'card' | 'popover';

/**
 * Mantine's `color` takes any theme colour name. This library has no theme
 * palette — it has semantic tokens — so the accepted values are the same four
 * Alert uses, plus the brand colour. `color="danger"` is the `color="red"` of
 * the Mantine examples.
 */
export type MenuItemColor =
  'primary' | 'danger' | 'success' | 'warning' | 'info';

const dropdownClass = variants({
  base: 'uilib-menu__dropdown',
  variants: {
    side: {
      bottom: 'uilib-menu__dropdown--down',
      top: 'uilib-menu__dropdown--up',
      left: 'uilib-menu__dropdown--left',
      right: 'uilib-menu__dropdown--right',
    },
    alignment: {
      start: 'uilib-menu__dropdown--start',
      center: 'uilib-menu__dropdown--center',
      end: 'uilib-menu__dropdown--end',
    },
    radius: {
      sm: 'uilib-menu__dropdown--radius-sm',
      md: 'uilib-menu__dropdown--radius-md',
      lg: 'uilib-menu__dropdown--radius-lg',
      pill: 'uilib-menu__dropdown--radius-pill',
    },
    shadow: {
      none: 'uilib-menu__dropdown--shadow-none',
      card: 'uilib-menu__dropdown--shadow-card',
      popover: 'uilib-menu__dropdown--shadow-popover',
    },
    /** Pinned to pointer coordinates rather than to an edge of the target. */
    anchored: { true: 'uilib-menu__dropdown--anchored' },
  },
  defaults: { side: 'bottom', alignment: 'start' },
});

const itemClass = variants({
  base: 'uilib-menu__item',
  variants: {
    color: {
      primary: 'uilib-menu__item--primary',
      danger: 'uilib-menu__item--danger',
      success: 'uilib-menu__item--success',
      warning: 'uilib-menu__item--warning',
      info: 'uilib-menu__item--info',
    },
  },
});

/* ── Context ───────────────────────────────────────────────────────────────── */

type MenuContextValue = ReturnType<typeof useMenu> & {
  maxHeight: number;
  offset: number;
  width: number | string | undefined;
  radius: MenuRadius | undefined;
  shadow: MenuShadow | undefined;
  zIndex: number | undefined;
  keepMounted: boolean;
};

const MenuContext = React.createContext<MenuContextValue | null>(null);

function useMenuContext(component: string): MenuContextValue {
  const context = React.useContext(MenuContext);
  // A clear message beats the alternative, which is a null-property crash
  // somewhere inside a prop getter with no hint about the real mistake.
  if (!context) {
    throw new Error(`<${component}> must be rendered inside <Menu>.`);
  }
  return context;
}

const MenuSubContext = React.createContext<UseMenuSubResult | null>(null);

function useMenuSubContext(component: string): UseMenuSubResult {
  const context = React.useContext(MenuSubContext);
  if (!context) {
    throw new Error(`<${component}> must be rendered inside <Menu.Sub>.`);
  }
  return context;
}

interface MenuRadioContextValue {
  value: string | undefined;
  onChange: ((value: string) => void) | undefined;
}

const MenuRadioContext = React.createContext<MenuRadioContextValue | null>(
  null,
);

interface MenuCheckboxGroupContextValue {
  value: string[];
  toggle: (value: string) => void;
}

const MenuCheckboxGroupContext =
  React.createContext<MenuCheckboxGroupContextValue | null>(null);

/* ── Shared child helpers ──────────────────────────────────────────────────── */

/** Compose a consumer's handler with ours, rather than replacing it. */
function compose<E>(
  theirs: ((event: E) => void) | undefined,
  ours: ((event: E) => void) | undefined,
): (event: E) => void {
  return (event) => {
    theirs?.(event);
    ours?.(event);
  };
}

interface ItemBodyProps {
  /**
   * The checkbox/radio tick slot. `undefined` omits the slot entirely (a plain
   * item has no indicator column); `null` renders it empty, which is what keeps
   * ticked and unticked rows sharing one left edge.
   */
  indicator?: React.ReactNode;
  leftSection?: React.ReactNode;
  rightSection?: React.ReactNode;
  children?: React.ReactNode;
}

/*
 * The sections are hidden from assistive tech, so the item's accessible name is
 * exactly its label. A leading glyph and a trailing "⌘K" are decoration; the
 * shortcut is announced through `aria-keyshortcuts` instead, which is the
 * attribute that actually means it. Anything a screen-reader user must hear
 * belongs in the label.
 */
function ItemBody({
  indicator,
  leftSection,
  rightSection,
  children,
}: ItemBodyProps) {
  return (
    <>
      {indicator !== undefined && (
        <span className="uilib-menu__indicator" aria-hidden="true">
          {indicator}
        </span>
      )}
      {leftSection != null && (
        <span
          className="uilib-menu__section uilib-menu__section--left"
          aria-hidden="true"
        >
          {leftSection}
        </span>
      )}
      {/* data-menu-label is what typeahead matches against — see labelOf() in
          useMenu.ts. Without it a text section would end up in the item's
          textContent and shadow the word the user is typing. */}
      <span className="uilib-menu__label" data-menu-label="">
        {children}
      </span>
      {rightSection != null && (
        <span
          className="uilib-menu__section uilib-menu__section--right"
          aria-hidden="true"
        >
          {rightSection}
        </span>
      )}
    </>
  );
}

/** A string section is very likely a shortcut hint, so announce it as one. */
function keyshortcutsOf(rightSection: React.ReactNode): string | undefined {
  return typeof rightSection === 'string' ? rightSection : undefined;
}

/* ── Root ──────────────────────────────────────────────────────────────────── */

export interface MenuOwnProps {
  /** Controlled open state. Omit to let the menu manage its own. */
  opened?: boolean;
  defaultOpened?: boolean;
  onChange?: (opened: boolean) => void;
  /** Convenience edges of `onChange`, for consumers that only need one. */
  onOpen?: () => void;
  onClose?: () => void;
  /** Disable the target so the menu cannot be opened. */
  disabled?: boolean;
  /**
   * Which edge of the target the dropdown sits against, and where along it.
   * A bare side is centred.
   */
  position?: MenuPosition;
  /** Scroll the dropdown past this height. Also decides when it flips. */
  maxHeight?: number;
  /** Dropdown width. `'target'` matches the target's own width. */
  width?: number | string | 'target';
  /** Corner rounding. */
  radius?: MenuRadius;
  /** Elevation. */
  shadow?: MenuShadow;
  /** Gap between target and dropdown, in pixels. */
  offset?: number;
  /** Stacking order of the dropdown. */
  zIndex?: number;
  /** What opens the menu. */
  trigger?: MenuTriggerMode;
  /** Hover intent, in milliseconds. Only used by the hover triggers. */
  openDelay?: number;
  closeDelay?: number;
  /** Wrap around the ends when arrowing. */
  loop?: boolean;
  /** Whether activating an item closes the menu. Per-item `closeMenuOnClick` wins. */
  closeOnItemClick?: boolean;
  closeOnClickOutside?: boolean;
  closeOnEscape?: boolean;
  /** Send focus back to the target when the menu closes. */
  returnFocus?: boolean;
  /**
   * Keep the dropdown in the DOM while closed, hidden with the `hidden`
   * attribute. Off by default: a menu left mounted is a set of duplicate ids
   * and stale rows waiting to be found. Turn it on when the dropdown holds
   * state that must survive a close, such as a scroll position.
   */
  keepMounted?: boolean;
  /** `0` makes items Tab-reachable, for a navigation menu rather than an app menu. */
  menuItemTabIndex?: -1 | 0;
  /** How long typed characters accumulate before the search buffer resets. */
  typeaheadTimeout?: number;
}

/**
 * `onChange` is narrowed from the DOM one, which fires on form input and means
 * something entirely different.
 */
export interface MenuProps
  extends
    MenuOwnProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {}

/**
 * The positioning context and the state owner. Renders a wrapper `<div>` — the
 * dropdown is absolutely positioned against it, the same in-flow approach
 * Autocomplete's listbox uses.
 */
export const MenuRoot = React.forwardRef<HTMLDivElement, MenuProps>(
  function Menu(
    {
      opened,
      defaultOpened,
      onChange,
      onOpen,
      onClose,
      disabled,
      position,
      maxHeight = 300,
      width,
      radius,
      shadow,
      offset = 4,
      zIndex,
      trigger,
      openDelay,
      closeDelay,
      loop,
      closeOnItemClick,
      closeOnClickOutside,
      closeOnEscape,
      returnFocus,
      keepMounted = false,
      menuItemTabIndex,
      typeaheadTimeout,
      className,
      children,
      ...rest
    },
    ref,
  ) {
    const generated = React.useId();
    const menu = useMenu({
      id: `uilib-${generated}`,
      opened,
      defaultOpened,
      onChange,
      onOpen,
      onClose,
      disabled,
      typeaheadTimeout,
      maxHeight,
      position,
      offset,
      trigger,
      openDelay,
      closeDelay,
      loop,
      closeOnItemClick,
      closeOnClickOutside,
      closeOnEscape,
      returnFocus,
      menuItemTabIndex,
    });

    const context = React.useMemo(
      () => ({
        ...menu,
        maxHeight,
        offset,
        width,
        radius,
        shadow,
        zIndex,
        keepMounted,
      }),
      // `menu` is rebuilt every render (its prop getters close over current
      // state), so memoising on it is pointless — listing the values that
      // actually change keeps the intent readable.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [
        menu.opened,
        menu.side,
        menu.alignment,
        menu.disabled,
        menu.anchor,
        maxHeight,
        offset,
        width,
        radius,
        shadow,
        zIndex,
        keepMounted,
      ],
    );

    const rootProps = menu.getRootProps();

    return (
      <div
        // `rest` first, so the hover handlers win: a consumer's own
        // onPointerEnter on the root would otherwise replace the one that opens
        // the menu, silently disabling `trigger="hover"`.
        {...rest}
        {...rootProps}
        ref={mergeRefs(ref, menu.rootRef)}
        className={cx('uilib-menu', className)}
        // Exposed so consumers can style a target chevron or similar without
        // needing the open state in React.
        data-opened={menu.opened || undefined}
        style={{
          // Lets CSS place the dropdown without every rule repeating a fallback.
          ['--uilib-menu-offset' as string]: `${offset}px`,
          // Only meaningful for a context menu; harmless otherwise.
          ['--uilib-menu-x' as string]: `${menu.anchor?.x ?? 0}px`,
          ['--uilib-menu-y' as string]: `${menu.anchor?.y ?? 0}px`,
          ...rest.style,
        }}
      >
        <MenuContext.Provider value={context}>{children}</MenuContext.Provider>
      </div>
    );
  },
);

/* ── Target ────────────────────────────────────────────────────────────────── */

export type MenuTargetProps = React.HTMLAttributes<HTMLElement>;

/**
 * Projects the open/close wiring onto its single element child.
 *
 * There is no `asChild` flag and no fallback `<button>`, because cloning is the
 * only mode: rendering this library's Button from inside Menu is not an option
 * — Menu.css would then depend on `.uilib-btn` from Button.css, and
 * `my-ui-lib/menu/styles.css` must render correctly imported on its own. Hand
 * in whatever you want to be the target:
 *
 *   <Menu.Target><Button variant="secondary">Actions</Button></Menu.Target>
 *
 * For a plain one with no Button import, `.uilib-menu__target` is a bare
 * target style this stylesheet does define.
 */
export const MenuTarget = React.forwardRef<HTMLElement, MenuTargetProps>(
  function MenuTarget({ children, className, ...rest }, ref) {
    const menu = useMenuContext('Menu.Target');
    const targetProps = menu.getTargetProps();

    if (!React.isValidElement(children)) {
      throw new Error('<Menu.Target> expects exactly one element child.');
    }

    const child = children as React.ReactElement<Record<string, unknown>>;
    const childProps = child.props as React.HTMLAttributes<HTMLElement> & {
      ref?: React.Ref<HTMLElement>;
    };

    // React 18 keeps `ref` off props, React 19 moved it on. Read both so the
    // child's own ref survives either way.
    const childRef =
      childProps.ref ??
      (child as unknown as { ref?: React.Ref<HTMLElement> }).ref;

    return React.cloneElement(child, {
      ...rest,
      ...targetProps,
      className: cx(childProps.className, className),
      ref: mergeRefs<HTMLElement>(ref, menu.targetRef, childRef),
      // Composed, not replaced: a consumer's own handler on the child has to
      // keep firing, or wrapping it in Menu.Target silently breaks their code.
      onClick: compose(childProps.onClick, targetProps.onClick),
      onKeyDown: compose(childProps.onKeyDown, targetProps.onKeyDown),
    } as Record<string, unknown>);
  },
);

/* ── ContextMenu ───────────────────────────────────────────────────────────── */

export interface MenuContextMenuOwnProps {
  /** Give the browser's own context menu back. */
  disabled?: boolean;
  /** How long a touch must be held to count as a right-click, in milliseconds. */
  longPressDelay?: number;
}

export interface MenuContextMenuProps
  extends MenuContextMenuOwnProps, React.HTMLAttributes<HTMLDivElement> {}

/**
 * Replaces `Menu.Target`: right-clicking anywhere inside opens the dropdown at
 * the pointer instead of against an edge.
 *
 * The wrapper is `tabIndex={-1}` purely so `returnFocus` has somewhere to land.
 * Without it, closing a context menu drops focus on `<body>` — there is no
 * target button to go back to the way there is for a normal menu.
 */
export const MenuContextMenu = React.forwardRef<
  HTMLDivElement,
  MenuContextMenuProps
>(function MenuContextMenu(
  {
    disabled = false,
    longPressDelay = 500,
    className,
    children,
    onContextMenu,
    ...rest
  },
  ref,
) {
  const menu = useMenuContext('Menu.ContextMenu');
  const pressTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const cancelPress = React.useCallback(() => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = undefined;
  }, []);

  React.useEffect(() => cancelPress, [cancelPress]);

  /*
   * Coordinates are stored relative to the root wrapper, not the viewport,
   * because that wrapper is the dropdown's containing block. Storing viewport
   * coordinates would put the menu in the right place only when the wrapper
   * happened to sit at the top-left of the page.
   */
  const openAtPointer = (clientX: number, clientY: number) => {
    const rect = menu.rootRef.current?.getBoundingClientRect();
    menu.openAt({
      x: clientX - (rect?.left ?? 0),
      y: clientY - (rect?.top ?? 0),
    });
  };

  return (
    <div
      {...rest}
      ref={ref}
      tabIndex={-1}
      className={cx('uilib-menu__context-target', className)}
      onContextMenu={(event) => {
        onContextMenu?.(event);
        if (disabled) return;
        event.preventDefault();
        openAtPointer(event.clientX, event.clientY);
      }}
      onPointerDown={(event) => {
        rest.onPointerDown?.(event);
        // Touch only. A long mouse press is not a gesture anyone expects to
        // open a menu, and it would fight text selection.
        if (disabled || event.pointerType !== 'touch') return;
        const { clientX, clientY } = event;
        cancelPress();
        pressTimer.current = setTimeout(
          () => openAtPointer(clientX, clientY),
          longPressDelay,
        );
      }}
      onPointerMove={compose(rest.onPointerMove, cancelPress)}
      onPointerUp={compose(rest.onPointerUp, cancelPress)}
      onPointerCancel={compose(rest.onPointerCancel, cancelPress)}
    >
      {children}
    </div>
  );
});

/* ── Dropdown ──────────────────────────────────────────────────────────────── */

export type MenuDropdownProps = React.HTMLAttributes<HTMLDivElement>;

export const MenuDropdown = React.forwardRef<HTMLDivElement, MenuDropdownProps>(
  function MenuDropdown({ className, style, children, ...rest }, ref) {
    const menu = useMenuContext('Menu.Dropdown');

    // Unmounted while closed rather than hidden, unless `keepMounted` asks
    // otherwise: there is no live region to keep alive here, and a menu left in
    // the DOM is a set of tab stops and duplicate ids waiting to be found.
    if (!menu.opened && !menu.keepMounted) return null;

    const dropdownProps = menu.getDropdownProps();
    const anchored = menu.anchor != null;

    /*
     * `'target'` becomes 100% rather than a measured pixel value: the wrapper
     * is `inline-block`, so it is already exactly the target's width and the
     * dropdown can size against it with no measuring at all.
     */
    const width = menu.width === 'target' ? '100%' : menu.width;

    return (
      <div
        // `rest` first, deliberately: the role, the label wiring and the
        // navigation handler below must not be overridable by a stray prop.
        {...rest}
        {...dropdownProps}
        // A context menu has no target text to be named by, so it names itself.
        // Read from `rest` so a consumer's own label still wins.
        aria-label={
          rest['aria-label'] ?? (anchored ? 'Context menu' : undefined)
        }
        hidden={!menu.opened}
        ref={mergeRefs(ref, menu.menuRef)}
        className={dropdownClass({
          side: menu.side,
          alignment: menu.alignment,
          radius: menu.radius,
          shadow: menu.shadow,
          anchored,
          className,
        })}
        style={{
          maxHeight: menu.maxHeight,
          width,
          // The stylesheet's min-width would otherwise quietly win over any
          // width narrower than it.
          minWidth: width != null ? 0 : undefined,
          zIndex: menu.zIndex,
          ...style,
        }}
      >
        {children}
      </div>
    );
  },
);

/* ── Item ──────────────────────────────────────────────────────────────────── */

export interface MenuItemOwnProps {
  /** Announced as disabled and skipped by the keyboard, but still visible. */
  disabled?: boolean;
  /** Semantic accent for the row. `'danger'` is the destructive one. */
  color?: MenuItemColor;
  /** Leading content. Decorative — it is hidden from assistive tech. */
  leftSection?: React.ReactNode;
  /** Trailing content such as `⌘E`. A string is also exposed as `aria-keyshortcuts`. */
  rightSection?: React.ReactNode;
  /** Close the menu after activating. Defaults to the root's `closeOnItemClick`. */
  closeMenuOnClick?: boolean;
}

/**
 * Three native attributes are omitted, because ours mean something narrower and
 * an interface cannot narrow a member it inherits:
 *
 *  - `disabled` — ours maps to `aria-disabled`; inheriting the real attribute
 *                 would let a consumer set the one thing this component
 *                 deliberately avoids. See the note in `getItemProps`.
 *  - `color`    — the legacy presentational attribute. Ours is a token name.
 *  - `type`     — always `'button'`, so the item never submits a surrounding form.
 *  - `role`     — always one of the three menuitem roles, chosen by which item
 *                 component you rendered.
 */
export interface MenuItemProps
  extends
    MenuItemOwnProps,
    Omit<
      React.ButtonHTMLAttributes<HTMLButtonElement>,
      'type' | 'role' | 'disabled' | 'color'
    > {}

export const MenuItem = React.forwardRef<HTMLButtonElement, MenuItemProps>(
  function MenuItem(
    {
      disabled,
      color,
      leftSection,
      rightSection,
      closeMenuOnClick,
      className,
      children,
      onClick,
      onMouseMove,
      ...rest
    },
    ref,
  ) {
    const menu = useMenuContext('Menu.Item');
    const itemProps = menu.getItemProps({
      disabled,
      closeMenuOnClick,
      onClick,
      onMouseMove,
    });

    return (
      <button
        {...rest}
        {...itemProps}
        ref={ref}
        className={itemClass({ color, className })}
        // The visible hint is decoration; this is the attribute that actually
        // tells assistive tech about the shortcut.
        aria-keyshortcuts={keyshortcutsOf(rightSection)}
      >
        <ItemBody leftSection={leftSection} rightSection={rightSection}>
          {children}
        </ItemBody>
      </button>
    );
  },
);

/* ── Indicators ────────────────────────────────────────────────────────────── */

/*
 * Rendered only when checked, rather than hidden with CSS. The wrapping
 * `.uilib-menu__indicator` span keeps its width either way, so nothing shifts
 * when a box is ticked — and there is no invisible-but-present glyph to explain.
 */
const CheckIndicator = (
  <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
    <path
      d="M2.5 6.2l2.3 2.3 4.7-4.9"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </svg>
);

const DotIndicator = (
  <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
    <circle cx="6" cy="6" r="2.75" fill="currentColor" />
  </svg>
);

const ChevronIndicator = (
  <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
    <path
      d="M4.5 2.5l4 3.5-4 3.5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </svg>
);

/* ── CheckboxItem / CheckboxGroup ──────────────────────────────────────────── */

export interface MenuCheckboxItemOwnProps {
  /** Controlled tick state. Omit and use `defaultChecked` for uncontrolled. */
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  /** Identifies the item inside a `Menu.CheckboxGroup`, which then owns its state. */
  value?: string;
}

/**
 * `value` is omitted from the native side as well as `onChange`: on a `<button>`
 * it is the form-submission value, and ours identifies the item to its group.
 */
export interface MenuCheckboxItemProps
  extends
    MenuCheckboxItemOwnProps,
    Omit<MenuItemProps, 'onChange' | 'defaultChecked' | 'value'> {}

export const MenuCheckboxItem = React.forwardRef<
  HTMLButtonElement,
  MenuCheckboxItemProps
>(function MenuCheckboxItem(
  {
    checked,
    defaultChecked = false,
    onChange,
    value,
    disabled,
    color,
    leftSection,
    rightSection,
    // Toggling two or three boxes in a row is the normal use, so a checkbox item
    // does not dismiss the menu the way a plain action does.
    closeMenuOnClick = false,
    className,
    children,
    onClick,
    onMouseMove,
    ...rest
  },
  ref,
) {
  const menu = useMenuContext('Menu.CheckboxItem');
  const group = React.useContext(MenuCheckboxGroupContext);

  const isControlled = checked !== undefined;
  const [innerChecked, setInnerChecked] = React.useState(defaultChecked);

  /*
   * Three sources, in priority order: an enclosing group, an explicit `checked`
   * prop, then this item's own state. The group wins because opting into one is
   * an explicit statement that the group holds the state.
   */
  const inGroup = group != null && value !== undefined;
  const isChecked = inGroup
    ? group.value.includes(value)
    : isControlled
      ? checked
      : innerChecked;

  return (
    <button
      {...rest}
      {...menu.getItemProps({
        role: 'menuitemcheckbox',
        checked: isChecked,
        disabled,
        closeMenuOnClick,
        onClick: (event) => {
          onClick?.(event);
          if (inGroup) group.toggle(value);
          else if (!isControlled) setInnerChecked(!isChecked);
          onChange?.(!isChecked);
        },
        onMouseMove,
      })}
      ref={ref}
      className={itemClass({ color, className })}
      aria-keyshortcuts={keyshortcutsOf(rightSection)}
    >
      <ItemBody
        indicator={isChecked ? CheckIndicator : null}
        leftSection={leftSection}
        rightSection={rightSection}
      >
        {children}
      </ItemBody>
    </button>
  );
});

export interface MenuCheckboxGroupOwnProps {
  /** Values of the ticked items. Omit and use `defaultValue` for uncontrolled. */
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  /** Heading for the set, wired to the group with `aria-labelledby`. */
  label?: React.ReactNode;
}

export interface MenuCheckboxGroupProps
  extends
    MenuCheckboxGroupOwnProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {}

/** Holds the ticked set for the `Menu.CheckboxItem`s inside it. */
export const MenuCheckboxGroup = React.forwardRef<
  HTMLDivElement,
  MenuCheckboxGroupProps
>(function MenuCheckboxGroup(
  { value, defaultValue, onChange, label, className, children, ...rest },
  ref,
) {
  const generated = React.useId();
  const labelId = `uilib-${generated}-label`;

  const isControlled = value !== undefined;
  const [innerValue, setInnerValue] = React.useState<string[]>(
    defaultValue ?? [],
  );
  const selected = isControlled ? value : innerValue;

  const context = React.useMemo<MenuCheckboxGroupContextValue>(
    () => ({
      value: selected,
      toggle: (item) => {
        const next = selected.includes(item)
          ? selected.filter((entry) => entry !== item)
          : [...selected, item];
        if (!isControlled) setInnerValue(next);
        onChange?.(next);
      },
    }),
    [selected, isControlled, onChange],
  );

  return (
    <div
      {...rest}
      ref={ref}
      role="group"
      aria-labelledby={label != null ? labelId : undefined}
      className={cx('uilib-menu__group', className)}
    >
      {label != null && (
        <div className="uilib-menu__label-row" id={labelId}>
          {label}
        </div>
      )}
      <MenuCheckboxGroupContext.Provider value={context}>
        {children}
      </MenuCheckboxGroupContext.Provider>
    </div>
  );
});

/* ── RadioGroup / RadioItem ────────────────────────────────────────────────── */

export interface MenuRadioGroupOwnProps {
  /** The selected item's value. Omit and use `defaultValue` for uncontrolled. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Heading for the set, wired to the group with `aria-labelledby`. */
  label?: React.ReactNode;
}

export interface MenuRadioGroupProps
  extends
    MenuRadioGroupOwnProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {}

export const MenuRadioGroup = React.forwardRef<
  HTMLDivElement,
  MenuRadioGroupProps
>(function MenuRadioGroup(
  { value, defaultValue, onChange, label, className, children, ...rest },
  ref,
) {
  const generated = React.useId();
  const labelId = `uilib-${generated}-label`;

  const isControlled = value !== undefined;
  const [innerValue, setInnerValue] = React.useState(defaultValue);
  const selected = isControlled ? value : innerValue;

  const context = React.useMemo<MenuRadioContextValue>(
    () => ({
      value: selected,
      onChange: (next) => {
        if (!isControlled) setInnerValue(next);
        onChange?.(next);
      },
    }),
    [selected, isControlled, onChange],
  );

  return (
    <div
      {...rest}
      ref={ref}
      role="group"
      aria-labelledby={label != null ? labelId : undefined}
      className={cx('uilib-menu__group', className)}
    >
      {label != null && (
        <div className="uilib-menu__label-row" id={labelId}>
          {label}
        </div>
      )}
      <MenuRadioContext.Provider value={context}>
        {children}
      </MenuRadioContext.Provider>
    </div>
  );
});

export interface MenuRadioItemOwnProps {
  /** Compared against the group's value to decide the checked state. */
  value: string;
  onChange?: (checked: boolean) => void;
}

/** Same narrowing as MenuCheckboxItemProps — see the note there. */
export interface MenuRadioItemProps
  extends MenuRadioItemOwnProps, Omit<MenuItemProps, 'onChange' | 'value'> {}

export const MenuRadioItem = React.forwardRef<
  HTMLButtonElement,
  MenuRadioItemProps
>(function MenuRadioItem(
  {
    value,
    onChange,
    disabled,
    color,
    leftSection,
    rightSection,
    // Same reasoning as CheckboxItem: switching between options is often
    // exploratory, so the menu stays put.
    closeMenuOnClick = false,
    className,
    children,
    onClick,
    onMouseMove,
    ...rest
  },
  ref,
) {
  const menu = useMenuContext('Menu.RadioItem');
  const radio = React.useContext(MenuRadioContext);
  if (!radio) {
    throw new Error(
      '<Menu.RadioItem> must be rendered inside <Menu.RadioGroup>.',
    );
  }

  const checked = radio.value === value;

  return (
    <button
      {...rest}
      {...menu.getItemProps({
        role: 'menuitemradio',
        checked,
        disabled,
        closeMenuOnClick,
        onClick: (event) => {
          onClick?.(event);
          radio.onChange?.(value);
          onChange?.(true);
        },
        onMouseMove,
      })}
      ref={ref}
      className={itemClass({ color, className })}
      aria-keyshortcuts={keyshortcutsOf(rightSection)}
    >
      <ItemBody
        indicator={checked ? DotIndicator : null}
        leftSection={leftSection}
        rightSection={rightSection}
      >
        {children}
      </ItemBody>
    </button>
  );
});

/* ── Label / Divider / Group ───────────────────────────────────────────────── */

export type MenuLabelProps = React.HTMLAttributes<HTMLDivElement>;

/**
 * A heading between rows, exactly as Mantine has it.
 *
 * Worth knowing what it does not do: inside `role="menu"`, loose text has no
 * defined relationship to the items below it, so a screen reader may read it as
 * an orphan or skip it. When the grouping matters, `Menu.Group` wraps the items
 * in a `role="group"` and points `aria-labelledby` at the same text.
 */
export const MenuLabel = React.forwardRef<HTMLDivElement, MenuLabelProps>(
  function MenuLabel({ className, ...rest }, ref) {
    return (
      <div
        ref={ref}
        className={cx('uilib-menu__label-row', className)}
        {...rest}
      />
    );
  },
);

export type MenuDividerProps = React.HTMLAttributes<HTMLHRElement>;

/** A real `<hr>`, whose implicit role is already `separator`. */
export const MenuDivider = React.forwardRef<HTMLHRElement, MenuDividerProps>(
  function MenuDivider({ className, ...rest }, ref) {
    return (
      <hr
        ref={ref}
        className={cx('uilib-menu__divider', className)}
        {...rest}
      />
    );
  },
);

export interface MenuGroupOwnProps {
  /** Heading for the set, wired to the group with `aria-labelledby`. */
  label?: React.ReactNode;
}

export interface MenuGroupProps
  extends MenuGroupOwnProps, React.HTMLAttributes<HTMLDivElement> {}

/**
 * The accessible form of `Menu.Label` — not part of Mantine's API, kept because
 * dropping it would mean this library has no way to label a set of items that
 * assistive tech actually understands.
 */
export const MenuGroup = React.forwardRef<HTMLDivElement, MenuGroupProps>(
  function MenuGroup({ label, className, children, ...rest }, ref) {
    const generated = React.useId();
    const labelId = `uilib-${generated}-label`;

    return (
      <div
        {...rest}
        ref={ref}
        role="group"
        aria-labelledby={label != null ? labelId : undefined}
        className={cx('uilib-menu__group', className)}
      >
        {label != null && (
          <div className="uilib-menu__label-row" id={labelId}>
            {label}
          </div>
        )}
        {children}
      </div>
    );
  },
);

/* ── Search ────────────────────────────────────────────────────────────────── */

export interface MenuSearchOwnProps {
  /** Controlled, as in Mantine — filtering the items is the consumer's job. */
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  /**
   * Empty the box between openings. Implemented on open rather than on close,
   * which is the same thing from the outside and the only version that can
   * work: by the time the menu has closed the input has already unmounted.
   */
  clearSearchOnClose?: boolean;
}

export interface MenuSearchProps
  extends
    MenuSearchOwnProps,
    Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {}

/**
 * A filter box at the top of the dropdown. It takes the opening focus (see the
 * note in useMenu's focus effect) and ArrowDown steps from it into the rows.
 */
export const MenuSearch = React.forwardRef<HTMLInputElement, MenuSearchProps>(
  function MenuSearch(
    {
      value,
      onChange,
      clearSearchOnClose = true,
      className,
      placeholder = 'Search',
      ...rest
    },
    ref,
  ) {
    const menu = useMenuContext('Menu.Search');
    const opened = menu.opened;
    // Read through a ref so clearing does not have to re-run whenever the user
    // types — only when the menu opens.
    const latest = React.useRef(value);
    latest.current = value;

    React.useEffect(() => {
      if (!clearSearchOnClose || !opened || latest.current === '') return;

      const input = menu.searchRef.current;
      if (!input) return;

      /*
       * Cleared by writing through the native value setter and dispatching a
       * real `input` event, rather than by calling `onChange` with a
       * hand-rolled object. React listens for that event at the root and turns
       * it into the same synthetic ChangeEvent the consumer gets from typing,
       * so a controlled input receives one event shape and never two.
       */
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(input, '');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      // `menu.searchRef` is a ref, so it is intentionally not a dep.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened, clearSearchOnClose]);

    return (
      <input
        {...rest}
        ref={mergeRefs(ref, menu.searchRef)}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        // A placeholder is not a label — it disappears the moment anyone types.
        // Falls back to the placeholder text only because a weak name still
        // beats an unnamed field.
        aria-label={rest['aria-label'] ?? placeholder}
        className={cx('uilib-menu__search', className)}
        // Explicit, because the implicit role of a text input is `textbox` and
        // this one filters the rows below it.
        role="searchbox"
        autoComplete="off"
      />
    );
  },
);

/* ── Sub ───────────────────────────────────────────────────────────────────── */

export interface MenuSubOwnProps {
  /** Gap between the parent row and the submenu, in pixels. */
  offset?: number;
  /** Hover intent, in milliseconds. */
  openDelay?: number;
  closeDelay?: number;
  /** Disable the row so the submenu cannot be opened. */
  disabled?: boolean;
}

export interface MenuSubProps
  extends MenuSubOwnProps, React.HTMLAttributes<HTMLDivElement> {}

/**
 * A nested menu. Renders a wrapper the submenu is positioned against, in the
 * same in-flow way the root dropdown is positioned against `.uilib-menu`.
 *
 * Known limit: a parent dropdown that scrolls will clip its submenus.
 * `overflow-y: auto` creates a clipping context and escaping one needs a
 * portal, so keep `maxHeight` above the content when you nest.
 */
export const MenuSub = React.forwardRef<HTMLDivElement, MenuSubProps>(
  function MenuSub(
    {
      offset = 4,
      openDelay,
      closeDelay,
      disabled,
      className,
      children,
      ...rest
    },
    ref,
  ) {
    const menu = useMenuContext('Menu.Sub');
    const generated = React.useId();
    const sub = useMenuSub({
      id: `uilib-${generated}`,
      openDelay,
      closeDelay,
      disabled,
    });

    const wrapperProps = sub.getWrapperProps();

    return (
      <div
        // `rest` first, so the hover and focus-out handlers win — the same
        // reasoning as the root wrapper.
        {...rest}
        {...wrapperProps}
        ref={mergeRefs(ref, sub.wrapperRef)}
        className={cx('uilib-menu__sub', className)}
        data-opened={sub.opened || undefined}
        style={{
          ['--uilib-menu-sub-offset' as string]: `${offset}px`,
          // Submenus inherit the root's ceiling; without it a long one would
          // run off the bottom of the screen with no way to scroll it.
          ['--uilib-menu-sub-max-height' as string]: `${menu.maxHeight}px`,
          ...rest.style,
        }}
      >
        <MenuSubContext.Provider value={sub}>
          {children}
        </MenuSubContext.Provider>
      </div>
    );
  },
);

export type MenuSubTargetProps = React.HTMLAttributes<HTMLElement>;

/** Projects the submenu wiring onto its single child, which is a Menu.Sub.Item. */
export const MenuSubTarget = React.forwardRef<HTMLElement, MenuSubTargetProps>(
  function MenuSubTarget({ children, className, ...rest }, ref) {
    const sub = useMenuSubContext('Menu.Sub.Target');
    const targetProps = sub.getSubTargetProps();

    if (!React.isValidElement(children)) {
      throw new Error('<Menu.Sub.Target> expects exactly one element child.');
    }

    const child = children as React.ReactElement<Record<string, unknown>>;
    const childProps = child.props as React.HTMLAttributes<HTMLElement> & {
      ref?: React.Ref<HTMLElement>;
    };
    const childRef =
      childProps.ref ??
      (child as unknown as { ref?: React.Ref<HTMLElement> }).ref;

    return React.cloneElement(child, {
      ...rest,
      ...targetProps,
      className: cx(childProps.className, className),
      ref: mergeRefs<HTMLElement>(ref, sub.targetRef, childRef),
      onClick: compose(childProps.onClick, targetProps.onClick),
      onKeyDown: compose(childProps.onKeyDown, targetProps.onKeyDown),
    } as Record<string, unknown>);
  },
);

export type MenuSubItemProps = MenuItemProps;

/**
 * The row that opens a submenu. A `Menu.Item` with a chevron that never closes
 * the menu — clicking it is a request to go deeper, not to pick something.
 */
export const MenuSubItem = React.forwardRef<
  HTMLButtonElement,
  MenuSubItemProps
>(function MenuSubItem({ className, children, rightSection, ...rest }, ref) {
  return (
    <MenuItem
      {...rest}
      ref={ref}
      closeMenuOnClick={false}
      className={cx('uilib-menu__item--sub', className)}
      rightSection={
        <>
          {rightSection}
          <span className="uilib-menu__chevron">{ChevronIndicator}</span>
        </>
      }
    >
      {children}
    </MenuItem>
  );
});

export type MenuSubDropdownProps = React.HTMLAttributes<HTMLDivElement>;

export const MenuSubDropdown = React.forwardRef<
  HTMLDivElement,
  MenuSubDropdownProps
>(function MenuSubDropdown({ className, children, ...rest }, ref) {
  const menu = useMenuContext('Menu.Sub.Dropdown');
  const sub = useMenuSubContext('Menu.Sub.Dropdown');

  if (!sub.opened) return null;

  return (
    <div
      {...rest}
      {...sub.getSubDropdownProps()}
      ref={mergeRefs(ref, sub.menuRef)}
      className={cx(
        'uilib-menu__dropdown',
        'uilib-menu__sub-dropdown',
        `uilib-menu__sub-dropdown--${sub.side}`,
        className,
      )}
      style={{
        maxHeight: menu.maxHeight,
        zIndex: menu.zIndex,
        ...rest.style,
      }}
    >
      {children}
    </div>
  );
});

/* ── Namespace ─────────────────────────────────────────────────────────────── */

const Sub = Object.assign(MenuSub, {
  Target: MenuSubTarget,
  Item: MenuSubItem,
  Dropdown: MenuSubDropdown,
});

export const Menu = Object.assign(MenuRoot, {
  Target: MenuTarget,
  ContextMenu: MenuContextMenu,
  Dropdown: MenuDropdown,
  Item: MenuItem,
  Label: MenuLabel,
  Divider: MenuDivider,
  Group: MenuGroup,
  CheckboxItem: MenuCheckboxItem,
  CheckboxGroup: MenuCheckboxGroup,
  RadioGroup: MenuRadioGroup,
  RadioItem: MenuRadioItem,
  Search: MenuSearch,
  Sub,
});

export type { MenuAlignment, MenuPosition, MenuSide, MenuTriggerMode };
