// The "front door" of the library. Whatever you export here is what users can
// `import { ... } from 'my-ui-lib'`. Anything not exported stays private.
//
// Each component is ALSO importable on its own subpath — `my-ui-lib/button` —
// which is what lets a consumer pull one component without the rest. See the
// `exports` map in package.json.
//
// `npm run new:component <Name>` appends to this list for you.

export { Button } from './components/Button';
export type {
  ButtonProps,
  ButtonOwnProps,
  ButtonVariant,
  ButtonSize,
} from './components/Button';

export { Alert } from './components/Alert';
export type {
  AlertProps,
  AlertOwnProps,
  AlertSeverity,
  AlertVariant,
  AlertSize,
  AlertLive,
} from './components/Alert';

export {
  Card,
  CardRoot,
  CardHeader,
  CardBody,
  CardFooter,
  CardMedia,
} from './components/Card';
export type {
  CardProps,
  CardOwnProps,
  CardSectionProps,
  CardVariant,
  CardPadding,
  CardRadius,
} from './components/Card';

export {
  Modal,
  ModalRoot,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useScrollLock,
} from './components/Modal';
export type {
  ModalProps,
  ModalOwnProps,
  ModalSectionProps,
  ModalSize,
} from './components/Modal';

export {
  Menu,
  MenuRoot,
  MenuTarget,
  MenuContextMenu,
  MenuDropdown,
  MenuItem,
  MenuLabel,
  MenuDivider,
  MenuGroup,
  MenuCheckboxItem,
  MenuCheckboxGroup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSearch,
  MenuSub,
  MenuSubTarget,
  MenuSubItem,
  MenuSubDropdown,
  useMenu,
  useMenuSub,
} from './components/Menu';
export type {
  MenuProps,
  MenuOwnProps,
  MenuTargetProps,
  MenuContextMenuProps,
  MenuContextMenuOwnProps,
  MenuDropdownProps,
  MenuItemProps,
  MenuItemOwnProps,
  MenuItemColor,
  MenuLabelProps,
  MenuDividerProps,
  MenuGroupProps,
  MenuGroupOwnProps,
  MenuCheckboxItemProps,
  MenuCheckboxItemOwnProps,
  MenuCheckboxGroupProps,
  MenuCheckboxGroupOwnProps,
  MenuRadioGroupProps,
  MenuRadioGroupOwnProps,
  MenuRadioItemProps,
  MenuRadioItemOwnProps,
  MenuSearchProps,
  MenuSearchOwnProps,
  MenuSubProps,
  MenuSubOwnProps,
  MenuSubTargetProps,
  MenuSubItemProps,
  MenuSubDropdownProps,
  MenuRadius,
  MenuShadow,
  MenuAlignment,
  MenuPosition,
  MenuSide,
  MenuTriggerMode,
  MenuAnchor,
  UseMenuOptions,
  UseMenuResult,
  UseMenuSubOptions,
  UseMenuSubResult,
  MenuItemBehaviour,
} from './components/Menu';

export { Field, useFieldA11y } from './components/Field';
export type {
  FieldProps,
  FieldOwnProps,
  FieldA11y,
  FieldA11yOptions,
} from './components/Field';

export { Input } from './components/Input';
export type { InputProps, InputOwnProps, InputSize } from './components/Input';

export { Checkbox } from './components/Checkbox';
export type {
  CheckboxProps,
  CheckboxOwnProps,
  CheckboxSize,
} from './components/Checkbox';

export { Loader, LoaderOverlay } from './components/Loader';
export type {
  LoaderProps,
  LoaderOwnProps,
  LoaderOverlayProps,
  LoaderVariant,
  LoaderSize,
  LoaderTone,
} from './components/Loader';

export { Switch } from './components/Switch';
export type {
  SwitchProps,
  SwitchOwnProps,
  SwitchSize,
  SwitchLabelPosition,
} from './components/Switch';

export { Radio, RadioGroup, RadioGroupContext } from './components/Radio';
export type {
  RadioProps,
  RadioOwnProps,
  RadioSize,
  RadioGroupProps,
  RadioGroupOwnProps,
  RadioGroupOrientation,
  RadioGroupContextValue,
} from './components/Radio';

export { Autocomplete, useCombobox } from './components/Autocomplete';
export type {
  AutocompleteProps,
  AutocompleteOwnProps,
  AutocompleteSize,
  AutocompleteOption,
  AutocompleteRow,
  AutocompletePlacement,
  OptionAccessors,
  ComboboxInputProps,
  UseComboboxOptions,
  UseComboboxResult,
} from './components/Autocomplete';

// Shared helpers — useful for consumers building components that must sit
// alongside these and match their class-merging behaviour.
export { cx, type ClassValue } from './utils/cx';
export { variants, type VariantProps } from './utils/variants';
