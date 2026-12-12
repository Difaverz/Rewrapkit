import { BUILDER, MONTHS, WEEKDAYS } from './copy';
import type { ChartData, CustomerStats } from './types';

export function chartSeries(stats: CustomerStats, data: ChartData): { labels: string[]; values: number[]; highlight: number } {
  if (data === 'months') {
    return { labels: MONTHS.map((month) => month[0]), values: [...stats.months], highlight: stats.topMonth };
  }
  if (data === 'weekdays') {
    const labels = WEEKDAYS.map((day) => day.slice(0, 2));
    return { labels, values: stats.weekdays ? [...stats.weekdays] : labels.map(() => 0), highlight: stats.topWeekday };
  }

  const { early, day, late } = BUILDER.dayparts;
  const labels = [early, day, late];
  if (stats.earlyShare === null || stats.lateShare === null) return { labels, values: [0, 0, 0], highlight: -1 };

  const earlyPercent = Math.round(stats.earlyShare * 100);
  // Two independently rounded shares can sum to 101 even when their exact sum is 100.
  const latePercent = Math.min(100 - earlyPercent, Math.round(stats.lateShare * 100));
  const values = [earlyPercent, 100 - earlyPercent - latePercent, latePercent];
  return { labels, values, highlight: values.indexOf(Math.max(...values)) };
}
