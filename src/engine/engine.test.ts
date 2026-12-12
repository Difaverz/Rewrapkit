import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, fillTemplate, formatMoney, loadDataset, parseDate, slideTexts } from './index';
import type { Dataset } from './types';

function demo(file: string) {
  return loadDataset(readFileSync(new URL(`../../data/${file}.csv`, import.meta.url), 'utf8'));
}

function customer(dataset: Dataset, name: string) {
  const match = dataset.stats.customers.find((entry) => entry.name === name);
  if (!match) throw new Error(`Fixture customer missing: ${name}`);
  return match;
}

describe('demo CSVs', () => {
  it('detects the gym mapping and calculates Lotte, Jonas and Emma’s stats', () => {
    const dataset = demo('demo-gym-checkins');
    expect(dataset.mapping).toMatchObject({
      customerKey: 'member_id', customerName: 'member_name', date: 'checkin_time', item: 'class',
    });
    expect(dataset.normalized.rows).toHaveLength(1699);
    expect(dataset.stats.totalCustomers).toBe(63);
    expect(customer(dataset, 'Lotte Peeters')).toMatchObject({
      count: 118, topItem: 'Spinning', topItemCount: 91, topMonth: 5, topMonthCount: 14,
      topWeekday: 3, longestWeekStreak: 30, persona: 'vroegeVogel', rank: 1,
    });
    expect(customer(dataset, 'Jonas Claes')).toMatchObject({ persona: 'nachtuil', rank: 6 });
    expect(customer(dataset, 'Emma Wouters')).toMatchObject({ persona: 'weekendStrijder' });
  });

  it('detects the webshop mapping and calculates Dries’s order total', () => {
    const dataset = demo('demo-webshop-bestellingen');
    expect(dataset.mapping).toMatchObject({
      customerKey: 'E-mail', customerName: 'Klantnaam', date: 'Besteldatum', item: 'Product', amount: 'Totaal (EUR)',
    });
    expect(dataset.normalized.rows).toHaveLength(322);
    expect(dataset.stats.totalCustomers).toBe(45);
    const dries = customer(dataset, 'Dries Jacobs');
    expect(dries.count).toBe(35);
    expect(dries.totalAmount).toBeCloseTo(1648.55, 2);
  });

  it('detects the simracing mapping and calculates Laura’s bookings', () => {
    const dataset = demo('demo-simracing-boekingen');
    expect(dataset.mapping).toMatchObject({
      customerKey: 'customer', customerName: null, date: 'booking_date', time: 'start_time', item: 'track', amount: 'price',
    });
    expect(dataset.normalized.rows).toHaveLength(167);
    expect(dataset.stats.totalCustomers).toBe(35);
    expect(customer(dataset, 'Laura Claes').count).toBe(15);
  });
});

describe('dates and copy', () => {
  it('parses Belgian dates in local time', () => {
    expect(parseDate('14/03/2026 07:12')).toEqual({ date: new Date(2026, 2, 14, 7, 12), hasTime: true });
    expect(parseDate('31/02/2026')).toBeNull();
  });

  it('formats Belgian euros and preserves unknown template variables', () => {
    expect(fillTemplate('{naam} {onbekend}', { naam: 'Lotte' })).toBe('Lotte {onbekend}');
    expect(formatMoney(1648.55).replace(/[\u00A0\u202F]/g, ' ')).toBe('€ 1.648,55');
  });

  it('renders Lotte’s seven story slides and final share card', () => {
    const dataset = demo('demo-gym-checkins');
    const slides = slideTexts(customer(dataset, 'Lotte Peeters'), DEFAULT_SETTINGS, {
      year: dataset.normalized.year,
      hasAmount: dataset.normalized.hasAmount,
      totalCustomers: dataset.stats.totalCustomers,
    });
    expect(slides.map((slide) => slide.id)).toEqual([
      'intro', 'totaal', 'favoriet', 'ritme', 'topmaand', 'rang', 'cadeau', 'deelkaart',
    ]);
    expect(slides[0].title).toBe('Lotte, dit was jouw 2026 bij Jouw zaak.');
  });
});
