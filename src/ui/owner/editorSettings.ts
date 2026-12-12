import { SLIDE_IDS } from '../../engine/copy';
import type { Settings, SlideId, SlideOverride } from '../../engine/types';

const maximumLogoSize = 1024 * 1024;
const logoTypes = ['image/png', 'image/jpeg', 'image/svg+xml'];
const knownSlide = (value: unknown): value is SlideId =>
  typeof value === 'string' && SLIDE_IDS.some((id) => id === value);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function acceptsLogo(file: File): boolean {
  return file.size > 0 && file.size <= maximumLogoSize && logoTypes.includes(file.type);
}

function isLogoDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^data:image\/(?:png|jpeg|svg\+xml);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const base64 = match[1];
  return base64.length % 4 === 0 && base64.length / 4 * 3 - (base64.match(/=+$/)?.[0].length ?? 0) <= maximumLogoSize;
}

export function parseEditorSettings(value: unknown): Partial<Settings> | null {
  if (!isRecord(value) || Object.keys(value).length === 0) return null;
  const next: Partial<Settings> = {};

  for (const [key, field] of Object.entries(value)) {
    switch (key) {
      case 'businessName':
      case 'reward':
        if (typeof field !== 'string') return null;
        next[key] = field;
        break;
      case 'businessType':
        if (field !== 'visits' && field !== 'orders' && field !== 'bookings') return null;
        next.businessType = field;
        break;
      case 'brandColor':
        if (typeof field !== 'string' || !/^#[\da-f]{6}$/i.test(field)) return null;
        next.brandColor = field;
        break;
      case 'logo':
        if (field !== null && !isLogoDataUrl(field)) return null;
        next.logo = field ?? undefined;
        break;
      case 'slideOrder':
        if (!Array.isArray(field) || !field.every(knownSlide)) return null;
        next.slideOrder = [...new Set(field)];
        break;
      case 'slides': {
        if (!isRecord(field)) return null;
        const slides: Partial<Record<SlideId, SlideOverride>> = {};
        for (const [id, override] of Object.entries(field)) {
          if (!knownSlide(id) || !isRecord(override)) return null;
          const parsed: SlideOverride = {};
          for (const [property, input] of Object.entries(override)) {
            if (property === 'enabled' && typeof input === 'boolean') parsed.enabled = input;
            else if ((property === 'title' || property === 'subtitle') && typeof input === 'string') parsed[property] = input || undefined;
            else return null;
          }
          slides[id] = parsed;
        }
        next.slides = slides;
        break;
      }
      default:
        return null;
    }
  }

  return next;
}
