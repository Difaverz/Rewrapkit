import { describe, expect, it } from 'vitest';
import { contrast, hexToRgb, storyPalette } from './palette';

describe('story palette', () => {
  it('uses white on the unmodified blue brand colour', () => {
    expect(storyPalette('#1d4ed8', 'brand')).toMatchObject({
      '--story-bg': '#1d4ed8',
      '--story-fg': '#fff',
      '--story-accent': '#fff',
    });
  });

  it('uses dark text on the unmodified yellow brand colour', () => {
    expect(storyPalette('#facc15', 'brand')).toMatchObject({
      '--story-bg': '#facc15',
      '--story-fg': '#111',
      '--story-accent': '#111',
    });
  });

  it('lightens a dark ink accent to at least 3:1 contrast', () => {
    const palette = storyPalette('#111827', 'ink');
    const background = hexToRgb(palette['--story-bg']);
    const accent = hexToRgb(palette['--story-accent']);
    if (!background || !accent) throw new Error('Expected hex colours');
    expect(palette['--story-accent']).not.toBe('#111827');
    expect(contrast(accent, background)).toBeGreaterThanOrEqual(3);
  });
});
