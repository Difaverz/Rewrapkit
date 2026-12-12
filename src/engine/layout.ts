import type { AlignMode, Block, CustomSlide, NamedColor, SlideLayout } from './types';

/** Top of the free slide area: below the story progress lines (6.6% + line + 3px). */
export const SAFE_TOP = 8.5;

export const SLIDE_LAYOUTS = ['center', 'top', 'bottom', 'stat', 'imageTop', 'imageFull', 'chart'] as const satisfies readonly SlideLayout[];

const alignment = {
  left: ['x', 'w', 'start'],
  hcenter: ['x', 'w', 'center'],
  right: ['x', 'w', 'end'],
  top: ['y', 'h', 'start'],
  vcenter: ['y', 'h', 'center'],
  bottom: ['y', 'h', 'end'],
  distributeH: ['x', 'w', 'distribute'],
  distributeV: ['y', 'h', 'distribute'],
} as const satisfies Record<AlignMode, [keyof Block, keyof Block, string]>;

export function alignBlocks(blocks: Block[], ids: string[], mode: AlignMode): Block[] {
  const selectedIds = new Set(ids);
  const selected = blocks.filter(({ id }) => selectedIds.has(id));
  const [position, size, operation] = alignment[mode];
  if (!selected.length) return [...blocks];

  const round = (value: number) => Math.round(value * 2) / 2;
  if (operation === 'distribute') {
    if (selected.length < 3) return [...blocks];
    selected.sort((a, b) => a[position] - b[position]);
    const first = selected[0];
    const last = selected[selected.length - 1];
    const middle = selected.slice(1, -1);
    let cursor = first[position] + first[size];
    const gap = (last[position] - cursor - middle.reduce((sum, block) => sum + block[size], 0)) / (selected.length - 1);
    const positions = new Map(middle.map((block) => {
      cursor += gap;
      const next = round(cursor);
      cursor += block[size];
      return [block, next] as const;
    }));
    return blocks.map((block) => {
      const next = positions.get(block);
      return next === undefined ? block : { ...block, [position]: next };
    });
  }

  const start = selected.length === 1 ? (position === 'y' ? SAFE_TOP : 6) : Math.min(...selected.map((block) => block[position]));
  const end = selected.length === 1 ? 94 : Math.max(...selected.map((block) => block[position] + block[size]));
  return blocks.map((block) => {
    if (!selectedIds.has(block.id)) return block;
    const available = end - start - block[size];
    const offset = operation === 'start' ? 0 : operation === 'end' ? available : available / 2;
    return { ...block, [position]: round(start + offset) };
  });
}

function channels(hex: string): number[] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => channel / 255);
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function saturation(hex: string): number {
  const rgb = channels(hex);
  const max = Math.max(...rgb);
  const min = Math.min(...rgb);
  return max === min ? 0 : (max - min) / (1 - Math.abs(max + min - 1));
}

function pickColor(colors: NamedColor[], score: (hex: string) => number): NamedColor {
  return colors.reduce((best, color) => score(color.value) > score(best.value) ? color : best);
}

export function applyLayout(slide: CustomSlide, layout: SlideLayout, colors: NamedColor[]): CustomSlide {
  const text = slide.blocks.filter((block) => block.kind === 'text').sort((a, b) => a.y - b.y);
  const [title, ...body] = text;
  const numbers = slide.blocks.filter((block) => block.kind === 'number');
  const media = slide.blocks.filter((block) => block.kind !== 'text' && block.kind !== 'number');
  const image = layout === 'imageTop' || layout === 'imageFull'
    ? media.find((block) => block.kind === 'image')
    : undefined;
  const extraMedia = media.filter((block) => block !== image);
  const heading = title ? [title] : [];
  const chart = layout === 'chart' ? media.find(({ kind }) => kind === 'chart') ?? media[0] : undefined;
  const chartMedia = chart ? [chart, ...media.filter((block) => block !== chart)] : media;
  const order: Record<SlideLayout, Block[]> = {
    center: [...heading, ...numbers, ...body, ...media],
    top: [...heading, ...body, ...numbers, ...media],
    bottom: [...media, ...numbers, ...heading, ...body],
    stat: [...heading, ...numbers, ...body, ...media],
    imageTop: [...heading, ...body, ...numbers, ...extraMedia],
    imageFull: [...extraMedia, ...numbers, ...heading, ...body],
    chart: [...heading, ...chartMedia, ...numbers, ...body],
  };
  const blocks = order[layout];
  const start = layout === 'imageTop' && image ? 60 : 10;
  const end = layout === 'imageTop' && image ? 95 : 90;
  const align = layout === 'center' || layout === 'stat' || layout === 'chart' ? 'center' : 'left';
  const heights = blocks.map((block) => {
    if (block === title) return 14;
    if (block.kind === 'text') return 9;
    if (block.kind === 'number') return 25;
    if (block === chart) return 40;
    return 20;
  });
  const available = end - start;
  const gap = Math.min(3, available / Math.max(1, blocks.length * 4));
  const gapTotal = Math.max(0, blocks.length - 1) * gap;
  const heightTotal = heights.reduce((sum, height) => sum + height, 0);
  const scale = heightTotal ? Math.min(1, (available - gapTotal) / heightTotal) : 1;
  const stretchMedia = layout === 'top' || layout === 'bottom';
  const free = Math.max(0, available - heightTotal * scale - gapTotal);
  const bonus = stretchMedia && media.length ? free / media.length : 0;
  let y = start;
  if (layout === 'center' || layout === 'stat') y += free / 2;
  if (layout === 'bottom' || layout === 'imageFull') y += free - bonus * media.length;

  const darkBackground = layout === 'imageFull' || layout === 'center' || layout === 'stat';
  const background = colors.length ? pickColor(colors, darkBackground ? (hex) => -luminance(hex) : saturation) : undefined;
  const foreground = background ? pickColor(colors, (hex) => contrastRatio(hex, background.value)) : undefined;
  const textColorId = foreground && background && contrastRatio(foreground.value, background.value) >= 4.5
    ? foreground.id : undefined;

  const placed = new Map(blocks.map((block, index) => {
    const h = Math.min(end - y, heights[index] * scale + (media.includes(block) ? bonus : 0));
    const next = { ...block, x: 8, y, w: 84, h };
    y += h + gap;
    if (block.kind === 'text' || block.kind === 'number') {
      next.size = block.kind === 'number' ? 22 + 8 * scale : block === title ? 9 + 3 * scale : 4.5 + 1.5 * scale;
      next.align = align;
      if (background) {
        next.colorId = textColorId;
        if (!textColorId) next.color = undefined;
      }
    }
    return [block, next] as const;
  }));

  const foregroundBlocks = slide.blocks.filter((block) => block !== image).map((block) => placed.get(block)!);
  const backgroundImage = image ? [{ ...image, x: 0, y: 0, w: 100, h: layout === 'imageFull' ? 100 : 55 }] : [];
  return {
    ...slide,
    layout,
    ...(background && { bgColorId: background.id }),
    blocks: [...backgroundImage, ...foregroundBlocks],
  };
}
