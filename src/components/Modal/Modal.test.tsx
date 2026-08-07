import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from './Modal';

/**
 * SCOPE OF THESE TESTS — read before trusting them.
 *
 * jsdom does not implement `<dialog>.showModal()`; test/setup.ts shims it. The
 * shim reproduces the DOM API surface (`open`, the `close` event) but NOT the
 * browser behaviour we chose native <dialog> for: no top layer, no focus trap,
 * no inert background, no ::backdrop, no built-in Escape.
 *
 * So these tests cover OUR wiring — do we call showModal at the right time, is
 * ARIA connected, does scroll lock apply, does onClose fire. They CANNOT prove
 * focus is trapped. That is verified by driving real Chrome.
 */

function Harness(props: Partial<React.ComponentProps<typeof Modal>> = {}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Dialog title"
        {...props}
      >
        <Modal.Body>Body content</Modal.Body>
      </Modal>
    </>
  );
}

const dialogEl = () => document.querySelector('dialog') as HTMLDialogElement;

describe('Modal — open and close wiring', () => {
  it('is closed initially', () => {
    render(<Harness />);
    expect(dialogEl().open).toBe(false);
  });

  it('opens when the prop flips, via showModal rather than the open attribute', () => {
    const spy = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const { rerender } = render(
      <Modal open={false} onClose={() => {}} title="T">
        body
      </Modal>,
    );
    expect(spy).not.toHaveBeenCalled();
    rerender(
      <Modal open onClose={() => {}} title="T">
        body
      </Modal>,
    );
    // showModal() is what grants the top layer and focus trap; setting the
    // `open` attribute alone would show it non-modally.
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('closes when the prop flips back', () => {
    const spy = vi.spyOn(HTMLDialogElement.prototype, 'close');
    const { rerender } = render(
      <Modal open onClose={() => {}} title="T">
        body
      </Modal>,
    );
    rerender(
      <Modal open={false} onClose={() => {}} title="T">
        body
      </Modal>,
    );
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('does not call showModal again on an unrelated re-render', () => {
    const spy = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const { rerender } = render(
      <Modal open onClose={() => {}} title="A">
        body
      </Modal>,
    );
    rerender(
      <Modal open onClose={() => {}} title="B">
        body
      </Modal>,
    );
    // Calling showModal on an already-open dialog throws in real browsers.
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('reports the native close event through onClose', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="T">
        body
      </Modal>,
    );
    // What Escape does in a real browser: fire `close`.
    act(() => {
      dialogEl().close();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('the close button calls onClose', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="T">
        body
      </Modal>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('hideCloseButton removes it', () => {
    render(
      <Modal open onClose={() => {}} title="T" hideCloseButton>
        body
      </Modal>,
    );
    expect(
      screen.queryByRole('button', { name: 'Close' }),
    ).not.toBeInTheDocument();
  });

  it('the close button label is configurable', () => {
    render(
      <Modal open onClose={() => {}} title="T" closeButtonLabel="Dismiss">
        body
      </Modal>,
    );
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  });
});

describe('Modal — accessibility wiring', () => {
  it('connects the title with aria-labelledby', () => {
    render(
      <Modal open onClose={() => {}} title="Delete file">
        body
      </Modal>,
    );
    const heading = screen.getByRole('heading', { name: 'Delete file' });
    expect(dialogEl().getAttribute('aria-labelledby')).toBe(heading.id);
    expect(heading.id).toBeTruthy();
  });

  it('connects the description with aria-describedby', () => {
    render(
      <Modal
        open
        onClose={() => {}}
        title="T"
        description="This cannot be undone."
      >
        body
      </Modal>,
    );
    const description = screen.getByText('This cannot be undone.');
    expect(dialogEl().getAttribute('aria-describedby')).toBe(description.id);
  });

  it('omits the aria attributes when there is nothing to point at', () => {
    render(
      <Modal open onClose={() => {}}>
        body
      </Modal>,
    );
    expect(dialogEl().getAttribute('aria-labelledby')).toBeNull();
    expect(dialogEl().getAttribute('aria-describedby')).toBeNull();
  });

  it('gives each instance unique ids', () => {
    render(
      <>
        <Modal open onClose={() => {}} title="One">
          a
        </Modal>
        <Modal open onClose={() => {}} title="Two">
          b
        </Modal>
      </>,
    );
    const [first, second] = Array.from(document.querySelectorAll('dialog'));
    expect(first.getAttribute('aria-labelledby')).not.toBe(
      second.getAttribute('aria-labelledby'),
    );
  });

  it('leaves role unset for a normal dialog', () => {
    render(
      <Modal open onClose={() => {}} title="T">
        body
      </Modal>,
    );
    // A native <dialog> is already role=dialog; restating it adds nothing, and
    // hand-writing aria-modal can confuse some screen readers.
    expect(dialogEl().getAttribute('role')).toBeNull();
    expect(dialogEl().getAttribute('aria-modal')).toBeNull();
  });

  it('sets role="alertdialog" when asked', () => {
    render(
      <Modal open onClose={() => {}} title="T" role="alertdialog">
        body
      </Modal>,
    );
    expect(dialogEl().getAttribute('role')).toBe('alertdialog');
  });
});

describe('Modal — Escape handling', () => {
  it('lets the cancel event through by default', () => {
    render(
      <Modal open onClose={() => {}} title="T">
        body
      </Modal>,
    );
    const event = new Event('cancel', { cancelable: true });
    act(() => {
      dialogEl().dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(false);
  });

  it('prevents cancel when closeOnEscape is false', () => {
    render(
      <Modal open onClose={() => {}} title="T" closeOnEscape={false}>
        body
      </Modal>,
    );
    const event = new Event('cancel', { cancelable: true });
    act(() => {
      dialogEl().dispatchEvent(event);
    });
    // Preventing `cancel` is how you stop Escape closing a native dialog.
    expect(event.defaultPrevented).toBe(true);
  });
});

describe('Modal — backdrop clicks', () => {
  it('closes when the press lands on the dialog itself', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="T">
        <Modal.Body>Body content</Modal.Body>
      </Modal>,
    );
    // The dialog element fills the viewport; its padding IS the backdrop area,
    // so a press there targets the dialog rather than a descendant.
    await userEvent.pointer({ target: dialogEl(), keys: '[MouseLeft>]' });
    expect(onClose).toHaveBeenCalled();
  });

  it('does NOT close when the press lands inside the panel', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="T">
        <Modal.Body>Body content</Modal.Body>
      </Modal>,
    );
    await userEvent.pointer({
      target: screen.getByText('Body content'),
      keys: '[MouseLeft>]',
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('respects closeOnBackdropClick={false}', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="T" closeOnBackdropClick={false}>
        <Modal.Body>Body content</Modal.Body>
      </Modal>,
    );
    await userEvent.pointer({ target: dialogEl(), keys: '[MouseLeft>]' });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Modal — scroll lock', () => {
  it('locks body scroll while open and restores it after', () => {
    const { rerender } = render(
      <Modal open={false} onClose={() => {}} title="T">
        body
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('');

    rerender(
      <Modal open onClose={() => {}} title="T">
        body
      </Modal>,
    );
    // <dialog> does not do this itself — the page would scroll under the backdrop.
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <Modal open={false} onClose={() => {}} title="T">
        body
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('handles two modals open at once without stranding the lock', () => {
    // Regression: with per-instance save/restore, the second modal captured
    // `overflow: hidden` as the "previous" value, so closing it restored the
    // page to locked — permanently unscrollable. Locking is reference-counted.
    const { rerender } = render(
      <>
        <Modal open onClose={() => {}} title="A">
          a
        </Modal>
        <Modal open onClose={() => {}} title="B">
          b
        </Modal>
      </>,
    );
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <>
        <Modal open onClose={() => {}} title="A">
          a
        </Modal>
        <Modal open={false} onClose={() => {}} title="B">
          b
        </Modal>
      </>,
    );
    // One is still open, so it must stay locked.
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <>
        <Modal open={false} onClose={() => {}} title="A">
          a
        </Modal>
        <Modal open={false} onClose={() => {}} title="B">
          b
        </Modal>
      </>,
    );
    // Last one closed, so scrolling must come back.
    expect(document.body.style.overflow).toBe('');
  });

  it('restores the previous inline overflow rather than clearing it', () => {
    document.body.style.overflow = 'scroll';
    const { unmount } = render(
      <Modal open onClose={() => {}} title="T">
        body
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    // Clobbering someone else's scroll lock would be a nasty cross-component bug.
    expect(document.body.style.overflow).toBe('scroll');
    document.body.style.overflow = '';
  });
});

describe('Modal — initial focus', () => {
  it('focuses the element given by initialFocusRef', () => {
    function WithInitialFocus() {
      const ref = React.useRef<HTMLButtonElement>(null);
      return (
        <Modal open onClose={() => {}} title="T" initialFocusRef={ref}>
          <Modal.Body>
            <button>First</button>
            <button ref={ref}>Should be focused</button>
          </Modal.Body>
        </Modal>
      );
    }
    render(<WithInitialFocus />);
    expect(screen.getByText('Should be focused')).toHaveFocus();
  });
});

describe('Modal — sizes and layout', () => {
  it.each([
    ['sm', 'uilib-modal--sm'],
    ['lg', 'uilib-modal--lg'],
    ['fullscreen', 'uilib-modal--fullscreen'],
  ] as const)('%s maps to %s', (size, expected) => {
    render(
      <Modal open onClose={() => {}} size={size} title="T">
        body
      </Modal>,
    );
    expect(dialogEl()).toHaveClass(expected);
  });

  it('defaults to md', () => {
    render(
      <Modal open onClose={() => {}} title="T">
        body
      </Modal>,
    );
    expect(dialogEl()).toHaveClass('uilib-modal--md');
  });

  it('supports centered and scrollBody', () => {
    render(
      <Modal open onClose={() => {}} title="T" centered scrollBody>
        body
      </Modal>,
    );
    expect(dialogEl()).toHaveClass('uilib-modal--centered');
    expect(dialogEl()).toHaveClass('uilib-modal--scroll-body');
  });

  it('renders header, body and footer sections', () => {
    const { container } = render(
      <Modal open onClose={() => {}} title="T">
        <Modal.Body>b</Modal.Body>
        <Modal.Footer>f</Modal.Footer>
      </Modal>,
    );
    expect(container.querySelector('.uilib-modal__body')).toBeTruthy();
    expect(container.querySelector('.uilib-modal__footer')).toBeTruthy();
  });
});
