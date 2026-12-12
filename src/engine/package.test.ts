import { describe, expect, it } from 'vitest';
import { presetSlides } from './blocks';
import { DEFAULT_SETTINGS, loadDataset } from './index';
import { buildPackage, explainSettings, parsePackage, parseSettings } from './package';

const dataset = loadDataset('member_id,member_name,date,activity\n1,Alex Example,2026-03-08,Spinning');

describe('settings explanations', () => {
  it('accepts raw and packaged settings and normalizes a null legacy logo', () => {
    const settings = { ...constructorSettings(), logo: null };
    expect(explainSettings(settings)).toEqual([]);
    expect(explainSettings({ format: 'rewrap/1', settings })).toEqual([]);
    expect(parseSettings(settings)).not.toHaveProperty('logo');
  });

  it('reports the exact paths for multiple bad fields on a slide', () => {
    const settings = constructorSettings();
    const [slide] = settings.customSlides;
    const block = { ...slide.blocks[0], x: '10', animMs: 99, chartLabels: 'yes' };
    const invalid = { ...settings, customSlides: [{ ...slide, blocks: [block] }, { ...slide, theme: 'none' }] };
    expect(parseSettings(invalid)).toBeNull();
    expect(explainSettings(invalid)).toEqual([
      'customSlides[0].blocks[0].x: must be a number from -50 to 150',
      'customSlides[0].blocks[0].animMs: must be a number from 100 to 5000',
      'customSlides[0].blocks[0].chartLabels: must be a boolean',
      'customSlides[1].theme: must be one of ink, brand, tint',
    ]);
  });

  it('explains invalid assets and non-object input', () => {
    expect(explainSettings(null)).toEqual(['settings: must be an object']);
    expect(explainSettings({ ...DEFAULT_SETTINGS, audio: [{ id: 'song', name: 'Song', src: 'https://example.test/music.mp3' }] }))
      .toEqual(['audio[0].src: must be a supported base64 audio data URL under 2,000,000 characters']);
  });

  it('accepts both new entrance styles and chart display options', () => {
    const settings = constructorSettings();
    const [slide] = settings.customSlides;
    const [block] = slide.blocks;
    const updated = { ...settings, customSlides: [{ ...slide, blocks: [
      { ...block, anim: 'wipe', animMs: 600, animDelay: 100 },
      { ...block, anim: 'zoom', chartValues: true, chartLabels: false },
    ] }] };
    expect(explainSettings(updated)).toEqual([]);
    expect(parseSettings(updated)).toEqual(updated);
  });
});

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

  it('round-trips shape, chart, GIF background, audio and weekday data', () => {
    const settings = constructorSettings();
    const [slide] = settings.customSlides;
    const [block] = slide.blocks;
    const withMedia = {
      ...settings,
      backgrounds: [{ id: 'bg', name: 'Background', src: 'data:image/gif;base64,R0lGODlh' }],
      audio: [{ id: 'song', name: 'Music', src: 'data:audio/mpeg;base64,AAAA' }],
      musicId: 'song',
      customSlides: [{ ...slide, bgImageId: 'bg', blocks: [
        { ...block, kind: 'shape' as const, shape: 'ellipse' as const, fill: '#112233', fillColorId: 'ink',
          stroke: '', strokeColorId: 'accent', strokeWidth: 0.4, radius: 25, rotation: -64, opacity: 0.6 },
        { ...block, id: 'chart', kind: 'chart' as const, chartType: 'donut' as const, chartData: 'weekdays' as const },
      ] }],
    };
    const pkg = buildPackage(dataset, withMedia);
    const parsed = parsePackage(JSON.parse(JSON.stringify(pkg)));
    expect(parsed?.settings).toEqual(withMedia);
    expect(parsed?.customers[0].stats.weekdays).toEqual(dataset.stats.customers[0].weekdays);
    expect(pkg.customers[0].stats.weekdays).not.toBe(dataset.stats.customers[0].weekdays);
    expect(pkg.settings.audio?.[0]).not.toBe(withMedia.audio[0]);
    expect(pkg.settings.backgrounds?.[0]).not.toBe(withMedia.backgrounds[0]);
  });

  it('keeps valid moving backgrounds, outlines and boxes and rejects bad ones', () => {
    const settings = constructorSettings();
    const [slide] = settings.customSlides!;
    const withFlow = { ...settings, customSlides: [{ ...slide, flow: { kind: 'aurora' as const, colors: ['#19d3b0'], speed: 1.5 } }] };
    expect(parseSettings(withFlow)).toEqual(withFlow);
    expect(parseSettings({ ...settings, customSlides: [{ ...slide, flow: { kind: 'plasma' } }] })).toBeNull();
    expect(parseSettings({ ...settings, customSlides: [{ ...slide, flow: { kind: 'silk', colors: ['red'] } }] })).toBeNull();
    const [block] = slide.blocks;
    const boxed = { ...settings, customSlides: [{ ...slide, blocks: [{ ...block, outline: '#000000', outlineWidth: 0.8, boxFill: '#000000', boxOpacity: 0.5, boxRadius: 6, boxSoft: 2, boxPad: 3 }] }] };
    expect(parseSettings(boxed)).toEqual(boxed);
    expect(parseSettings({ ...settings, customSlides: [{ ...slide, blocks: [{ ...block, boxOpacity: 2 }] }] })).toBeNull();
  });

  it('rejects audio from an HTTP URL', () => {
    const settings = { ...constructorSettings(), audio: [{ id: 'song', name: 'Song', src: 'http://example.test/song.mp3' }] };
    expect(parseSettings(settings)).toBeNull();
  });

  it('rejects an unsupported star shape', () => {
    const settings = constructorSettings();
    const [slide] = settings.customSlides;
    const block = { ...slide.blocks[0], kind: 'shape', shape: 'star' };
    expect(parseSettings({ ...settings, customSlides: [{ ...slide, blocks: [block] }] })).toBeNull();
  });
});
