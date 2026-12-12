import type { Mapping, NormalizeResult, Row, Table } from './types';

function parseTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = Number(match[3] ?? 0);
  return hour < 24 && minute < 60 && second < 60 ? { hour, minute, second } : null;
}

export function parseDate(value: string): { date: Date; hasTime: boolean } | null {
  const text = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](.+))?$/.exec(text);
  const local = /^(\d{1,2})([\/.-])(\d{1,2})\2(\d{4})(?: (.+))?$/.exec(text);
  if (!iso && !local) return null;

  const year = Number(iso?.[1] ?? local?.[4]);
  const month = Number(iso?.[2] ?? local?.[3]);
  const day = Number(iso?.[3] ?? local?.[1]);
  const timeText = iso?.[4] ?? local?.[5];
  const time = timeText === undefined ? null : parseTime(timeText);
  if (timeText !== undefined && !time) return null;

  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(time?.hour ?? 0, time?.minute ?? 0, time?.second ?? 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { date, hasTime: time !== null };
}

export function parseAmount(value: string): number | null {
  const text = value.trim().replace(/^€\s*|\s*€$/g, '').trim();
  let normalized = text;
  if (/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+),\d+$/.test(text)) {
    normalized = text.replace(/\./g, '').replace(',', '.');
  }
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}

export function normalize(table: Table, mapping: Mapping): NormalizeResult {
  const index = (name: string | null) => name === null ? -1 : table.headers.indexOf(name);
  const customerKeyIndex = index(mapping.customerKey);
  const nameIndex = index(mapping.customerName);
  const dateIndex = index(mapping.date);
  const timeIndex = index(mapping.time);
  const itemIndex = index(mapping.item);
  const amountIndex = index(mapping.amount);
  const hasAmount = amountIndex !== -1;
  const rows: Row[] = [];
  let skipped = 0;
  let latestYear: number | undefined;

  for (const cells of table.rows) {
    const customerKey = cells[customerKeyIndex]?.trim();
    const parsed = parseDate(cells[dateIndex] ?? '');
    if (parsed) {
      const rowYear = parsed.date.getFullYear();
      latestYear = Math.max(latestYear ?? rowYear, rowYear);
    }
    if (!customerKey || !parsed) {
      skipped++;
      continue;
    }

    const time = parseTime(cells[timeIndex] ?? '');
    if (time) parsed.date.setHours(time.hour, time.minute, time.second, 0);
    const amount = hasAmount ? parseAmount(cells[amountIndex] ?? '') : null;
    rows.push({
      customerKey,
      customerName: cells[nameIndex]?.trim() || undefined,
      timestamp: parsed.date,
      hasTime: parsed.hasTime || time !== null,
      item: cells[itemIndex]?.trim() || undefined,
      amount: hasAmount ? amount ?? 0 : undefined,
    });
  }

  const year = latestYear ?? 0;
  return { rows: rows.filter((row) => row.timestamp.getFullYear() === year), skipped, year, hasAmount };
}
