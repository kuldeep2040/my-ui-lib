import type React from 'react';

/**
 * Combine several refs into one callback ref.
 *
 * Needed whenever a component both forwards a ref to the consumer AND needs its
 * own handle on the same node — Input has to focus and clear its `<input>` while
 * still honouring the caller's `ref`.
 */
export function mergeRefs<T>(
  ...refs: (React.Ref<T> | undefined)[]
): React.RefCallback<T> {
  return (node) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === 'function') {
        ref(node);
      } else {
        (ref as React.MutableRefObject<T | null>).current = node;
      }
    }
  };
}
