import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Card } from './Card';

describe('Card — element choice', () => {
  it('renders a plain div by default', () => {
    const { container } = render(<Card>content</Card>);
    expect(container.firstElementChild?.tagName).toBe('DIV');
  });

  it('renders an anchor when href is given', () => {
    render(<Card href="/somewhere">content</Card>);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/somewhere');
  });

  it('renders a button when interactive without href', () => {
    render(<Card interactive>content</Card>);
    // type="button" matters: an omitted type submits inside a form.
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('href wins over interactive', () => {
    render(
      <Card href="/x" interactive>
        content
      </Card>,
    );
    expect(screen.getByRole('link')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('adds rel="noreferrer noopener" only for target="_blank"', () => {
    const { rerender } = render(
      <Card href="/x" target="_blank">
        c
      </Card>,
    );
    expect(screen.getByRole('link')).toHaveAttribute(
      'rel',
      'noreferrer noopener',
    );
    rerender(
      <Card href="/x" target="_self">
        c
      </Card>,
    );
    expect(screen.getByRole('link')).not.toHaveAttribute('rel');
  });

  it('a disabled interactive card cannot be clicked', async () => {
    const onClick = vi.fn();
    render(
      <Card interactive disabled onClick={onClick}>
        c
      </Card>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('a non-interactive card is not exposed as a control', () => {
    render(<Card>content</Card>);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('Card — padding cancellation', () => {
  const paddingClass = (el: Element | null) =>
    Array.from(el?.classList ?? []).find((c) =>
      c.startsWith('uilib-card--pad-'),
    );

  it('applies its own padding to loose children', () => {
    const { container } = render(<Card>content</Card>);
    expect(paddingClass(container.firstElementChild)).toBe(
      'uilib-card--pad-md',
    );
  });

  it('drops its padding when a section child is present', () => {
    // Otherwise the card's padding and the section's padding stack up.
    const { container } = render(
      <Card>
        <Card.Body>content</Card.Body>
      </Card>,
    );
    expect(paddingClass(container.firstElementChild)).toBe(
      'uilib-card--pad-none',
    );
  });

  it('drops its padding when `title` is used, since that renders a header', () => {
    const { container } = render(<Card title="Hi">content</Card>);
    expect(paddingClass(container.firstElementChild)).toBe(
      'uilib-card--pad-none',
    );
  });

  it('keeps its padding for non-section children that merely look similar', () => {
    const { container } = render(
      <Card>
        <div className="uilib-card__body">hand-rolled</div>
      </Card>,
    );
    // Detection is by component identity, not by class name.
    expect(paddingClass(container.firstElementChild)).toBe(
      'uilib-card--pad-md',
    );
  });

  it('honours an explicit padding for loose children', () => {
    const { container } = render(<Card padding="lg">c</Card>);
    expect(paddingClass(container.firstElementChild)).toBe(
      'uilib-card--pad-lg',
    );
  });
});

describe('Card — sections', () => {
  it('renders all four section types with their own classes', () => {
    const { container } = render(
      <Card>
        <Card.Media>
          <img src="x.png" alt="" />
        </Card.Media>
        <Card.Header>H</Card.Header>
        <Card.Body>B</Card.Body>
        <Card.Footer>F</Card.Footer>
      </Card>,
    );
    for (const cls of ['media', 'header', 'body', 'footer']) {
      expect(container.querySelector(`.uilib-card__${cls}`)).toBeTruthy();
    }
  });

  it('clips overflow only when media is present', () => {
    // Clipping unconditionally would cut off a popover opened inside the card,
    // e.g. an Autocomplete listbox in a card-shaped form.
    const { container: plain } = render(
      <Card>
        <Card.Body>no media</Card.Body>
      </Card>,
    );
    expect(plain.firstElementChild).not.toHaveClass('uilib-card--clip');

    const { container: withMedia } = render(
      <Card>
        <Card.Media>
          <img src="x.png" alt="" />
        </Card.Media>
        <Card.Body>has media</Card.Body>
      </Card>,
    );
    expect(withMedia.firstElementChild).toHaveClass('uilib-card--clip');
  });

  it('title renders a real h2 heading', () => {
    render(<Card title="Settings">c</Card>);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Settings' }),
    ).toBeInTheDocument();
  });

  it('title accepts arbitrary nodes, not just strings', () => {
    render(<Card title={<span data-testid="custom">Rich</span>}>c</Card>);
    expect(screen.getByTestId('custom')).toBeInTheDocument();
  });
});

describe('Card — variants', () => {
  it.each([
    ['outlined', 'uilib-card--outlined'],
    ['elevated', 'uilib-card--elevated'],
    ['filled', 'uilib-card--filled'],
  ] as const)('%s maps to %s', (variant, expected) => {
    const { container } = render(<Card variant={variant}>c</Card>);
    expect(container.firstElementChild).toHaveClass(expected);
  });

  it('defaults to outlined at radius lg', () => {
    const { container } = render(<Card>c</Card>);
    expect(container.firstElementChild).toHaveClass('uilib-card--outlined');
    expect(container.firstElementChild).toHaveClass('uilib-card--radius-lg');
  });

  it('divided is opt-in', () => {
    const { container, rerender } = render(<Card title="T">c</Card>);
    expect(container.firstElementChild).not.toHaveClass('uilib-card--divided');
    rerender(
      <Card title="T" divided>
        c
      </Card>,
    );
    expect(container.firstElementChild).toHaveClass('uilib-card--divided');
  });

  it('merges a consumer className last', () => {
    const { container } = render(<Card className="mine">c</Card>);
    expect(container.firstElementChild?.className.endsWith('mine')).toBe(true);
  });
});
