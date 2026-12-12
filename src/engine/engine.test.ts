import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, fillTemplate, formatMoney, loadDataset, parseDate, slideTexts, slideVariables, unknownVariables } from './index';
import type { Dataset, Settings, SlideId } from './types';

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

  it('formats euros for English copy and preserves unknown template variables', () => {
    expect(fillTemplate('{firstName} {unknown}', { firstName: 'Lotte' })).toBe('Lotte {unknown}');
    expect(formatMoney(1648.55)).toBe('€1,648.55');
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
    expect(slides[0].title).toBe('Lotte, this was your 2026 at Your business');
  });
});

describe('editor slide settings', () => {
  const dataset = demo('demo-gym-checkins');
  const lotte = customer(dataset, 'Lotte Peeters');
  const ctx = {
    year: dataset.normalized.year,
    hasAmount: dataset.normalized.hasAmount,
    totalCustomers: dataset.stats.totalCustomers,
  };

  function slidesWith(overrides: Partial<Settings>) {
    return slideTexts(lotte, { ...DEFAULT_SETTINGS, ...overrides }, ctx);
  }

  it('moves the reward first, skips repeated and invalid IDs, and appends the remaining defaults', () => {
    const slides = slidesWith({ slideOrder: ['cadeau', 'missing' as SlideId, 'cadeau'] });
    expect(slides.map((slide) => slide.id)).toEqual([
      'cadeau', 'intro', 'totaal', 'favoriet', 'ritme', 'topmaand', 'rang', 'deelkaart',
    ]);
  });

  it('omits a disabled slide even when it is explicitly ordered', () => {
    const slides = slidesWith({ slideOrder: ['favoriet', 'cadeau'], slides: { favoriet: { enabled: false } } });
    expect(slides.map((slide) => slide.id)).toEqual([
      'cadeau', 'intro', 'totaal', 'ritme', 'topmaand', 'rang', 'deelkaart',
    ]);
  });

  it('fills a variable in a custom slide title', () => {
    const slides = slidesWith({ slides: { intro: { title: 'Hi {firstName}' } } });
    expect(slides[0].title).toBe('Hi Lotte');
  });

  it('reports unknown variables', () => {
    const known = slideVariables('intro');
    expect(unknownVariables('Hi {foo} {firstName}', known)).toEqual(['foo']);
  });
});
