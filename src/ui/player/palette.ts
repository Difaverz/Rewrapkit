import type { CustomSlide, Settings, SlideId } from '../../engine/types';

type Rgb = readonly [red: number, green: number, blue: number];
type Theme = 'brand' | 'ink' | 'tint';

const darkText = '#111';
const lightText = '#fff';
const fallbackBrand: Rgb = [255, 90, 31];
const black: Rgb = [0, 0, 0];
const white: Rgb = [255, 255, 255];
const ink: Rgb = [17, 16, 20];

export const slideThemes: Record<SlideId, Theme> = {
  intro: 'ink',
  totaal: 'brand',
  favoriet: 'tint',
  ritme: 'ink',
  topmaand: 'brand',
  rang: 'ink',
  cadeau: 'tint',
  deelkaart: 'ink',
};

export function hexToRgb(hex: string): Rgb | null {
  if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(hex)) return null;
  const digits = hex.length === 4 ? hex.slice(1).replace(/./g, (digit) => digit.repeat(2)) : hex.slice(1);
  return [
    parseInt(digits.slice(0, 2), 16),
    parseInt(digits.slice(2, 4), 16),
    parseInt(digits.slice(4, 6), 16),
  ];
}

function linearChannel(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function luminance([red, green, blue]: Rgb): number {
  return 0.2126 * linearChannel(red) + 0.7152 * linearChannel(green) + 0.0722 * linearChannel(blue);
}

export function contrast(a: Rgb, b: Rgb): number {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  const blend = (from: number, to: number) => Math.round(from + (to - from) * amount);
  return [blend(a[0], b[0]), blend(a[1], b[1]), blend(a[2], b[2])];
}

function rgbToHex(rgb: Rgb): string {
  return '#' + rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('');
}

function contrastingAccent(brand: Rgb, background: Rgb, towards: Rgb): string {
  let accent = brand;
  for (let percent = 1; percent <= 100 && contrast(accent, background) < 3; percent++) {
    accent = mix(brand, towards, percent / 100);
  }
  return rgbToHex(accent);
}

function colorVariables(background: string, foreground: string, accent = foreground) {
  return {
    '--story-bg': background,
    '--story-fg': foreground,
    '--story-accent': accent,
    '--story-muted': foreground === lightText ? 'rgb(255 255 255 / 80%)' : 'rgb(17 17 17 / 80%)',
  };
}

export function storyPalette(brandColor: string, theme: Theme) {
  const parsed = hexToRgb(brandColor);
  const brand = parsed ?? fallbackBrand;

  if (theme === 'ink') {
    return colorVariables(rgbToHex(ink), lightText, contrastingAccent(brand, ink, white));
  }
  if (theme === 'tint') {
    const tint = mix(brand, white, 0.88);
    return colorVariables(rgbToHex(tint), darkText, contrastingAccent(brand, tint, black));
  }
  return colorVariables(parsed ? brandColor : rgbToHex(fallbackBrand), contrast(brand, black) >= contrast(brand, white) ? darkText : lightText);
}

/** Colours of a constructor slide: a named background colour wins over the theme. */
export function customPalette(slide: CustomSlide, settings: Settings) {
  const bg = slide.bgColorId && settings.colors?.find((color) => color.id === slide.bgColorId)?.value;
  const rgb = bg ? hexToRgb(bg) : null;
  if (!bg || !rgb) return storyPalette(settings.brandColor, slide.theme);
  const fg = contrast(rgb, white) >= contrast(rgb, black) ? lightText : darkText;
  return colorVariables(bg, fg, fg);
}
