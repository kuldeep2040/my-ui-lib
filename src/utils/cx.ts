/**
 * Join class names, dropping anything falsy.
 *
 * Every component used to inline `[...].filter(Boolean).join(' ')`. Pulling it
 * here means the merge behaviour (including how a consumer's `className` is
 * appended last so it can win) is defined in exactly one place.
 */
export type ClassValue = string | false | null | undefined;

export function cx(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
