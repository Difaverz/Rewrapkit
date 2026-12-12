import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPackage, DEFAULT_SETTINGS, loadDataset } from '../engine';
import { selectCustomer } from './selectCustomer';

const csv = readFileSync(new URL('../../data/demo-gym-checkins.csv', import.meta.url), 'utf8');
const customers = buildPackage(loadDataset(csv), DEFAULT_SETTINGS).customers;

describe('embed customer selection', () => {
  it('uses the first customer when the attribute is absent', () => {
    expect(selectCustomer(customers, null)?.name).toBe('Lotte Peeters');
  });

  it('matches exact keys and case- or accent-insensitive names', () => {
    expect(selectCustomer(customers, customers[0].key)).toBe(customers[0]);
    expect(selectCustomer(customers, ' jóNAS CLAES ')?.name).toBe('Jonas Claes');
  });

  it('returns no customer for an unknown name or empty package', () => {
    expect(selectCustomer(customers, 'missing customer')).toBeUndefined();
    expect(selectCustomer([], null)).toBeUndefined();
  });
});
