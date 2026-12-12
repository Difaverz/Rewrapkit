import { UI } from './copy';
import { detectMapping } from './detect';
import { normalize } from './normalize';
import { parseCsv } from './parse';
import { computeStats } from './stats';
import type { Dataset, Mapping, Settings } from './types';

export * from './blocks';
export * from './chart';
export * from './copy';
export * from './detect';
export { evaluateFormula, formulaTruthy } from './formula';
export * from './layout';
export * from './lint';
export * from './normalize';
export * from './package';
export * from './parse';
export * from './stats';
export * from './types';

export const DEFAULT_SETTINGS: Settings = {
  businessName: 'Your business',
  businessType: 'visits',
  reward: UI.rewardDefault,
  brandColor: '#ff5a1f',
};

export function loadDataset(text: string, confirmedMapping?: Mapping): Dataset {
  const table = parseCsv(text);
  const detect = detectMapping(table);
  const mapping = confirmedMapping ?? detect.mapping;
  const normalized = normalize(table, mapping);
  const stats = computeStats(normalized.rows, normalized.year);
  return { table, detect, mapping, normalized, stats };
}
export * from './formula';
