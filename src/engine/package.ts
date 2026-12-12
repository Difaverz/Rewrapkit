import { MONTHS, SLIDE_IDS, slideTexts, UI } from './copy';
import type {
  CustomerStats, Dataset, Mapping, Role, Settings, SlideId, SlideOverride, SlideText, WrapPackage, WrapPackageCustomer,
} from './types';

const mappingRoles: Role[] = ['customerKey', 'customerName', 'date', 'time', 'item', 'amount'];
const maxPackageLogoBytes = 200_000;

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

  const { normalized, stats } = dataset;
  const ctx = { year: normalized.year, hasAmount: normalized.hasAmount, totalCustomers: stats.totalCustomers };
  const customers = stats.customers.map((customer) => ({
    key: customer.customerKey,
    name: customer.name,
    stats: { ...customer, months: [...customer.months] },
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

function isSettings(value: unknown): value is Settings {
  if (!isRecord(value) || typeof value.businessName !== 'string' || typeof value.reward !== 'string'
    || (value.businessType !== 'visits' && value.businessType !== 'orders' && value.businessType !== 'bookings')
    || typeof value.brandColor !== 'string' || !/^#[\da-f]{6}$/i.test(value.brandColor)) return false;

  if (value.logo !== undefined && !isLogo(value.logo)) return false;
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
