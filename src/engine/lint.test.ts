import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { customPalette } from '../ui/player/palette';
import { newBlock, presetSlides } from './blocks';
import { DEFAULT_SETTINGS, loadDataset } from './index';
import { lintWrap, resolveBlockColor, resolveSlideColors, resolveStoryVariables } from './lint';
import type { CustomSlide } from './types';

const dataset = loadDataset(readFileSync('data/demo-gym-checkins.csv', 'utf8'));
const { normalized, stats } = dataset;
const { customers } = stats;
const ctx = { year: normalized.year, hasAmount: normalized.hasAmount, totalCustomers: stats.totalCustomers };

describe('Wrap design lint', () => {
  it('finds no errors in the gym preset', () => {
    const settings = { ...DEFAULT_SETTINGS, customSlides: presetSlides(DEFAULT_SETTINGS) };
    expect(lintWrap(settings, customers, ctx).filter(({ level }) => level === 'error')).toEqual([]);
  });

  it('reports formula, geometry, contrast, overlap, variables and missing references with locations', () => {
    const broken: CustomSlide = {
      id: 'broken', name: 'Broken', theme: 'ink', when: '{n} >', bgColorId: 'missing-bg', bgImageId: 'missing-background',
      blocks: [
        newBlock('text', { id: 'title', x: -2, y: 4, w: 12, h: 6, colorId: 'missing-ink', color: '#111014', text: '{firstName} {typo}' }),
        newBlock('number', { id: 'number', x: 2, y: 5, w: 14, h: 8, size: 5, text: 'Many visits' }),
        newBlock('image', { id: 'asset', imageId: 'missing-image' }),
        newBlock('shape', { id: 'shape', fillColorId: 'missing-fill', strokeColorId: 'missing-stroke' }),
      ],
    };
    const settings = { ...DEFAULT_SETTINGS, musicId: 'missing-music', customSlides: [broken] };
    const issues = lintWrap(settings, customers, ctx);
    expect(issues).toEqual(expect.arrayContaining([
      { level: 'error', message: expect.stringContaining('musicId') },
      { level: 'error', slide: 'broken', message: expect.stringContaining('Formula error') },
      { level: 'error', slide: 'broken', message: expect.stringContaining('bgColorId') },
      { level: 'error', slide: 'broken', message: expect.stringContaining('bgImageId') },
      { level: 'error', slide: 'broken', block: 'title', message: expect.stringContaining('outside the slide') },
      { level: 'error', slide: 'broken', block: 'title', message: expect.stringContaining('y=8.5%') },
      { level: 'error', slide: 'broken', block: 'title', message: expect.stringContaining('contrast') },
      { level: 'error', slide: 'broken', block: 'title', message: expect.stringContaining('overlaps "number"') },
      { level: 'error', slide: 'broken', block: 'title', message: expect.stringContaining('{typo}') },
      { level: 'error', slide: 'broken', block: 'title', message: expect.stringContaining('colorId') },
      { level: 'error', slide: 'broken', block: 'asset', message: expect.stringContaining('imageId') },
      { level: 'error', slide: 'broken', block: 'shape', message: expect.stringContaining('fillColorId') },
      { level: 'error', slide: 'broken', block: 'shape', message: expect.stringContaining('strokeColorId') },
      { level: 'warning', slide: 'broken', block: 'title', message: expect.stringContaining('may overflow') },
      { level: 'tip', slide: 'broken', block: 'number', message: expect.stringContaining('count up') },
      { level: 'tip', slide: 'broken', message: expect.stringContaining('same animation') },
    ]));
  });

  it('checks the longest filled text across customers even when it is on a low-ranked entry', () => {
    const settings = { ...DEFAULT_SETTINGS, customSlides: [{
      id: 'names', name: 'Names', theme: 'ink' as const,
      blocks: [newBlock('text', { id: 'name', text: '{firstName}', w: 40, h: 6, size: 8 })],
    }] };
    const lead = customers[0];
    const longName = { ...customers[customers.length - 1], firstName: 'Alexanderson-Montgomery' };
    expect(lintWrap(settings, [lead], ctx)).toEqual([]);
    expect(lintWrap(settings, [lead, longName], ctx)).toEqual([
      { level: 'warning', slide: 'names', block: 'name', message: expect.stringContaining('23 characters') },
    ]);
  });

  it('warns about empty, rarely visible and lengthy stories', () => {
    const visible: CustomSlide = { id: 'visible', name: 'Visible', theme: 'brand', blocks: [newBlock('shape')] };
    const settings = { ...DEFAULT_SETTINGS, customSlides: [
      ...Array.from({ length: 11 }, (_, i) => ({ ...visible, id: `page-${i}` })),
      { ...visible, id: 'empty', when: '{n} < 0', blocks: [] },
      { ...visible, id: 'leader', when: '{rank} = 1' },
    ] };
    expect(lintWrap(settings, customers, ctx)).toEqual(expect.arrayContaining([
      { level: 'warning', slide: 'empty', message: expect.stringContaining('no blocks') },
      { level: 'warning', slide: 'empty', message: expect.stringContaining('100% hidden') },
      { level: 'warning', slide: 'leader', message: expect.stringContaining('98.4%') },
      { level: 'warning', message: expect.stringContaining('more than 10 slides') },
    ]));
  });

  it('uses the player palette and named values and colours', () => {
    const settings = { ...DEFAULT_SETTINGS, brandColor: '#fefefe',
      colors: [{ id: 'name', name: 'Name', value: '#113355' }],
      values: [{ id: 'tag', name: 'count', value: 'priority' }],
    };
    const variants: Pick<CustomSlide, 'theme' | 'bgColorId'>[] = [
      { theme: 'ink' }, { theme: 'brand' }, { theme: 'tint' }, { theme: 'brand', bgColorId: 'name' },
    ];
    for (const variant of variants) {
      const slide = { id: 'named', name: 'Named', blocks: [], ...variant };
      const palette = customPalette(slide, settings);
      expect(resolveSlideColors(slide, settings)).toEqual({
        background: palette['--story-bg'], foreground: palette['--story-fg'], accent: palette['--story-accent'],
      });
    }
    expect(resolveStoryVariables(customers[0], settings, ctx)).toMatchObject({ firstName: 'Lotte', count: 'priority' });
    expect(resolveBlockColor(newBlock('text', { colorId: 'name' }), { foreground: '#fff' }, settings)).toBe('#113355');
  });
});
