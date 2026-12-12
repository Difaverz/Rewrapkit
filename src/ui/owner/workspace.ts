import { fillTemplate, formatNumber, WORKSPACE } from '../../engine/copy';
import type { SavedWrap } from '../../engine/types';
import { parseSettings } from './packageApi';

const storageKey = 'rewrap.wraps.v1';
const roles = ['customerKey', 'customerName', 'date', 'time', 'item', 'amount'] as const;
export type WrapTab = 'customers' | 'design' | 'data' | 'export';

export function wrapHref(id: string, page: WrapTab | `wrap/${string}`): string {
  return `#/w/${encodeURIComponent(id)}/${page}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readWrap(value: unknown): SavedWrap | null {
  if (!isRecord(value)) return null;
  const { id, name, createdAt, updatedAt, csvName, csvText, mapping } = value;
  if (
    typeof id !== 'string' || id.length === 0 || typeof name !== 'string' ||
    typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt)) ||
    typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt)) ||
    typeof csvName !== 'string' || typeof csvText !== 'string' || !isRecord(mapping) ||
    !roles.every((role) => mapping[role] === null || typeof mapping[role] === 'string')
  ) return null;

  const settings = parseSettings(value.settings);
  if (!settings) return null;
  const { logo: _logo, ...remembered } = settings;
  return { id, name, createdAt, updatedAt, csvName, csvText, mapping: mapping as SavedWrap['mapping'], settings: remembered };
}

export function loadWraps(): SavedWrap[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.map(readWrap).filter((wrap): wrap is SavedWrap => wrap !== null);
  } catch {
    return [];
  }
}

export function saveWraps(wraps: SavedWrap[]): { error: boolean } {
  try {
    const remembered = wraps.map(({ settings: { logo: _logo, ...settings }, ...wrap }) => ({ ...wrap, settings }));
    localStorage.setItem(storageKey, JSON.stringify(remembered));
    return { error: false };
  } catch {
    return { error: true };
  }
}

function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // Keep UUID v4 available when opening the tool on an HTTP LAN address.
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createWrap(draft: Omit<SavedWrap, 'id' | 'createdAt' | 'updatedAt'>): SavedWrap {
  const now = new Date().toISOString();
  return { ...draft, id: newId(), createdAt: now, updatedAt: now };
}

export function updateWrap(wrap: SavedWrap, settings: SavedWrap['settings']): SavedWrap {
  return { ...wrap, settings, updatedAt: new Date().toISOString() };
}

export function duplicateWrap(wrap: SavedWrap): SavedWrap {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...content } = wrap;
  return createWrap({ ...content, name: fillTemplate(WORKSPACE.duplicateName, { name: wrap.name }) });
}

export function removeWrap(wraps: SavedWrap[], id: string): SavedWrap[] {
  return wraps.filter((wrap) => wrap.id !== id);
}

export function relativeUpdatedAt(updatedAt: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(updatedAt)) / 60_000);
  if (minutes < 1) return WORKSPACE.justNow;
  const [amount, unit] = minutes < 60
    ? [minutes, WORKSPACE.minute]
    : minutes < 1_440
      ? [Math.floor(minutes / 60), WORKSPACE.hour]
      : [Math.floor(minutes / 1_440), WORKSPACE.day];
  return fillTemplate(WORKSPACE.timeAgo, { n: formatNumber(amount, 0), unit });
}
