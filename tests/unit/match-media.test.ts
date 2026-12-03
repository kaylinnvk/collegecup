import { describe, expect, it, vi } from 'vitest';

describe('shared matchMedia setup', () => {
  it('defaults to reduced motion and preserves each requested media query', () => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    expect(reducedMotion).toMatchObject({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
    });
    expect(window.matchMedia('(min-width: 800px)')).toMatchObject({
      matches: false,
      media: '(min-width: 800px)',
    });
  });

  it('dispatches change events to both listener APIs and supports removal', () => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const legacyListener = vi.fn();
    const eventListener = vi.fn();
    const onchange = vi.fn();
    const change = new window.Event('change');
    query.onchange = onchange;
    query.addListener(legacyListener);
    query.addEventListener('change', eventListener);

    expect(query.dispatchEvent(change)).toBe(true);
    expect(onchange).toHaveBeenCalledExactlyOnceWith(change);
    expect(legacyListener).toHaveBeenCalledExactlyOnceWith(change);
    expect(eventListener).toHaveBeenCalledExactlyOnceWith(change);

    query.onchange = null;
    query.removeListener(legacyListener);
    query.removeEventListener('change', eventListener);
    query.dispatchEvent(new window.Event('change'));
    expect(onchange).toHaveBeenCalledTimes(1);
    expect(legacyListener).toHaveBeenCalledTimes(1);
    expect(eventListener).toHaveBeenCalledTimes(1);
  });

  it('can be overridden for a test and restored to the shared default', () => {
    const reducedMotion = '(prefers-reduced-motion: reduce)';
    const alternate = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const override = vi.spyOn(window, 'matchMedia').mockReturnValue(alternate);
    try {
      expect(window.matchMedia(reducedMotion).matches).toBe(false);
    } finally {
      override.mockRestore();
    }
    expect(window.matchMedia(reducedMotion).matches).toBe(true);
  });
});
