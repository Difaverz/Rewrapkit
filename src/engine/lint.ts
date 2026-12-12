import { EXAMPLE_STATS, slideFormula, slideVisible, storyVars } from './blocks';
import { fillTemplate, slideVars, unknownVariables } from './copy';
import { evaluateFormula } from './formula';
import { contrastRatio, SAFE_TOP } from './layout';
import type { Block, CustomerStats, CustomSlide, Settings, WrapContext } from './types';

export interface LintIssue {
  level: 'error' | 'warning' | 'tip';
  slide?: string;
  block?: string;
  message: string;
}

type SlideColors = { background: string; foreground: string; accent: string };

export function resolveStoryVariables(stats: CustomerStats, settings: Settings, ctx: WrapContext): Record<string, string> {
  return {
    ...storyVars(stats, slideVars(stats, settings, ctx)),
    ...Object.fromEntries((settings.values ?? []).map(({ name, value }) => [name, value])),
  };
}

function colorValue(settings: Settings, id: string | undefined) {
  return id ? settings.colors?.find((color) => color.id === id)?.value : undefined;
}

function expandHex(hex: string): string {
  return hex.length === 4 ? '#' + hex.slice(1).replace(/./g, (digit) => digit.repeat(2)) : hex;
}

function mixHex(from: string, towards: string, amount: number): string {
  const channel = (hex: string, index: number) => Number.parseInt(hex.slice(index, index + 2), 16);
  return '#' + [1, 3, 5].map((index) => {
    const start = channel(from, index);
    return Math.round(start + (channel(towards, index) - start) * amount).toString(16).padStart(2, '0');
  }).join('');
}

function contrastingAccent(brand: string, background: string, towards: string): string {
  let accent = brand;
  for (let percent = 1; percent <= 100 && contrastRatio(accent, background) < 3; percent++) {
    accent = mixHex(brand, towards, percent / 100);
  }
  return accent;
}

/** Match the player palette without importing UI files into the standalone engine. */
export function resolveSlideColors(slide: CustomSlide, settings: Settings): SlideColors {
  const named = colorValue(settings, slide.bgColorId);
  const brand = expandHex(settings.brandColor);
  if (!named && slide.theme === 'ink') {
    return { background: '#111014', foreground: '#fff', accent: contrastingAccent(brand, '#111014', '#ffffff') };
  }
  if (!named && slide.theme === 'tint') {
    const background = mixHex(brand, '#ffffff', 0.88);
    return { background, foreground: '#111', accent: contrastingAccent(brand, background, '#000000') };
  }
  const background = named || settings.brandColor;
  const hex = expandHex(background);
  const light = contrastRatio(hex, '#ffffff');
  const dark = contrastRatio(hex, '#000000');
  const foreground = (named ? light >= dark : light > dark) ? '#fff' : '#111';
  return { background, foreground, accent: foreground };
}

export function resolveBlockColor(block: Block, slideColors: { foreground: string; accent?: string }, settings: Settings): string {
  if (block.kind === 'shape') {
    const fill = colorValue(settings, block.fillColorId) || block.fill || 'transparent';
    if (block.shape === 'line') return colorValue(settings, block.strokeColorId) || block.stroke || fill;
    return fill;
  }
  const color = colorValue(settings, block.colorId) || block.color;
  if (block.kind === 'qr') return color || '#111111';
  if (block.kind === 'chart' && block.colorId) return color || 'transparent';
  if (block.kind === 'icon') return slideColors.accent ?? slideColors.foreground;
  return color || slideColors.foreground;
}

function isTextBlock(block: Block): boolean {
  return block.kind === 'text' || block.kind === 'number';
}

function textHeight(chars: number, size: number, width: number): number {
  // An average glyph takes 0.55 em. Both glyph width and box width are percentages of slide width.
  // Font size uses cqw, and slide width is 9/16 of slide height, so scale by 9/16 to compare with h.
  const lines = Math.ceil(chars * 0.55 * size / width);
  return lines * size * 1.15 * (9 / 16);
}

function overlapFraction(a: Block, b: Block): number {
  const smallerArea = Math.min(a.w * a.h, b.w * b.h);
  if (smallerArea <= 0) return 0;
  const width = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return width * height / smallerArea;
}

export function lintWrap(settings: Settings, customers: CustomerStats[], ctx: WrapContext): LintIssue[] {
  const issues: LintIssue[] = [];
  const report = (level: LintIssue['level'], message: string, slide?: string, block?: string) => {
    issues.push({ level, ...(slide !== undefined && { slide }), ...(block !== undefined && { block }), message });
  };
  const checkRef = (field: string, id: string | undefined, entries: readonly { id: string }[] | undefined, slide?: string, block?: string) => {
    if (id && !entries?.some((entry) => entry.id === id)) report('error', `${field} references missing ID "${id}".`, slide, block);
  };

  checkRef('musicId', settings.musicId, settings.audio);
  if (!settings.customSlides) return issues;
  if (!settings.customSlides.length) report('warning', 'This story has no slides.');

  const exampleVars = resolveStoryVariables(customers[0] ?? EXAMPLE_STATS, settings, ctx);
  const known = Object.keys(exampleVars);
  const variables = customers.map((customer) => resolveStoryVariables(customer, settings, ctx));
  const textVars = variables.length ? variables : [exampleVars];
  const visibleCounts = customers.map(() => 0);

  for (const slide of settings.customSlides) {
    const { id } = slide;
    const colors = resolveSlideColors(slide, settings);
    checkRef('bgColorId', slide.bgColorId, settings.colors, id);
    checkRef('bgImageId', slide.bgImageId, settings.backgrounds, id);
    if (!slide.blocks.length) report('warning', 'This slide has no blocks.', id);

    const formula = slideFormula(slide);
    if (formula.trim()) {
      try {
        evaluateFormula(formula, exampleVars);
      } catch (error) {
        report('error', `Formula error: ${error instanceof Error ? error.message : String(error)}.`, id);
      }
    }
    let visible = 0;
    customers.forEach((customer, index) => {
      if (!slideVisible(slide, customer, variables[index])) return;
      visible++;
      visibleCounts[index]++;
    });
    if (!customers.length) {
      report('warning', 'This slide is visible to 0 customers because the dataset is empty.', id);
    } else {
      const hidden = (customers.length - visible) / customers.length * 100;
      if (visible === 0) report('warning', 'This slide is visible to 0 customers (100% hidden).', id);
      else if (hidden > 80) report('warning', `This slide is hidden for ${Number(hidden.toFixed(1))}% of customers.`, id);
    }

    if (slide.blocks.length > 1 && new Set(slide.blocks.map((block) => block.anim ?? 'rise')).size === 1) {
      report('tip', 'All blocks use the same animation. Try varying entrances or leaving one block still.', id);
    }

    const textBlocks = slide.blocks.filter(isTextBlock);
    for (const [index, a] of textBlocks.entries()) {
      for (const b of textBlocks.slice(index + 1)) {
        const overlap = overlapFraction(a, b);
        if (overlap > 0.15) report('error', `This text block overlaps "${b.id}" by ${Math.round(overlap * 100)}% of the smaller box.`, id, a.id);
      }
    }

    for (const block of slide.blocks) {
      const { x, y, w, h } = block;
      if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 100 || y + h > 100) {
        report('error', 'The block is outside the slide or has no area. Keep its box inside 0–100%.', id, block.id);
      }
      if (y < SAFE_TOP) report('error', `The block starts above the progress line safe area at y=${SAFE_TOP}%.`, id, block.id);
      checkRef('colorId', block.colorId, settings.colors, id, block.id);
      checkRef('imageId', block.imageId, settings.images, id, block.id);
      checkRef('fillColorId', block.fillColorId, settings.colors, id, block.id);
      checkRef('strokeColorId', block.strokeColorId, settings.colors, id, block.id);

      const template = block.text ?? '';
      const names = unknownVariables(template, known);
      if (names.length) report('error', `Unknown variables: ${names.map((name) => `{${name}}`).join(', ')}.`, id, block.id);
      if (!isTextBlock(block)) continue;

      let longest = 0;
      let allCountable = true;
      for (const values of textVars) {
        const filled = fillTemplate(template, values);
        longest = Math.max(longest, Array.from(block.uppercase ? filled.toUpperCase() : filled).length);
        allCountable &&= /\d/.test(filled);
      }
      if (w > 0 && h > 0) {
        const needed = textHeight(longest, block.size ?? 8, w);
        if (needed > h) report('warning', `Text may overflow: the longest filled text (${longest} characters) needs about ${needed.toFixed(1)}% height, with ${h}% available.`, id, block.id);
      }
      if (block.kind === 'number' && !allCountable) {
        report('tip', 'This number block has non-digit text for at least one customer, so it will not count up for them.', id, block.id);
      }

      if (colorValue(settings, block.colorId) || block.color) {
        const ratio = contrastRatio(expandHex(resolveBlockColor(block, colors, settings)), expandHex(colors.background));
        if (ratio < 3) report('error', `Text colour has ${ratio.toFixed(2)}:1 contrast against the slide background. Aim for at least 3:1.`, id, block.id);
      }
    }
  }

  const overLimit = visibleCounts.filter((count) => count > 10);
  if (overLimit.length) {
    report('warning', `${overLimit.length} of ${customers.length} customers see more than 10 slides (up to ${overLimit.reduce((max, count) => Math.max(max, count), 0)}).`);
  }
  return issues;
}
