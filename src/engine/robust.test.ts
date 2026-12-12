import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPackage, DEFAULT_SETTINGS, loadDataset, slideTexts } from './index';

const ctxOf = (d: ReturnType<typeof loadDataset>) => ({
  year: d.normalized.year,
  hasAmount: d.normalized.hasAmount,
  totalCustomers: d.stats.totalCustomers,
});

describe('robustness: odd CSV files never crash', () => {
  it('empty text', () => {
    const d = loadDataset('');
    expect(d.stats.customers).toEqual([]);
  });

  it('header only', () => {
    const d = loadDataset('email,date\n');
    expect(d.stats.customers).toEqual([]);
  });

  it('no date column at all', () => {
    const d = loadDataset('name,product\nAnn,Tea\nBob,Coffee\n');
    expect(d.detect.mapping.date).toBeNull();
    expect(d.stats.customers).toEqual([]);
  });

  it('only unreadable dates are skipped and counted', () => {
    const d = loadDataset('email,date\na@x.be,not a date\nb@x.be,32/13/2026\n');
    expect(d.normalized.skipped).toBe(2);
    expect(d.stats.customers).toEqual([]);
  });

  it('a single customer with one visit gets friendly low-activity slides', () => {
    const d = loadDataset('email,date\nann@x.be,2026-03-04\n');
    expect(d.stats.customers).toHaveLength(1);
    const c = d.stats.customers[0];
    expect(c.lowActivity).toBe(true);
    const slides = slideTexts(c, DEFAULT_SETTINGS, ctxOf(d));
    expect(slides.some((s) => s.id === 'rang')).toBe(false);
    expect(slides.every((s) => !/undefined|NaN|null/.test(s.title + s.subtitle))).toBe(true);
  });

  it('quoted fields, CRLF line ends, BOM and semicolons', () => {
    const csv = '﻿Klant;Datum;Product\r\n"Peeters, Ann";14/03/2026 07:12;"Tea; green"\r\n"Peeters, Ann";15/03/2026;Tea\r\n';
    const d = loadDataset(csv);
    expect(d.stats.customers).toHaveLength(1);
    expect(d.stats.customers[0].count).toBe(2);
  });

  it('20 000 rows stay fast', () => {
    const lines = ['email,date,product,amount'];
    for (let i = 0; i < 20000; i += 1) {
      const day = String((i % 28) + 1).padStart(2, '0');
      const month = String((i % 12) + 1).padStart(2, '0');
      lines.push(`c${i % 900}@x.be,2026-${month}-${day} 0${i % 10}:15,Item ${i % 7},${(i % 50) + 0.5}`);
    }
    const start = performance.now();
    const d = loadDataset(lines.join('\n'));
    const pkg = buildPackage(d, DEFAULT_SETTINGS);
    expect(pkg.customers).toHaveLength(900);
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it('every slide text is filled for every sample customer', () => {
    for (const file of ['demo-gym-checkins.csv', 'demo-webshop-bestellingen.csv', 'demo-simracing-boekingen.csv']) {
      const text = readFileSync(`data/${file}`, 'utf8');
      const d = loadDataset(text);
      for (const c of d.stats.customers) {
        for (const s of slideTexts(c, DEFAULT_SETTINGS, ctxOf(d))) {
          expect(s.title + s.subtitle).not.toMatch(/\{[a-zA-Z]+\}|undefined|NaN/);
        }
      }
    }
  });
});
