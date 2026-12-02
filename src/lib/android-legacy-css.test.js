import { describe, expect, it } from 'bun:test';
import { flattenColorMix, withLegacyColorFallbacks } from './android-legacy-css';

describe('Android colours on older WebViews', () => {
  it('keeps the dominant colour of a mix', () => {
    expect(flattenColorMix('a{b:color-mix(in srgb,var(--x) 70%,var(--y))}')).toBe('a{b:var(--x)}');
    expect(flattenColorMix('a{b:color-mix(in srgb,var(--x) 10%,var(--y))}')).toBe('a{b:var(--y)}');
  });
  it('fallback CSS has no oklch or color-mix outside @supports', () => {
    const out = withLegacyColorFallbacks('.t{--c:oklch(0 0 0)}', 'a{b:color-mix(in srgb,red 40%,transparent)}');
    const legacy = out.slice(0, out.indexOf('@supports'));
    expect(legacy).not.toMatch(/oklch|color-mix/);
    expect(legacy).toContain('--android-border: #2b2b2b');
  });
});
