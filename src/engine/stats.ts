import type { CustomerStats, Persona, Row, StatsResult } from './types';

const alphabetical = new Intl.Collator('nl-BE').compare;

function countValue(counts: Map<string, number>, value: string | undefined) {
  if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
}

function topValue(counts: Map<string, number>) {
  return [...counts].sort(([left, leftCount], [right, rightCount]) =>
    rightCount - leftCount || alphabetical(left, right),
  )[0];
}

function firstMaxIndex(counts: number[]) {
  return counts.indexOf(Math.max(...counts));
}

function isoMonday(timestamp: Date, weekday: number) {
  const day = new Date(0);
  day.setUTCFullYear(timestamp.getFullYear(), timestamp.getMonth(), timestamp.getDate());
  return Math.floor((day.getTime() / 86_400_000 - weekday + 3) / 7);
}

function longestStreak(weeks: Set<number>) {
  let longest = 0;
  let consecutive = 0;
  let previous = -Infinity;
  for (const week of [...weeks].sort((a, b) => a - b)) {
    consecutive = week === previous + 1 ? consecutive + 1 : 1;
    longest = Math.max(longest, consecutive);
    previous = week;
  }
  return longest;
}

function getPersona(earlyShare: number | null, lateShare: number | null, weekendShare: number, streak: number): Persona {
  if ((earlyShare ?? 0) >= 0.4) return 'vroegeVogel';
  if ((lateShare ?? 0) >= 0.4) return 'nachtuil';
  if (weekendShare >= 0.5) return 'weekendStrijder';
  if (streak >= 8) return 'nietTeStoppen';
  return 'trouweFan';
}

function getRewardCode(key: string) {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  }
  const suffix = ((hash >>> 0) % (36 ** 4)).toString(36).toUpperCase().padStart(4, '0');
  return `WRAP26-${suffix}`;
}

function summarize(customerKey: string, rows: Row[], hasAmount: boolean): CustomerStats {
  const names = new Map<string, number>();
  const items = new Map<string, number>();
  const weeks = new Set<number>();
  const months = Array<number>(12).fill(0);
  const weekdays = Array<number>(7).fill(0);
  let timed = 0;
  let early = 0;
  let late = 0;
  let amount = 0;

  for (const row of rows) {
    const weekday = (row.timestamp.getDay() + 6) % 7;
    weekdays[weekday]++;
    months[row.timestamp.getMonth()]++;
    weeks.add(isoMonday(row.timestamp, weekday));
    countValue(names, row.customerName);
    countValue(items, row.item);
    amount += row.amount ?? 0;
    if (row.hasTime) {
      timed++;
      const hour = row.timestamp.getHours();
      if (hour < 9) early++;
      if (hour >= 19) late++;
    }
  }

  const count = rows.length;
  const earlyShare = timed / count >= 0.8 ? early / count : null;
  const lateShare = timed / count >= 0.8 ? late / count : null;
  const weekendShare = (weekdays[5] + weekdays[6]) / count;
  const streak = longestStreak(weeks);
  const [topItem, topItemCount] = topValue(items) ?? [null, 0];
  const topMonth = firstMaxIndex(months);
  const knownName = topValue(names)?.[0];
  const name = knownName ?? customerKey;
  const emailPrefix = !knownName ? /^([^\s@]+)@[^\s@]+$/.exec(name)?.[1] : undefined;
  const firstName = emailPrefix
    ? emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1)
    : name.split(/\s+/)[0];

  return {
    customerKey, name, firstName, count, perWeek: Math.round(count / 52 * 10) / 10,
    totalAmount: hasAmount ? amount : null, topItem, topItemCount, topMonth,
    topMonthCount: months[topMonth], months, weekdays, topWeekday: firstMaxIndex(weekdays),
    longestWeekStreak: streak, earlyShare, lateShare, weekendShare,
    rank: 0, topPercent: 0, persona: getPersona(earlyShare, lateShare, weekendShare, streak),
    lowActivity: count < 5, rewardCode: getRewardCode(customerKey),
  };
}

export function computeStats(rows: Row[], year: number): StatsResult {
  const byCustomer = new Map<string, Row[]>();
  let hasAmount = false;
  for (const row of rows) {
    if (row.timestamp.getFullYear() !== year) continue;
    const existing = byCustomer.get(row.customerKey);
    if (existing) existing.push(row);
    else byCustomer.set(row.customerKey, [row]);
    hasAmount ||= row.amount !== undefined;
  }

  const customers = [...byCustomer].map(([key, customerRows]) => summarize(key, customerRows, hasAmount));
  customers.sort((left, right) => right.count - left.count || alphabetical(left.name, right.name));
  let rank = 0;
  for (const [index, customer] of customers.entries()) {
    if (customer.count !== customers[index - 1]?.count) rank = index + 1;
    customer.rank = rank;
    customer.topPercent = Math.ceil(100 * rank / customers.length);
  }
  return { customers, totalCustomers: customers.length };
}
