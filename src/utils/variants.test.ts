import { describe, it, expect } from 'vitest';
import { variants } from './variants';
import { cx } from './cx';

describe('cx', () => {
  it('joins truthy values and drops the rest', () => {
    expect(cx('a', false, undefined, 'b', null, '')).toBe('a b');
  });
});

describe('variants', () => {
  const button = variants({
    base: 'btn',
    variants: {
      variant: { primary: 'btn--primary', danger: 'btn--danger' },
      size: { sm: 'btn--sm', md: 'btn--md' },
      block: { true: 'btn--block' },
    },
    defaults: { variant: 'primary', size: 'md' },
  });

  it('applies defaults when nothing is passed', () => {
    expect(button()).toBe('btn btn--primary btn--md');
  });

  it('lets a selection override a default', () => {
    expect(button({ variant: 'danger' })).toBe('btn btn--danger btn--md');
  });

  it('treats a real boolean as the true/false key', () => {
    expect(button({ block: true })).toContain('btn--block');
  });

  it('contributes nothing for a false boolean', () => {
    // The whole point of a flag variant: absent and false must look identical.
    expect(button({ block: false })).not.toContain('btn--block');
  });

  it('appends the consumer className LAST so it wins in source order', () => {
    const result = button({ className: 'mine' });
    expect(result.endsWith('mine')).toBe(true);
  });

  it('degrades to the base class for an unknown value instead of emitting undefined', () => {
    // Reachable from plain JS callers, where the type system isn't protecting us.
    const result = button({ variant: 'chartreuse' as 'primary' });
    expect(result).not.toContain('undefined');
    expect(result).toContain('btn');
  });

  it('exposes variantKeys for wrappers that must strip variant props', () => {
    expect(button.variantKeys).toEqual(['variant', 'size', 'block']);
  });
});
