// Temporary workspace adapter until the engine's portable package API lands.
import { MONTHS, slideTexts, UI } from '../../engine/copy';
import type { Dataset, Settings, WrapPackage } from '../../engine/types';
import { parseEditorSettings } from './editorSettings';

export function buildPackage(
  dataset: Dataset,
  settings: Settings,
  opts?: { origin?: string; source?: { name: string; csv: string } },
): WrapPackage {
  const { normalized: { year, hasAmount, skipped }, stats: { customers, totalCustomers } } = dataset;
  const { logo, ...design } = settings;
  return {
    format: 'rewrap/1',
    generatedAt: new Date().toISOString(),
    year,
    settings: logo && logo.length < 200_000 ? settings : design,
    mapping: dataset.mapping,
    totalCustomers,
    skippedRows: skipped,
    customers: customers.map((stats) => ({
      key: stats.customerKey,
      name: stats.name,
      stats,
      slides: slideTexts(stats, settings, { year, hasAmount, totalCustomers }),
      rewardCode: stats.rewardCode,
      rewardUrl: opts?.origin ? `${opts.origin}#/reward/${stats.rewardCode}` : null,
    })),
    ...(opts?.source && { source: opts.source }),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function parseSettings(value: unknown): Settings | null {
  const settings = parseEditorSettings(isRecord(value) && value.format === 'rewrap/1' ? value.settings : value);
  if (
    !settings || typeof settings.businessName !== 'string' || !settings.businessType ||
    typeof settings.reward !== 'string' || !settings.brandColor
  ) return null;
  return { ...settings, businessName: settings.businessName, businessType: settings.businessType, reward: settings.reward, brandColor: settings.brandColor };
}

export function parsePackage(value: unknown): WrapPackage | null {
  if (!isRecord(value) || value.format !== 'rewrap/1' || !Array.isArray(value.customers) ||
    !parseSettings(value) || typeof value.generatedAt !== 'string' || typeof value.year !== 'number' ||
    typeof value.totalCustomers !== 'number' || typeof value.skippedRows !== 'number' || !isRecord(value.mapping)
  ) return null;
  const mapping = value.mapping;
  if (!['customerKey', 'customerName', 'date', 'time', 'item', 'amount'].every((role) =>
    mapping[role] === null || typeof mapping[role] === 'string')) return null;
  if (value.source !== undefined && (!isRecord(value.source) ||
    typeof value.source.name !== 'string' || typeof value.source.csv !== 'string')) return null;
  return value as unknown as WrapPackage;
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[,"\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

export function customersCsv(pkg: WrapPackage): string {
  const header = 'name,key,count,persona,favourite,top_month,rank,reward_code,reward_url,headline';
  const rows = pkg.customers.map(({ name, key, stats, slides, rewardCode, rewardUrl }) => [
    name, key, stats.count, UI.personaLabels[stats.persona], stats.topItem ?? '', MONTHS[stats.topMonth] ?? '',
    stats.rank, rewardCode, rewardUrl ?? '', slides[0]?.title ?? '',
  ].map(csvCell).join(','));
  return '\uFEFF' + [header, ...rows, ''].join('\r\n');
}

export function slugify(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 40).replace(/-$/, '') || 'wrap';
}
