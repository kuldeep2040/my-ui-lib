import React from 'react';

/**
 * Freeze page scroll while something is open.
 *
 * `<dialog>` does not do this — open a native modal and the page behind it still
 * scrolls under the backdrop, which feels broken.
 *
 * Two subtleties, both of which caused real bugs:
 *
 * **The scrollbar.** Setting `overflow: hidden` removes it, the page gets ~15px
 * wider, and everything shifts sideways as the modal opens. Padding the body by
 * exactly the width the scrollbar occupied keeps the layout still. On
 * overlay-scrollbar platforms the measurement is 0 and nothing is added.
 *
 * **Overlapping locks.** Locking is reference-counted at module scope rather than
 * per-hook. With per-hook save/restore, two things locked at once would each
 * capture the *current* value — so the second captures `hidden`, and closing it
 * "restores" the page to locked, permanently. Only the first lock captures and
 * applies; only the last release restores. `document.body` is a singleton, so
 * shared state is the honest model for it.
 */
let lockCount = 0;
let saved: { overflow: string; paddingRight: string } | null = null;

export function useScrollLock(locked: boolean) {
  React.useEffect(() => {
    if (!locked) return;

    const { body, documentElement: html } = document;

    lockCount += 1;

    if (lockCount === 1) {
      // Remember the inline values, not the computed ones, so we restore the
      // author's own declarations rather than baking in a resolved value.
      saved = {
        overflow: body.style.overflow,
        paddingRight: body.style.paddingRight,
      };

      const scrollbarWidth = window.innerWidth - html.clientWidth;

      body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        const current =
          parseFloat(window.getComputedStyle(body).paddingRight) || 0;
        body.style.paddingRight = `${current + scrollbarWidth}px`;
      }
    }

    return () => {
      lockCount -= 1;
      if (lockCount === 0 && saved) {
        body.style.overflow = saved.overflow;
        body.style.paddingRight = saved.paddingRight;
        saved = null;
      }
    };
  }, [locked]);
}
