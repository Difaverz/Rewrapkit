import Papa from 'papaparse';
import type { Table } from './types';

export function parseCsv(text: string): Table {
  const { data } = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), {
    delimitersToGuess: [',', ';', '\t'],
    skipEmptyLines: 'greedy',
  });
  const [header = [], ...rows] = data;
  return { headers: header.map((cell) => cell.trim()), rows };
}
