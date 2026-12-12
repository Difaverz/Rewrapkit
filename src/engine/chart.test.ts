import { describe, expect, it } from 'vitest';
import { EXAMPLE_STATS } from './blocks';
import { chartSeries } from './chart';
import { BUILDER, MONTHS, WEEKDAYS } from './copy';

describe('chart series', () => {
  it('uses month initials and highlights the busiest month', () => {
    expect(chartSeries(EXAMPLE_STATS, 'months')).toEqual({
      labels: MONTHS.map((month) => month[0]), values: EXAMPLE_STATS.months, highlight: EXAMPLE_STATS.topMonth,
    });
  });

  it('uses Monday-first weekdays and keeps older packages readable without weekday counts', () => {
    const labels = WEEKDAYS.map((day) => day.slice(0, 2));
    expect(chartSeries(EXAMPLE_STATS, 'weekdays')).toEqual({ labels, values: EXAMPLE_STATS.weekdays, highlight: 3 });
    expect(chartSeries({ ...EXAMPLE_STATS, weekdays: undefined }, 'weekdays')).toEqual({
      labels, values: [0, 0, 0, 0, 0, 0, 0], highlight: 3,
    });
  });

  it('rounds known dayparts to 100 and highlights the largest share', () => {
    const labels = [BUILDER.dayparts.early, BUILDER.dayparts.day, BUILDER.dayparts.late];
    expect(chartSeries(EXAMPLE_STATS, 'dayparts')).toEqual({ labels, values: [62, 30, 8], highlight: 0 });
    expect(chartSeries({ ...EXAMPLE_STATS, earlyShare: 0.495, lateShare: 0.505 }, 'dayparts').values).toEqual([50, 0, 50]);
  });

  it('leaves dayparts empty when visit times are unavailable', () => {
    const result = chartSeries({ ...EXAMPLE_STATS, lateShare: null }, 'dayparts');
    expect(result.values).toEqual([0, 0, 0]);
    expect(result.highlight).toBe(-1);
  });
});
