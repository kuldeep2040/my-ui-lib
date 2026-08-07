import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

/*
 * Unmount between tests, by hand.
 *
 * Testing Library normally registers this itself, but only when the test runner
 * exposes `afterEach` as a global. We run Vitest with `globals: false` so tests
 * import their helpers explicitly — which means auto-cleanup never registers and
 * rendered DOM accumulates across tests. A later `querySelector('dialog')` then
 * finds a leftover from an earlier test and assertions fail confusingly.
 */
afterEach(cleanup);

/*
 * jsdom (29.x) does not implement <dialog>.showModal().
 *
 * READ THIS BEFORE TRUSTING A MODAL TEST.
 *
 * The shim below makes `open` toggle and fires the `close` event, which is
 * enough to test OUR wiring: that we call showModal when `open` becomes true,
 * that aria-labelledby points at the title, that body scroll gets locked, that
 * onClose fires.
 *
 * It does NOT reproduce any of the behaviour we actually chose native <dialog>
 * FOR — there is no top layer, no focus trap, no inert background, no
 * ::backdrop, and no built-in Escape handling. jsdom cannot verify those,
 * because they are browser-level features rather than DOM API surface.
 *
 * Those are verified separately by driving real Chrome. A green unit-test run is
 * therefore NOT evidence that the modal traps focus.
 */
const proto = globalThis.HTMLDialogElement?.prototype;

if (proto && typeof proto.showModal !== 'function') {
  proto.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  proto.show = function show(this: HTMLDialogElement) {
    this.open = true;
  };
  proto.close = function close(this: HTMLDialogElement, returnValue?: string) {
    this.open = false;
    if (returnValue !== undefined) this.returnValue = returnValue;
    // The real event does not bubble, matching the browser.
    this.dispatchEvent(new Event('close'));
  };
}
