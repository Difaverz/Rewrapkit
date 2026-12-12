import { parseAmount, parseDate } from './normalize';
import type { DetectResult, Mapping, Role, Table } from './types';

const synonyms: Record<Role, string[]> = {
  customerKey: ['memberid', 'lidnummer', 'klantnummer', 'customerid', 'clientid', 'email', 'mail'],
  customerName: ['membername', 'naam', 'klantnaam', 'klant', 'lid', 'customer', 'client', 'name', 'customername'],
  date: ['datum', 'date', 'besteldatum', 'orderdate', 'checkintime', 'checkin', 'timestamp', 'tijdstip', 'createdat', 'bookingdate', 'geboektop'],
  time: ['tijd', 'time', 'starttime', 'uur', 'starttijd'],
  item: ['product', 'artikel', 'les', 'class', 'activiteit', 'activity', 'track', 'circuit', 'dienst', 'service'],
  amount: ['bedrag', 'prijs', 'totaal', 'total', 'amount', 'price', 'eur', 'omzet'],
};

export function detectMapping(table: Table): DetectResult {
  const mapping: Mapping = { customerKey: null, customerName: null, date: null, time: null, item: null, amount: null };
  const columns = table.headers.map((header, index) => ({
    header,
    key: header.toLowerCase().normalize('NFD').replace(/[\p{M}\s_()\-]/gu, ''),
    index,
  })).filter((column) => column.header.length > 0);
  const used = new Set<number>();

  for (const role of Object.keys(synonyms) as Role[]) {
    const column = columns.find(({ key, index }) => !used.has(index) && synonyms[role].some(
      (word) => role === 'amount' ? key.includes(word) : word === key,
    ));
    if (column) {
      mapping[role] = column.header;
      used.add(column.index);
    }
  }

  const useNameAsKey = () => {
    if (mapping.customerKey === null && mapping.customerName !== null) {
      mapping.customerKey = mapping.customerName;
      mapping.customerName = null;
    }
  };
  useNameAsKey();
  const confidence = mapping.customerKey !== null && mapping.date !== null ? 'high' : 'medium';
  const profiles = columns.filter(({ index }) => !used.has(index)).map((column) => ({
    ...column,
    values: table.rows.map((row) => row[column.index]?.trim() ?? '').filter(Boolean),
  })).filter(({ values }) => values.length > 0);

  const looksLikeTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  const fits = (values: string[], check: (value: string) => boolean) => values.filter(check).length / values.length >= 0.8;

  const sniff = (role: Role, check: (values: string[]) => boolean) => {
    if (mapping[role] !== null) return;
    const column = profiles.find(({ index, values }) => !used.has(index) && check(values));
    if (column) {
      mapping[role] = column.header;
      used.add(column.index);
    }
  };
  sniff('date', (values) => fits(values, (value) => parseDate(value) !== null));
  sniff('time', (values) => fits(values, looksLikeTime));
  sniff('amount', (values) => fits(values, (value) => parseAmount(value) !== null)
    && values.some((value) => /[.,]/.test(value) && parseAmount(value) !== null));

  const isText = (values: string[]) => fits(values, (value) =>
    /\p{L}/u.test(value) && parseDate(value) === null && parseAmount(value) === null);
  sniff('customerKey', (values) => isText(values) && new Set(values).size > 30);
  sniff('item', (values) => isText(values) && new Set(values).size <= 30);

  return { mapping, confidence };
}
