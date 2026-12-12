import { readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { buildPackage, DEFAULT_SETTINGS, loadDataset, slideTexts } from '../../src/engine';

const projectRoot = realpathSync(resolve(__dirname, '../../../..'));

function isProjectCsv(path: string) {
  const localPath = relative(projectRoot, path);
  const parts = localPath.split(sep);
  return !isAbsolute(localPath) && parts[0] !== '..' && extname(localPath).toLowerCase() === '.csv'
    && !parts.some((part) => /^\.env/i.test(part));
}

function loadCsv(csvPath: string) {
  const path = resolve(projectRoot, csvPath);
  const error = 'Select a CSV file inside the Rewrapkit project.';
  if (!isProjectCsv(path)) throw new Error(error);
  const actualPath = realpathSync(path);
  if (!isProjectCsv(actualPath) || !statSync(actualPath).isFile()) throw new Error(error);
  return loadDataset(readFileSync(actualPath, 'utf8'));
}

function toolResponse(compute: () => unknown) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(compute(), null, 2) }] };
  } catch (error) {
    return {
      isError: true,
      content: [{ type: 'text' as const, text: error instanceof Error ? error.message : 'The CSV could not be processed.' }],
    };
  }
}

function searchable(value: string) {
  return value.trim().toLocaleLowerCase('nl-BE').normalize('NFD').replace(/\p{M}/gu, '');
}

const server = new McpServer({ name: 'wrapped', version: '0.1.0' });
const csvPath = z.string().trim().min(1).describe('Path to a project CSV, absolute or relative to the project root');
const annotations = { readOnlyHint: true, openWorldHint: false };

server.registerTool('analyze_customers', {
  description: 'Detect columns and summarize the latest calendar year in a CSV.',
  inputSchema: { csvPath },
  annotations,
}, ({ csvPath }) => toolResponse(() => {
  const { detect, normalized, stats } = loadCsv(csvPath);
  return {
    mapping: detect.mapping,
    confidence: detect.confidence,
    rowCount: normalized.rows.length,
    customerCount: stats.totalCustomers,
    year: normalized.year,
    skipped: normalized.skipped,
    hasAmount: normalized.hasAmount,
  };
}));

server.registerTool('list_top_customers', {
  description: 'List the customers with the most activity.',
  inputSchema: { csvPath, n: z.number().int().positive().default(10) },
  annotations,
}, ({ csvPath, n }) => toolResponse(() => {
  const { stats } = loadCsv(csvPath);
  return stats.customers.slice(0, n).map(({ rank, name, count, persona }) => ({ rank, name, count, persona }));
}));

server.registerTool('get_customer_wrap', {
  description: 'Find a customer by name or key and render their Wrapped slides.',
  inputSchema: {
    csvPath,
    customer: z.string().trim().min(1),
    businessName: z.string().trim().min(1).optional(),
  },
  annotations,
}, ({ csvPath, customer, businessName }) => toolResponse(() => {
  const { normalized, stats } = loadCsv(csvPath);
  const query = searchable(customer);
  if (!query) throw new Error('Provide a customer name or key.');
  const candidates = stats.customers.map((entry) => ({
    entry,
    name: searchable(entry.name),
    key: searchable(entry.customerKey),
  }));
  const match = candidates.find(({ name, key }) => name === query || key === query)
    ?? candidates.find(({ name, key }) => name.includes(query) || key.includes(query));
  if (!match) throw new Error('Customer not found.');

  const settings = { ...DEFAULT_SETTINGS, businessName: businessName ?? DEFAULT_SETTINGS.businessName };
  const ctx = { year: normalized.year, hasAmount: normalized.hasAmount, totalCustomers: stats.totalCustomers };
  return { stats: match.entry, slides: slideTexts(match.entry, settings, ctx) };
}));

server.registerTool('export_wrap_package', {
  description: 'Render a portable Rewrapkit package from a project CSV, including optional reward URLs.',
  inputSchema: {
    csvPath,
    businessName: z.string().trim().min(1).optional(),
    origin: z.string().trim().min(1).optional(),
  },
  annotations,
}, ({ csvPath, businessName, origin }) => toolResponse(() => {
  const settings = { ...DEFAULT_SETTINGS, businessName: businessName ?? DEFAULT_SETTINGS.businessName };
  return buildPackage(loadCsv(csvPath), settings, { origin });
}));

server.connect(new StdioServerTransport()).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
