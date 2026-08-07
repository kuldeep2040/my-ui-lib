import { cx, type ClassValue } from './cx';

/**
 * A tiny, dependency-free variant-to-class mapper.
 *
 * Hand-writing `` `uilib-btn--${variant}` `` works for one component with two
 * variants; by component number twenty it means every component invents its own
 * naming and defaulting rules. Declaring variants as data instead gives us:
 *
 *   - one place per component listing every legal variant value,
 *   - defaults applied consistently,
 *   - prop types derived from the declaration, so the types can never drift
 *     from the classes that actually exist,
 *   - a consumer `className` always appended last, so it can override.
 *
 * This is the same shape as `class-variance-authority`, kept local so the
 * library ships with zero runtime dependencies. If you later want compound
 * variants or slots, swapping in CVA is a drop-in change.
 */
type VariantDefs = Record<string, Record<string, string>>;

/**
 * The accepted values for one variant.
 *
 * Boolean variants are declared with a `true` key — `{ true: 'uilib-btn--block' }`
 * — and this then also accepts a real `boolean`, so a component can forward
 * `fullWidth` straight through instead of writing `fullWidth ? 'true' : undefined`
 * at every call site. Non-boolean variants (`size`, `variant`) still reject
 * booleans, because `'true'` isn't among their keys.
 */
type VariantValue<D> = 'true' extends keyof D
  ? (keyof D & string) | boolean
  : keyof D & string;

/** The variant props a component accepts, derived from its definition. */
export type VariantSelection<V extends VariantDefs> = {
  [K in keyof V]?: VariantValue<V[K]>;
};

export interface VariantFn<V extends VariantDefs> {
  (selection?: VariantSelection<V> & { className?: ClassValue }): string;
  /** Useful when a wrapper needs to strip variant props before spreading. */
  variantKeys: (keyof V)[];
}

/** Extract the variant props from a `variants()` result: `VariantProps<typeof buttonClass>`. */
export type VariantProps<T> =
  T extends VariantFn<infer V> ? VariantSelection<V> : never;

export interface VariantsConfig<V extends VariantDefs> {
  /** Class present on every instance. */
  base: string;
  /** `{ variantName: { value: 'class' } }` */
  variants: V;
  /** Value used when the prop is omitted. */
  defaults?: { [K in keyof V]?: VariantValue<V[K]> };
}

export function variants<V extends VariantDefs>(
  config: VariantsConfig<V>,
): VariantFn<V> {
  const { base, variants: defs, defaults } = config;
  const keys = Object.keys(defs) as (keyof V)[];

  const fn = (
    selection: VariantSelection<V> & { className?: ClassValue } = {},
  ): string => {
    const classes: ClassValue[] = [base];

    for (const key of keys) {
      const chosen = selection[key] ?? defaults?.[key];
      // `false` is a meaningful selection (it may map to a class), so only
      // null/undefined count as "not set".
      if (chosen == null) continue;

      // Booleans look up the 'true'/'false' keys. A boolean variant that only
      // declares `true` therefore contributes nothing when false, which is the
      // behaviour you want from a flag like `fullWidth`.
      const lookup = typeof chosen === 'boolean' ? String(chosen) : chosen;

      // An unknown value yields undefined, which cx() drops — a bad variant
      // degrades to the base class rather than emitting `undefined` as a class.
      classes.push(defs[key][lookup as string]);
    }

    // Last, so consumer classes take precedence in source order.
    classes.push(selection.className);
    return cx(...classes);
  };

  fn.variantKeys = keys;
  return fn as VariantFn<V>;
}
