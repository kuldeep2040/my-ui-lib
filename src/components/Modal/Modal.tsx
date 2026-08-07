import React from 'react';
import { cx } from '../../utils/cx';
import { variants } from '../../utils/variants';
import { mergeRefs } from '../../utils/mergeRefs';
import { useScrollLock } from './useScrollLock';

/**
 * Modal, built on the native `<dialog>` element.
 *
 * `showModal()` hands us four things that are genuinely hard to hand-roll:
 *
 *   1. A real focus trap — the rest of the document becomes inert, so Tab
 *      cannot escape. No querying focusables, no Tab cycling, no re-querying
 *      when the DOM changes underneath you.
 *   2. The top layer — the dialog paints above everything regardless of
 *      `z-index` or any clipping ancestor. No stacking-context bugs.
 *   3. Escape-to-close, via the `cancel` event.
 *   4. Focus returned to whatever was focused before it opened.
 *
 * That is the whole reason to use the platform here: a hand-written focus trap is
 * about 200 lines and every one of them is a place for a subtle bug.
 *
 * What is still ours to do: locking page scroll, choosing where focus lands
 * inside, backdrop clicks, and the exit animation.
 */

const modalClass = variants({
  base: 'uilib-modal',
  variants: {
    size: {
      sm: 'uilib-modal--sm',
      md: 'uilib-modal--md',
      lg: 'uilib-modal--lg',
      xl: 'uilib-modal--xl',
      fullscreen: 'uilib-modal--fullscreen',
    },
    centered: { true: 'uilib-modal--centered' },
    scrollBody: { true: 'uilib-modal--scroll-body' },
  },
  defaults: { size: 'md' },
});

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen';

export type ModalSectionProps = React.HTMLAttributes<HTMLDivElement>;

export const ModalHeader = React.forwardRef<HTMLDivElement, ModalSectionProps>(
  function ModalHeader({ className, ...rest }, ref) {
    return (
      <div
        ref={ref}
        className={cx('uilib-modal__header', className)}
        {...rest}
      />
    );
  },
);

export const ModalBody = React.forwardRef<HTMLDivElement, ModalSectionProps>(
  function ModalBody({ className, ...rest }, ref) {
    return (
      <div ref={ref} className={cx('uilib-modal__body', className)} {...rest} />
    );
  },
);

export const ModalFooter = React.forwardRef<HTMLDivElement, ModalSectionProps>(
  function ModalFooter({ className, ...rest }, ref) {
    return (
      <div
        ref={ref}
        className={cx('uilib-modal__footer', className)}
        {...rest}
      />
    );
  },
);

export interface ModalOwnProps {
  /** Whether the dialog is shown. */
  open: boolean;
  /** Called whenever the dialog closes — Escape, backdrop, or the close button. */
  onClose: () => void;
  /** Heading. Wired to the dialog with `aria-labelledby`. */
  title?: React.ReactNode;
  /** Supporting text under the heading. Wired with `aria-describedby`. */
  description?: React.ReactNode;
  /** Max width. `fullscreen` fills the viewport. */
  size?: ModalSize;
  /** Centre vertically instead of sitting near the top. */
  centered?: boolean;
  /** Scroll the body only, keeping header and footer pinned. */
  scrollBody?: boolean;
  /** Hide the ✕ button. Only do this when another control clearly closes it. */
  hideCloseButton?: boolean;
  /** Accessible name for the close button. */
  closeButtonLabel?: string;
  /** Clicking the backdrop closes. Turn off for destructive confirmations. */
  closeOnBackdropClick?: boolean;
  /** Escape closes. Turning this off traps the user, so use it sparingly. */
  closeOnEscape?: boolean;
  /**
   * `alertdialog` for a confirmation that interrupts the user and requires an
   * answer. Screen readers treat it more urgently.
   */
  role?: 'dialog' | 'alertdialog';
  /** Element to focus when opened. Defaults to the first focusable inside. */
  initialFocusRef?: React.RefObject<HTMLElement>;
}

/**
 * Four native attributes are omitted, because ours mean something narrower and
 * an interface cannot narrow a member it inherits:
 *
 *  - `open`     — the DOM attribute shows a dialog *non-modally*. Ours goes
 *                 through `showModal()`, which is what grants the focus trap.
 *  - `onClose`  — ours takes no arguments and is the single close callback.
 *  - `title`    — ours is the rendered heading, not the tooltip string.
 *  - `role`     — ours is `'dialog' | 'alertdialog'`; the DOM's is any role.
 */
export interface ModalProps
  extends
    ModalOwnProps,
    Omit<
      React.DialogHTMLAttributes<HTMLDialogElement>,
      'open' | 'onClose' | 'title' | 'role'
    > {}

export const ModalRoot = React.forwardRef<HTMLDialogElement, ModalProps>(
  function Modal(
    {
      open,
      onClose,
      title,
      description,
      size,
      centered,
      scrollBody,
      hideCloseButton,
      closeButtonLabel = 'Close',
      closeOnBackdropClick = true,
      closeOnEscape = true,
      role = 'dialog',
      initialFocusRef,
      className,
      children,
      ...rest
    },
    forwardedRef,
  ) {
    const dialogRef = React.useRef<HTMLDialogElement>(null);
    const generated = React.useId();
    const titleId = `uilib-${generated}-title`;
    const descriptionId = `uilib-${generated}-description`;

    useScrollLock(open);

    // Drive the imperative dialog API from the declarative `open` prop.
    React.useEffect(() => {
      const dialog = dialogRef.current;
      if (!dialog) return;

      if (open && !dialog.open) {
        dialog.showModal();
        // showModal focuses the first focusable itself; override only if asked.
        if (initialFocusRef?.current) initialFocusRef.current.focus();
      } else if (!open && dialog.open) {
        dialog.close();
      }
      // initialFocusRef is intentionally not a dependency: it should only be
      // honoured at the moment of opening, not on every re-render.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    /*
     * Listeners are attached by hand rather than with React's `onClose` /
     * `onCancel` props. The DOM `close` and `cancel` events do not bubble, and
     * React's event delegation at the root has historically been unreliable for
     * them. A direct listener always fires.
     */
    React.useEffect(() => {
      const dialog = dialogRef.current;
      if (!dialog) return;

      const handleClose = () => onClose();

      const handleCancel = (event: Event) => {
        // `cancel` fires on Escape. Preventing it keeps the dialog open.
        if (!closeOnEscape) event.preventDefault();
      };

      dialog.addEventListener('close', handleClose);
      dialog.addEventListener('cancel', handleCancel);
      return () => {
        dialog.removeEventListener('close', handleClose);
        dialog.removeEventListener('cancel', handleCancel);
      };
    }, [onClose, closeOnEscape]);

    /*
     * Backdrop clicks.
     *
     * `::backdrop` is not a child element, so it cannot have its own handler.
     * A press on it targets the <dialog> itself — whereas a press inside the
     * content targets a descendant. Comparing the target is how you tell them
     * apart. Using pointerdown rather than click avoids closing when a drag
     * that started inside the content happens to end on the backdrop.
     */
    const handlePointerDown = (
      event: React.PointerEvent<HTMLDialogElement>,
    ) => {
      if (!closeOnBackdropClick) return;
      if (event.target === dialogRef.current) onClose();
    };

    const labelledBy = title != null ? titleId : undefined;
    const describedBy = description != null ? descriptionId : undefined;

    return (
      <dialog
        ref={mergeRefs(forwardedRef, dialogRef)}
        className={modalClass({ size, centered, scrollBody, className })}
        // Only set for alertdialog. A native <dialog> opened with showModal() is
        // already role=dialog and implicitly modal, so adding aria-modal="true"
        // by hand is redundant and can confuse some screen readers.
        role={role === 'alertdialog' ? 'alertdialog' : undefined}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        onPointerDown={handlePointerDown}
        {...rest}
      >
        {/* An inner wrapper so a backdrop press is distinguishable by target,
            and so the panel can be sized and scrolled independently. */}
        <div className="uilib-modal__panel">
          {(title != null || !hideCloseButton) && (
            <div className="uilib-modal__header">
              {title != null && (
                <h2 className="uilib-modal__title" id={titleId}>
                  {title}
                </h2>
              )}
              {!hideCloseButton && (
                <button
                  type="button"
                  className="uilib-modal__close"
                  aria-label={closeButtonLabel}
                  onClick={onClose}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M3.5 3.5l7 7M10.5 3.5l-7 7"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                </button>
              )}
            </div>
          )}

          {description != null && (
            <p className="uilib-modal__description" id={descriptionId}>
              {description}
            </p>
          )}

          {children}
        </div>
      </dialog>
    );
  },
);

export const Modal = Object.assign(ModalRoot, {
  Header: ModalHeader,
  Body: ModalBody,
  Footer: ModalFooter,
});
