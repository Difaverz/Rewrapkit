import { describe, expect, it } from 'vitest';
import { presetSlides } from './blocks';
import { DEFAULT_SETTINGS, loadDataset } from './index';
import { buildPackage, parsePackage, parseSettings } from './package';

const dataset = loadDataset('member_id,member_name,date,activity\n1,Alex Example,2026-03-08,Spinning');

function constructorSettings() {
  return {
    ...DEFAULT_SETTINGS,
    customSlides: presetSlides(DEFAULT_SETTINGS),
    examples: { firstName: 'Alex' },
  };
}

describe('constructor package settings', () => {
  it('round-trips the standard block preset and copies editing data', () => {
    const settings = constructorSettings();
    const pkg = buildPackage(dataset, settings);
    const parsed = parsePackage(JSON.parse(JSON.stringify(pkg)));
    expect(parsed?.settings).toEqual(settings);
    expect(pkg.settings.customSlides).not.toBe(settings.customSlides);
    expect(pkg.settings.customSlides?.[0]).not.toBe(settings.customSlides[0]);
    expect(pkg.settings.customSlides?.[0].blocks).not.toBe(settings.customSlides[0].blocks);
    expect(pkg.settings.customSlides?.[0].blocks[0]).not.toBe(settings.customSlides[0].blocks[0]);
    expect(pkg.settings.examples).not.toBe(settings.examples);
  });

  it('rejects a block whose x position is a string', () => {
    const settings = constructorSettings();
    const slide = settings.customSlides[0];
    const block = { ...slide.blocks[0], x: 'a' };
    expect(parseSettings({ ...settings, customSlides: [{ ...slide, blocks: [block] }] })).toBeNull();
  });

  it('rejects an unknown block kind', () => {
    const settings = constructorSettings();
    const slide = settings.customSlides[0];
    const block = { ...slide.blocks[0], kind: 'video' };
    expect(parseSettings({ ...settings, customSlides: [{ ...slide, blocks: [block] }] })).toBeNull();
  });

  it('accepts local image data and rejects remote or oversized image sources', () => {
    const settings = constructorSettings();
    const slide = settings.customSlides[0];
    const block = { ...slide.blocks[0], kind: 'image' };
    const customSettings = (src: string) => ({ ...settings, customSlides: [{ ...slide, blocks: [{ ...block, src }] }] });
    const data = 'data:image/png;base64,AAAA';
    expect(parseSettings(customSettings(data))).not.toBeNull();
    expect(parseSettings(customSettings('data:image/svg+xml,%3Csvg%2F%3E'))).not.toBeNull();
    expect(parseSettings(customSettings('https://example.test/asset.png'))).toBeNull();
    expect(parseSettings(customSettings(data + 'A'.repeat(1_400_000)))).toBeNull();
  });

  it('rejects oversized slide, block and example collections', () => {
    const settings = constructorSettings();
    const slide = settings.customSlides[0];
    expect(parseSettings({ ...settings, customSlides: Array(41).fill(slide) })).toBeNull();
    expect(parseSettings({ ...settings, customSlides: [{ ...slide, blocks: Array(41).fill(slide.blocks[0]) }] })).toBeNull();
    expect(parseSettings({ ...settings, examples: Object.fromEntries(Array.from({ length: 61 }, (_, i) => [i, 'x'])) })).toBeNull();
    expect(parseSettings({ ...settings, examples: { firstName: 'A'.repeat(201) } })).toBeNull();
  });

  it('round-trips named colours, images, values and layout references with independent copies', () => {
    const settings = constructorSettings();
    const [slide] = settings.customSlides;
    const namedSettings = {
      ...settings,
      colors: [{ id: 'ink', name: 'Ink', value: '#25294a' }],
      images: [{ id: 'logo', name: 'Logo', src: 'data:image/png;base64,AAAA' }],
      values: [{ id: 'season', name: 'season_name', value: 'Summer' }],
      customSlides: [{
        ...slide,
        bgColorId: 'ink',
        layout: 'center' as const,
        blocks: [{ ...slide.blocks[0], kind: 'image' as const, colorId: 'ink', imageId: 'logo' }],
      }],
    };
    const pkg = buildPackage(dataset, namedSettings);
    expect(parsePackage(JSON.parse(JSON.stringify(pkg)))?.settings).toEqual(namedSettings);
    for (const field of ['colors', 'images', 'values'] as const) {
      expect(pkg.settings[field]).not.toBe(namedSettings[field]);
      expect(pkg.settings[field]?.[0]).not.toBe(namedSettings[field][0]);
    }
  });

  it('rejects a named value whose name starts with a digit', () => {
    const settings = { ...constructorSettings(), values: [{ id: 'one', name: '1bad', value: 'example' }] };
    expect(parseSettings(settings)).toBeNull();
  });
});
