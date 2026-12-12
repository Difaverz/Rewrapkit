import { describe, expect, it } from 'vitest';
import { alignBlocks, applyLayout, contrastRatio, DEFAULT_SETTINGS, presetSlides, SLIDE_LAYOUTS } from './index';
import type { Block, CustomSlide } from './types';

const block = (id: string, patch: Partial<Block> = {}): Block => ({
  id, kind: 'text', x: 27, y: 30, w: 25, h: 14, ...patch,
});

describe('block alignment', () => {
  it('aligns a single block to the slide margin or centre', () => {
    const blocks = [block('one'), block('other')];
    expect(alignBlocks(blocks, ['one'], 'left').map(({ x }) => x)).toEqual([6, 27]);
    expect(alignBlocks(blocks, ['one'], 'hcenter')[0].x).toBe(37.5);
    expect(alignBlocks(blocks, ['one'], 'bottom')[0].y).toBe(80);
  });

  it('aligns selected right edges to the shared box without mutating input', () => {
    const blocks = [block('one'), block('two', { x: 45, w: 30 }), block('other', { x: 80 })];
    const snapshot = blocks.map((item) => ({ ...item }));
    const result = alignBlocks(blocks, ['one', 'two'], 'right');
    expect(result.slice(0, 2).map(({ x, w }) => x + w)).toEqual([75, 75]);
    expect(result[2]).toBe(blocks[2]);
    expect(result).not.toBe(blocks);
    expect(blocks).toEqual(snapshot);
  });

  it('distributes horizontal gaps equally and fixes the outer blocks', () => {
    const blocks = [block('last', { x: 75, w: 15 }), block('first', { x: 10, w: 20 }), block('middle', { x: 55, w: 10 })];
    const [last, first, middle] = alignBlocks(blocks, ['middle', 'first', 'last'], 'distributeH');
    expect(middle.x - (first.x + first.w)).toBe(last.x - (middle.x + middle.w));
    expect(first).toBe(blocks[1]);
    expect(last).toBe(blocks[0]);
    expect(alignBlocks(blocks, ['last', 'middle'], 'distributeH')).toEqual(blocks);
  });
});

describe('slide layout presets', () => {
  const mixed: CustomSlide = {
    id: 'mixed', name: 'Mixed', theme: 'ink',
    blocks: [block('title', { y: 8 }), block('first body'), block('image', { kind: 'image' }), block('second body', { y: 60 })],
  };

  it.each(SLIDE_LAYOUTS)('keeps blocks in bounds and foregrounds separate with %s', (preset) => {
    for (const original of [...presetSlides(DEFAULT_SETTINGS), mixed]) {
      const snapshot = structuredClone(original);
      const result = applyLayout(original, preset, []);
      expect(original).toEqual(snapshot);
      expect(result.layout).toBe(preset);
      expect(result.blocks.map(({ id }) => id).sort()).toEqual(original.blocks.map(({ id }) => id).sort());

      const background = preset === 'imageFull' && original.blocks.find(({ kind }) => kind === 'image');
      if (background) expect(result.blocks[0]).toMatchObject({ id: background.id, x: 0, y: 0, w: 100, h: 100 });
      for (const [index, a] of result.blocks.entries()) {
        expect(Math.min(a.x, a.y, a.w, a.h)).toBeGreaterThanOrEqual(0);
        expect(Math.max(a.x + a.w, a.y + a.h)).toBeLessThanOrEqual(100);
        if (background && a.id === background.id) continue;
        for (const b of result.blocks.slice(index + 1)) {
          expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
        }
      }
    }
  });

  it('picks the strongest text contrast and clears the colour when no entry qualifies', () => {
    const palette = [
      { id: 'black', name: 'Black', value: '#000000' },
      { id: 'white', name: 'White', value: '#ffffff' },
      { id: 'blue', name: 'Blue', value: '#0000ff' },
    ];
    expect(contrastRatio('#000000', '#ffffff')).toBe(21);
    for (const preset of SLIDE_LAYOUTS) {
      const result = applyLayout(mixed, preset, palette);
      const background = palette.find(({ id }) => id === result.bgColorId)!;
      expect(background.id).toBe(['center', 'stat', 'imageFull'].includes(preset) ? 'black' : 'blue');
      for (const text of result.blocks.filter(({ kind }) => kind === 'text')) {
        const foreground = palette.find(({ id }) => id === text.colorId)!;
        expect(contrastRatio(background.value, foreground.value)).toBeGreaterThanOrEqual(4.5);
      }
    }
    const withoutContrast = applyLayout(mixed, 'center', palette.slice(0, 1));
    expect(withoutContrast.blocks.every(({ colorId }) => colorId === undefined)).toBe(true);
  });
});
