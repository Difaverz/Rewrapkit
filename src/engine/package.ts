import { MONTHS, SLIDE_IDS, slideTexts, UI } from './copy';
import { SLIDE_LAYOUTS } from './layout';
import { FLOW_KINDS } from './types';
import type {
  BlockAnim, BlockKind, ChartData, ChartType, CustomerStats, Dataset, Mapping, Role, Settings, ShapeKind,
  SlideId, SlideShow, SlideText, SlideTheme, WrapPackage, WrapPackageCustomer,
} from './types';

const mappingRoles: Role[] = ['customerKey', 'customerName', 'date', 'time', 'item', 'amount'];
const maxPackageLogoBytes = 200_000;
const maxBlockImageBytes = 1_400_000;
const blockKinds: readonly BlockKind[] = ['text', 'number', 'chart', 'image', 'qr', 'icon', 'share', 'shape'];
const shapes: readonly ShapeKind[] = ['rect', 'ellipse', 'triangle', 'line'];
const chartTypes: readonly ChartType[] = ['bar', 'line', 'area', 'donut'];
const blockAnims: readonly BlockAnim[] = ['none', 'fade', 'rise', 'pop', 'slide', 'zoom', 'wipe'];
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

function isLogo(value: unknown): value is string {
  return typeof value === 'string' && /^data:image\/(?:png|jpeg|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function member<T>(values: readonly T[], candidate: unknown): candidate is T {
  return values.some((value) => value === candidate);
}

function inRange(value: unknown, min: number, max: number): value is number {
  return isNumber(value) && value >= min && value <= max;
}

function isBase64(payload: string): boolean {
  const data = /^[A-Za-z0-9+/]+(={0,2})$/.exec(payload);
  return data !== null && data[0] === payload && (data[1] ? payload.length % 4 === 0 : payload.length % 4 !== 1);
}

function isBlockImage(value: unknown, allowGif = true): value is string {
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

type Check = (path: string, accepted: boolean, rule: string) => boolean;
const hexColor = (value: unknown) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
const stringUpTo = (value: unknown, max: number) => typeof value === 'string' && value.length <= max;
const stringRule = (max: number) => `must be a string of at most ${max} characters`;
const choiceRule = (items: readonly string[]) => `must be one of ${items.join(', ')}`;

function checkBlock(value: unknown, path: string, check: Check) {
  if (!isRecord(value)) { check(path, false, 'must be an object'); return; }
  check(`${path}.id`, typeof value.id === 'string', 'must be a string');
  check(`${path}.kind`, member(blockKinds, value.kind), choiceRule(blockKinds));
  for (const key of ['x', 'y', 'w', 'h']) check(`${path}.${key}`, inRange(value[key], -50, 150), 'must be a number from -50 to 150');
  for (const key of ['colorId', 'imageId', 'fillColorId', 'strokeColorId']) {
    if (value[key] !== undefined) check(`${path}.${key}`, stringUpTo(value[key], 64), stringRule(64));
  }
  for (const key of ['color', 'fill', 'stroke']) {
    if (value[key] !== undefined) check(`${path}.${key}`, value[key] === '' || hexColor(value[key]), 'must be a #RRGGBB colour or an empty string');
  }
  for (const [key, min, max] of [
    ['size', 0.5, 80], ['strokeWidth', 0, 20], ['radius', 0, 50], ['rotation', -360, 360], ['opacity', 0, 1],
    ['animMs', 100, 5000], ['animDelay', 0, 5000],
  ] as const) {
    if (value[key] !== undefined) check(`${path}.${key}`, inRange(value[key], min, max), `must be a number from ${min} to ${max}`);
  }
  for (const [key, items] of [
    ['align', blockAlignments], ['shape', shapes], ['anim', blockAnims], ['chartType', chartTypes], ['chartData', chartDatas],
  ] as const) {
    if (value[key] !== undefined) check(`${path}.${key}`, member(items as readonly string[], value[key]), choiceRule(items));
  }
  for (const key of ['italic', 'uppercase', 'chartValues', 'chartLabels']) {
    if (value[key] !== undefined) check(`${path}.${key}`, typeof value[key] === 'boolean', 'must be a boolean');
  }
  if (value.text !== undefined) check(`${path}.text`, stringUpTo(value.text, 500), stringRule(500));
  for (const key of ['outline', 'boxFill']) {
    if (value[key] !== undefined) check(`${path}.${key}`, value[key] === '' || hexColor(value[key]), 'must be a #RRGGBB colour or an empty string');
  }
  for (const key of ['outlineColorId', 'boxFillColorId']) {
    if (value[key] !== undefined) check(`${path}.${key}`, stringUpTo(value[key], 64), stringRule(64));
  }
  for (const [key, min, max] of [['outlineWidth', 0, 3], ['boxOpacity', 0, 1], ['boxRadius', 0, 30], ['boxSoft', 0, 10], ['boxPad', 0, 10]] as const) {
    if (value[key] !== undefined) check(`${path}.${key}`, inRange(value[key], min, max), `must be a number from ${min} to ${max}`);
  }
  if (value.weight !== undefined) check(`${path}.weight`, inRange(value.weight, 100, 900) && Number.isInteger(value.weight), 'must be an integer from 100 to 900');
  if (value.src !== undefined) check(`${path}.src`, isBlockImage(value.src), 'must be an image data URL under 1,400,000 bytes or an empty string');
}

function checkList(value: unknown, path: string, max: number, check: Check, entry: (value: unknown, path: string, check: Check) => void) {
  if (!Array.isArray(value)) { check(path, false, 'must be an array'); return; }
  if (!check(path, value.length <= max, `must have at most ${max} entries`)) return;
  for (let index = 0; index < value.length; index += 1) entry(value[index], `${path}[${index}]`, check);
}

function checkSlide(value: unknown, path: string, check: Check) {
  if (!isRecord(value)) { check(path, false, 'must be an object'); return; }
  for (const key of ['id', 'name']) check(`${path}.${key}`, typeof value[key] === 'string', 'must be a string');
  check(`${path}.theme`, member(slideThemes, value.theme), choiceRule(slideThemes));
  for (const key of ['bgColorId', 'bgImageId']) {
    if (value[key] !== undefined) check(`${path}.${key}`, stringUpTo(value[key], 64), stringRule(64));
  }
  for (const [key, items] of [['layout', SLIDE_LAYOUTS], ['transition', slideTransitions], ['show', slideShows]] as const) {
    if (value[key] !== undefined) check(`${path}.${key}`, member(items as readonly string[], value[key]), choiceRule(items));
  }
  if (value.when !== undefined) check(`${path}.when`, stringUpTo(value.when, 300), stringRule(300));
  if (value.flow !== undefined) {
    const flow = value.flow;
    if (check(`${path}.flow`, isRecord(flow), 'must be an object') && isRecord(flow)) {
      check(`${path}.flow.kind`, member(FLOW_KINDS, flow.kind), choiceRule(FLOW_KINDS));
      if (flow.colors !== undefined) check(`${path}.flow.colors`, Array.isArray(flow.colors) && flow.colors.length <= 4 && flow.colors.every(hexColor), 'must be up to 4 #RRGGBB colours');
      if (flow.speed !== undefined) check(`${path}.flow.speed`, inRange(flow.speed, 0, 3), 'must be a number from 0 to 3');
    }
  }
  checkList(value.blocks, `${path}.blocks`, 40, check, checkBlock);
}

function settingsErrors(value: unknown): string[] {
  if (!isRecord(value)) return ['settings: must be an object'];
  const errors: string[] = [];
  const check: Check = (path, accepted, rule) => {
    if (!accepted) errors.push(`${path}: ${rule}`);
    return accepted;
  };
  for (const key of ['businessName', 'reward']) check(key, typeof value[key] === 'string', 'must be a string');
  const businessTypes = ['visits', 'orders', 'bookings'];
  check('businessType', member(businessTypes, value.businessType), choiceRule(businessTypes));
  check('brandColor', hexColor(value.brandColor), 'must be a #RRGGBB colour');
  if (value.logo !== undefined) check('logo', isLogo(value.logo), 'must be a base64 PNG, JPEG or SVG data URL');
  if (value.musicId !== undefined) check('musicId', stringUpTo(value.musicId, 64), stringRule(64));

  if (value.customSlides !== undefined) checkList(value.customSlides, 'customSlides', 40, check, checkSlide);
  for (const [key, max] of [['colors', 40], ['images', 20], ['backgrounds', 20], ['audio', 5], ['values', 60]] as const) {
    if (value[key] === undefined) continue;
    checkList(value[key], key, max, check, (entry, path) => {
      if (!isRecord(entry)) { check(path, false, 'must be an object'); return; }
      check(`${path}.id`, typeof entry.id === 'string', 'must be a string');
      if (key === 'colors') {
        check(`${path}.name`, stringUpTo(entry.name, 40), stringRule(40));
        check(`${path}.value`, hexColor(entry.value), 'must be a #RRGGBB colour');
      } else if (key === 'values') {
        check(`${path}.name`, typeof entry.name === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(entry.name),
          'must start with an ASCII letter and contain at most 32 ASCII letters, digits or underscores');
        check(`${path}.value`, stringUpTo(entry.value, 200), stringRule(200));
      } else {
        check(`${path}.name`, typeof entry.name === 'string', 'must be a string');
        if (key === 'audio') check(`${path}.src`, isAudioDataUrl(entry.src), 'must be a supported base64 audio data URL under 2,000,000 characters');
        else check(`${path}.src`, entry.src !== '' && isBlockImage(entry.src), 'must be a non-empty image data URL under 1,400,000 bytes');
      }
    });
  }
  if (value.examples !== undefined) {
    if (!isRecord(value.examples)) check('examples', false, 'must be an object');
    else {
      const entries = Object.entries(value.examples);
      if (check('examples', entries.length <= 60, 'must have at most 60 entries')) {
        for (const [key, field] of entries) check(`examples.${key}`, stringUpTo(field, 200), stringRule(200));
      }
    }
  }
  if (value.slideOrder !== undefined) {
    if (!Array.isArray(value.slideOrder)) check('slideOrder', false, 'must be an array of slide IDs');
    else for (let index = 0; index < value.slideOrder.length; index += 1) {
      check(`slideOrder[${index}]`, isSlideId(value.slideOrder[index]), choiceRule(SLIDE_IDS));
    }
  }
  if (value.slides !== undefined) {
    if (!isRecord(value.slides)) check('slides', false, 'must be an object');
    else for (const [id, override] of Object.entries(value.slides)) {
      const path = `slides.${id}`;
      if (!check(path, isSlideId(id), choiceRule(SLIDE_IDS))) continue;
      if (!isRecord(override)) { check(path, false, 'must be an object'); continue; }
      for (const [key, field] of Object.entries(override)) {
        if (key === 'enabled') check(`${path}.${key}`, typeof field === 'boolean', 'must be a boolean');
        else if (key === 'title' || key === 'subtitle') check(`${path}.${key}`, typeof field === 'string', 'must be a string');
        else check(`${path}.${key}`, false, 'unknown override field');
      }
    }
  }
  return errors;
}

function importedSettings(value: unknown): unknown {
  const settings = isRecord(value) && value.format === 'rewrap/1' ? value.settings : value;
  if (!isRecord(settings) || settings.logo !== null) return settings;
  const { logo: _logo, ...withoutLogo } = settings;
  return withoutLogo;
}

function isSettings(value: unknown): value is Settings {
  return settingsErrors(value).length === 0;
}

export function explainSettings(value: unknown): string[] {
  try { return settingsErrors(importedSettings(value)); }
  catch { return ['settings: could not read the settings object']; }
}

export function parseSettings(value: unknown): Settings | null {
  try {
    const settings = importedSettings(value);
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
