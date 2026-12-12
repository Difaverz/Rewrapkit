import { MONTHS, SLIDE_IDS, slideTexts, UI } from './copy';
import { SLIDE_LAYOUTS } from './layout';
import type {
  Block, BlockKind, ChartData, ChartType, CustomerStats, CustomSlide, Dataset, Mapping, Role, Settings, ShapeKind,
  SlideId, SlideOverride, SlideShow, SlideText, SlideTheme, WrapPackage, WrapPackageCustomer,
} from './types';

const mappingRoles: Role[] = ['customerKey', 'customerName', 'date', 'time', 'item', 'amount'];
const maxPackageLogoBytes = 200_000;
const maxBlockImageBytes = 1_400_000;
const blockKinds: readonly BlockKind[] = ['text', 'number', 'chart', 'image', 'qr', 'icon', 'share', 'shape'];
const shapes: readonly ShapeKind[] = ['rect', 'ellipse', 'triangle', 'line'];
const chartTypes: readonly ChartType[] = ['bar', 'line', 'area', 'donut'];
const blockAnims = ['none', 'fade', 'rise', 'pop', 'slide'];
const slideTransitions = ['none', 'fade', 'slide', 'zoom'];
const chartDatas: readonly ChartData[] = ['months', 'weekdays', 'dayparts'];
const slideThemes: readonly SlideTheme[] = ['ink', 'brand', 'tint'];
const slideShows: readonly SlideShow[] = ['always', 'regulars', 'top', 'hasItem'];
const blockAlignments = ['left', 'center', 'right'] as const;

export function buildPackage(
  dataset: Dataset,
  settings: Settings,
  opts?: { origin?: string; source?: { name: string; csv: string } },
): WrapPackage {
  const { logo, ...exportSettings } = settings;
  if (exportSettings.slideOrder) exportSettings.slideOrder = [...exportSettings.slideOrder];
  if (exportSettings.slides) {
    exportSettings.slides = { ...exportSettings.slides };
    for (const id of SLIDE_IDS) {
      const override = exportSettings.slides[id];
      if (override) exportSettings.slides[id] = { ...override };
    }
  }

  if (exportSettings.customSlides) {
    exportSettings.customSlides = exportSettings.customSlides.map((slide) => ({
      ...slide,
      blocks: slide.blocks.map((block) => ({ ...block })),
    }));
  }
  if (exportSettings.examples) exportSettings.examples = { ...exportSettings.examples };
  if (exportSettings.colors) exportSettings.colors = exportSettings.colors.map((color) => ({ ...color }));
  if (exportSettings.images) exportSettings.images = exportSettings.images.map((image) => ({ ...image }));
  if (exportSettings.values) exportSettings.values = exportSettings.values.map((value) => ({ ...value }));
  if (exportSettings.backgrounds) exportSettings.backgrounds = exportSettings.backgrounds.map((image) => ({ ...image }));
  if (exportSettings.audio) exportSettings.audio = exportSettings.audio.map((audio) => ({ ...audio }));

  const { normalized, stats } = dataset;
  const ctx = { year: normalized.year, hasAmount: normalized.hasAmount, totalCustomers: stats.totalCustomers };
  const customers = stats.customers.map((customer) => ({
    key: customer.customerKey,
    name: customer.name,
    stats: {
      ...customer,
      months: [...customer.months],
      ...(customer.weekdays && { weekdays: [...customer.weekdays] }),
    },
    slides: slideTexts(customer, settings, ctx),
    rewardCode: customer.rewardCode,
    rewardUrl: opts?.origin ? `${opts.origin}#/reward/${customer.rewardCode}` : null,
  }));

  return {
    format: 'rewrap/1',
    generatedAt: new Date().toISOString(),
    year: normalized.year,
    settings: logo && new TextEncoder().encode(logo).byteLength < maxPackageLogoBytes
      ? { ...exportSettings, logo }
      : exportSettings,
    mapping: { ...dataset.mapping },
    totalCustomers: stats.totalCustomers,
    skippedRows: normalized.skipped,
    customers,
    ...(opts?.source && { source: { ...opts.source } }),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function arrayOf(value: unknown, check: (entry: unknown) => boolean): value is unknown[] {
  return Array.isArray(value) && !value.includes(undefined) && value.every(check);
}

function isSlideId(value: unknown): value is SlideId {
  return SLIDE_IDS.some((id) => id === value);
}

function isOverride(value: unknown): value is SlideOverride {
  return isRecord(value) && Object.entries(value).every(([key, field]) =>
    key === 'enabled' ? typeof field === 'boolean' : (key === 'title' || key === 'subtitle') && typeof field === 'string',
  );
}

function isLogo(value: unknown): value is string {
  return typeof value === 'string' && /^data:image\/(?:png|jpeg|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function member<T>(values: readonly T[], candidate: unknown): candidate is T {
  return values.some((value) => value === candidate);
}

function inRange(value: unknown, min: number, max: number): value is number {
  return isNumber(value) && value >= min && value <= max;
}

function optionalRange(value: unknown, min: number, max: number): boolean {
  return value === undefined || inRange(value, min, max);
}

function optionalColor(value: unknown): boolean {
  return value === undefined || value === '' || (typeof value === 'string' && /^#[\da-f]{6}$/i.test(value));
}

function limitedString(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max;
}

function optionalId(value: unknown): boolean {
  return value === undefined || limitedString(value, 64);
}

function namedEntry(value: unknown): value is Record<string, unknown> & { id: string; name: string } {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string';
}

function optionalList(value: unknown, max: number, check: (entry: unknown) => boolean): boolean {
  return value === undefined || (Array.isArray(value) && value.length <= max && arrayOf(value, check));
}

function isBase64(payload: string): boolean {
  const data = /^[A-Za-z0-9+/]+(={0,2})$/.exec(payload);
  return data !== null && data[0] === payload && (data[1] ? payload.length % 4 === 0 : payload.length % 4 !== 1);
}

function isBlockImage(value: unknown, allowGif = false): value is string {
  if (typeof value !== 'string' || value.length >= maxBlockImageBytes) return false;
  if (value === '') return true;

  const match = /^data:image\/(png|jpeg|svg\+xml|gif)(?:;charset=[\w.-]+)?(;base64)?,([\s\S]+)$/i.exec(value);
  if (!match || new TextEncoder().encode(value).byteLength >= maxBlockImageBytes) return false;
  const [, imageType, base64, payload] = match;
  if (!allowGif && imageType.toLowerCase() === 'gif') return false;
  return base64 ? isBase64(payload) : !/%(?![\da-f]{2})/i.test(payload);
}

function isAudioDataUrl(value: unknown): boolean {
  if (typeof value !== 'string' || value.length >= 2_000_000) return false;
  const match = /^data:audio\/(?:mpeg|mp3|wav|ogg|mp4|aac);base64,([\s\S]+)$/i.exec(value);
  return match !== null && isBase64(match[1]);
}

function isBlock(value: unknown): value is Block {
  if (!isRecord(value) || typeof value.id !== 'string' || !member(blockKinds, value.kind)) return false;
  const { x, y, w, h, text, size, weight, align, color, italic, uppercase, src } = value;
  return [x, y, w, h].every((position) => inRange(position, -50, 150))
    && optionalId(value.colorId) && optionalId(value.imageId)
    && optionalId(value.fillColorId) && optionalId(value.strokeColorId)
    && (text === undefined || (typeof text === 'string' && text.length <= 500))
    && optionalRange(size, 0.5, 80)
    && (weight === undefined || (inRange(weight, 100, 900) && Number.isInteger(weight)))
    && (align === undefined || member(blockAlignments, align))
    && optionalColor(color) && optionalColor(value.fill) && optionalColor(value.stroke)
    && optionalRange(value.strokeWidth, 0, 20) && optionalRange(value.radius, 0, 50)
    && optionalRange(value.rotation, -360, 360) && optionalRange(value.opacity, 0, 1)
    && (value.shape === undefined || member(shapes, value.shape))
    && (value.anim === undefined || member(blockAnims, value.anim))
    && (value.chartType === undefined || member(chartTypes, value.chartType))
    && (value.chartData === undefined || member(chartDatas, value.chartData))
    && (italic === undefined || typeof italic === 'boolean')
    && (uppercase === undefined || typeof uppercase === 'boolean')
    && (src === undefined || isBlockImage(src));
}

function isCustomSlide(value: unknown): value is CustomSlide {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
    && member(slideThemes, value.theme)
    && optionalId(value.bgColorId) && optionalId(value.bgImageId)
    && (value.layout === undefined || member(SLIDE_LAYOUTS, value.layout))
    && (value.transition === undefined || member(slideTransitions, value.transition))
    && (value.show === undefined || member(slideShows, value.show))
    && (value.when === undefined || (typeof value.when === 'string' && value.when.length <= 300))
    && Array.isArray(value.blocks) && value.blocks.length <= 40 && arrayOf(value.blocks, isBlock);
}

function isExamples(value: unknown): value is Record<string, string> {
  if (!isRecord(value)) return false;
  const entries = Object.values(value);
  return entries.length <= 60 && entries.every((field) => typeof field === 'string' && field.length <= 200);
}

function isSettings(value: unknown): value is Settings {
  if (!isRecord(value) || typeof value.businessName !== 'string' || typeof value.reward !== 'string'
    || (value.businessType !== 'visits' && value.businessType !== 'orders' && value.businessType !== 'bookings')
    || typeof value.brandColor !== 'string' || !/^#[\da-f]{6}$/i.test(value.brandColor)) return false;

  if (value.logo !== undefined && !isLogo(value.logo)) return false;
  const { customSlides, examples, colors, images, values, backgrounds, audio, musicId } = value;
  if (!optionalList(customSlides, 40, isCustomSlide)) return false;
  if (examples !== undefined && !isExamples(examples)) return false;
  if (!optionalList(colors, 40, (color) => namedEntry(color) && color.name.length <= 40
    && typeof color.value === 'string' && /^#[\da-f]{6}$/i.test(color.value))) return false;
  if (!optionalList(images, 20, (image) => namedEntry(image) && image.src !== '' && isBlockImage(image.src))) return false;
  if (!optionalList(backgrounds, 20, (image) => namedEntry(image) && image.src !== '' && isBlockImage(image.src, true))) return false;
  if (!optionalList(audio, 5, (entry) => namedEntry(entry) && isAudioDataUrl(entry.src)) || !optionalId(musicId)) return false;
  if (!optionalList(values, 60, (entry) => namedEntry(entry) && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(entry.name)
    && limitedString(entry.value, 200))) return false;
  if (value.slideOrder !== undefined && !arrayOf(value.slideOrder, isSlideId)) return false;
  if (value.slides !== undefined) {
    if (!isRecord(value.slides)) return false;
    if (!Object.entries(value.slides).every(([id, override]) => isSlideId(id) && isOverride(override))) return false;
  }
  return true;
}

export function parseSettings(value: unknown): Settings | null {
  try {
    const settings = isRecord(value) && value.format === 'rewrap/1' ? value.settings : value;
    if (isRecord(settings) && settings.logo === null) {
      const { logo: _logo, ...withoutLogo } = settings;
      return isSettings(withoutLogo) ? withoutLogo : null;
    }
    return isSettings(settings) ? settings : null;
  } catch {
    return null;
  }
}

function isMapping(value: unknown): value is Mapping {
  return isRecord(value) && mappingRoles.every((role) => value[role] === null || typeof value[role] === 'string');
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isCount(value: unknown): value is number {
  return isNumber(value) && Number.isInteger(value) && value >= 0;
}

function isShare(value: unknown): value is number {
  return isNumber(value) && value >= 0 && value <= 1;
}

function isStats(value: unknown): value is CustomerStats {
  if (!isRecord(value)) return false;
  const textFields = ['customerKey', 'name', 'firstName', 'rewardCode'] as const;
  const integerFields = ['count', 'topItemCount', 'topMonthCount', 'longestWeekStreak'] as const;
  return textFields.every((field) => typeof value[field] === 'string')
    && integerFields.every((field) => isCount(value[field]))
    && isNumber(value.perWeek) && value.perWeek >= 0
    && (value.totalAmount === null || isNumber(value.totalAmount))
    && (value.topItem === null || typeof value.topItem === 'string')
    && isCount(value.topMonth) && value.topMonth < 12
    && isCount(value.topWeekday) && value.topWeekday < 7
    && arrayOf(value.months, isCount) && value.months.length === 12
    && (value.weekdays === undefined || (arrayOf(value.weekdays, isCount) && value.weekdays.length === 7))
    && (value.earlyShare === null || isShare(value.earlyShare))
    && (value.lateShare === null || isShare(value.lateShare))
    && isShare(value.weekendShare)
    && isCount(value.rank) && value.rank >= 1
    && isCount(value.topPercent) && value.topPercent >= 1 && value.topPercent <= 100
    && typeof value.persona === 'string' && Object.hasOwn(UI.personaLabels, value.persona)
    && typeof value.lowActivity === 'boolean';
}

function isSlide(value: unknown): value is SlideText {
  return isRecord(value) && isSlideId(value.id) && typeof value.title === 'string' && typeof value.subtitle === 'string';
}

function isCustomer(value: unknown): value is WrapPackageCustomer {
  return isRecord(value) && typeof value.key === 'string' && typeof value.name === 'string'
    && typeof value.rewardCode === 'string' && (value.rewardUrl === null || typeof value.rewardUrl === 'string')
    && isStats(value.stats) && arrayOf(value.slides, isSlide);
}

function isGeneratedAt(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

function isPackage(value: unknown): value is WrapPackage {
  if (!isRecord(value) || value.format !== 'rewrap/1' || !isGeneratedAt(value.generatedAt)
    || !isCount(value.year) || !isCount(value.totalCustomers) || !isCount(value.skippedRows)
    || !isSettings(value.settings) || !isMapping(value.mapping)
    || !arrayOf(value.customers, isCustomer) || value.customers.length !== value.totalCustomers) return false;

  const source = value.source;
  return source === undefined || (isRecord(source) && typeof source.name === 'string' && typeof source.csv === 'string');
}

export function parsePackage(value: unknown): WrapPackage | null {
  try {
    return isPackage(value) ? value : null;
  } catch {
    return null;
  }
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function customersCsv(pkg: WrapPackage): string {
  const header = 'name,key,count,persona,favourite,top_month,rank,reward_code,reward_url,headline';
  const lines = pkg.customers.map(({ name, key, stats, rewardCode, rewardUrl, slides }) => [
    name, key, stats.count, UI.personaLabels[stats.persona], stats.topItem ?? '',
    MONTHS[stats.topMonth] ?? '', stats.rank, rewardCode, rewardUrl ?? '', slides[0]?.title ?? '',
  ].map(csvCell).join(','));
  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

export function slugify(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 40).replace(/-+$/, '') || 'wrap';
}
