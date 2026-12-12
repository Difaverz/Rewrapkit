import { closeSync, mkdirSync, openSync, readFileSync, realpathSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  buildPackage, DEFAULT_SETTINGS, evaluateFormula, explainSettings, fillTemplate, formulaTruthy, lintWrap,
  loadDataset, parsePackage, parseSettings, resolveBlockColor, resolveSlideColors, resolveStoryVariables,
  SLIDE_IDS, slideFormula, slideTexts, slideVisible, slugify,
} from '../../src/engine';
import type { CustomerStats, Dataset, Settings, WrapContext } from '../../src/engine';

const projectRoot = realpathSync(resolve(__dirname, '../../../..'));

function isProjectFile(path: string, extension: string) {
  const localPath = relative(projectRoot, path);
  const parts = localPath.split(sep);
  return !isAbsolute(localPath) && parts[0] !== '..' && extname(localPath).toLowerCase() === extension
    && !parts.some((part) => /^\.env/i.test(part));
}

function readProjectFile(input: string, extension: string) {
  const path = resolve(projectRoot, input);
  const error = `Select a ${extension} file inside the Rewrapkit project.`;
  if (!isProjectFile(path, extension)) throw new Error(error);
  const actualPath = realpathSync(path);
  if (!isProjectFile(actualPath, extension) || !statSync(actualPath).isFile()) throw new Error(error);
  return { path: actualPath, text: readFileSync(actualPath, 'utf8') };
}

function loadCsv(csvPath: string) {
  return loadDataset(readProjectFile(csvPath, '.csv').text);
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

function findCustomer(customers: CustomerStats[], query?: string): CustomerStats {
  if (query === undefined) {
    if (!customers[0]) throw new Error('The CSV has no customers with activity.');
    return customers[0];
  }
  const search = searchable(query);
  const candidates = customers.map((customer) => ({
    customer, name: searchable(customer.name), key: searchable(customer.customerKey),
  }));
  const result = candidates.find(({ name, key }) => name === search || key === search)
    ?? candidates.find(({ name, key }) => name.includes(search) || key.includes(search));
  if (!result) throw new Error('Customer not found.');
  return result.customer;
}

function wrapContext({ normalized, stats }: Dataset): WrapContext {
  return { year: normalized.year, hasAmount: normalized.hasAmount, totalCustomers: stats.totalCustomers };
}

function decodeSettings(input: unknown): unknown {
  if (typeof input !== 'string') return input;
  const { text } = readProjectFile(input, '.json');
  try { return JSON.parse(text); }
  catch { throw new Error('The settings file is not valid JSON.'); }
}

function validateSettings(input: unknown): Settings {
  const decoded = decodeSettings(input);
  const settings = parseSettings(decoded);
  if (!settings) throw new Error(explainSettings(decoded).join('\n'));
  return settings;
}

function writeLocalPackage(slug: string, content: string): { path: string; openUrl: string } {
  const publicDir = resolve(projectRoot, 'public');
  if (relative(publicDir, realpathSync(publicDir))) throw new Error('The project public directory must be local.');
  const dir = resolve(publicDir, 'ai');
  mkdirSync(dir, { recursive: true });
  if (relative(dir, realpathSync(dir))) throw new Error('The project public/ai directory must be local.');

  for (let attempt = 1; attempt <= 100; attempt += 1) {
    const file = `${slug}${attempt === 1 ? '' : `-${attempt}`}.json`;
    const path = resolve(dir, file);
    let fd: number;
    try { fd = openSync(path, 'wx'); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue;
      throw error;
    }
    try {
      try { writeFileSync(fd, content, 'utf8'); }
      finally { closeSync(fd); }
    } catch (error) {
      unlinkSync(path);
      throw error;
    }
    return { path, openUrl: `http://localhost:5174/#/load/ai/${file}` };
  }
  throw new Error('Choose a different Wrap name. All local filenames for this name already exist.');
}

export const server = new McpServer({ name: 'wrapped', version: '0.1.0' });
const csvPath = z.string().trim().min(1).describe('Path to a project CSV, absolute or relative to the project root');
const customerQuery = z.string().trim().min(1).optional().describe('Customer name or key. Defaults to the top customer.');
const settingsInput = z.union([z.record(z.string(), z.unknown()), z.string().trim().min(1)])
  .describe('A settings JSON object, a package containing settings, or a path to a project JSON file.');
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
  const dataset = loadCsv(csvPath);
  const match = findCustomer(dataset.stats.customers, customer);
  const settings = { ...DEFAULT_SETTINGS, businessName: businessName ?? DEFAULT_SETTINGS.businessName };
  return { stats: match, slides: slideTexts(match, settings, wrapContext(dataset)) };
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

server.registerTool('get_design_guide', {
  description: 'Read the complete Rewrapkit authoring and design guide.',
  annotations,
}, () => ({ content: [{ type: 'text', text: readProjectFile('docs/AI-GUIDE.md', '.md').text }] }));

server.registerTool('get_variables', {
  description: 'List the customer variables, with short, long and representative values across the CSV.',
  inputSchema: { csvPath, customer: customerQuery },
  annotations,
}, ({ csvPath, customer }) => toolResponse(() => {
  const dataset = loadCsv(csvPath);
  const { customers } = dataset.stats;
  const chosen = findCustomer(customers, customer);
  const ctx = wrapContext(dataset);
  const chosenVars = resolveStoryVariables(chosen, DEFAULT_SETTINGS, ctx);
  const allVars = customers.map((entry) => resolveStoryVariables(entry, DEFAULT_SETTINGS, ctx));
  const variables = Object.entries(chosenVars).map(([name, value]) => {
    let min = value;
    let max = value;
    for (const vars of allVars) {
      const current = vars[name];
      if (current.length < min.length) min = current;
      if (current.length > max.length) max = current;
    }
    const sample = [...new Set([allVars[0], allVars[Math.floor(allVars.length / 2)], allVars[allVars.length - 1]]
      .map((vars) => vars[name]))];
    return { name, value, min, max, minLength: min.length, maxLength: max.length, sample };
  });
  return { customer: chosen.name, variables };
}));

server.registerTool('lint_wrap', {
  description: 'Validate authored settings and check the story against every customer in a project CSV.',
  inputSchema: { csvPath, settings: settingsInput },
  annotations,
}, ({ csvPath, settings }) => toolResponse(() => {
  const decoded = decodeSettings(settings);
  const parsed = parseSettings(decoded);
  if (!parsed) return { valid: false, errors: explainSettings(decoded), issues: [] };
  const dataset = loadCsv(csvPath);
  return { valid: true, errors: [], issues: lintWrap(parsed, dataset.stats.customers, wrapContext(dataset)) };
}));

server.registerTool('preview_wrap', {
  description: 'Preview filled blocks and explain which authored slides are visible to one customer.',
  inputSchema: { csvPath, settings: settingsInput, customer: customerQuery },
  annotations,
}, ({ csvPath, settings, customer }) => toolResponse(() => {
  const parsed = validateSettings(settings);
  const dataset = loadCsv(csvPath);
  const chosen = findCustomer(dataset.stats.customers, customer);
  const ctx = wrapContext(dataset);
  if (parsed.customSlides === undefined) {
    const slides = slideTexts(chosen, parsed, ctx);
    const shown = new Set(slides.map(({ id }) => id));
    return {
      customer: chosen.name,
      visible: slides,
      hidden: SLIDE_IDS.filter((id) => !shown.has(id)).map((id) => ({ id, reason: 'Disabled or ineligible for this customer.' })),
    };
  }

  const vars = resolveStoryVariables(chosen, parsed, ctx);
  const visible = [];
  const hidden = [];
  for (const slide of parsed.customSlides) {
    const formula = slideFormula(slide);
    let result: ReturnType<typeof evaluateFormula> = slideVisible(slide, chosen, vars);
    let formulaError: string | undefined;
    try { if (slide.when?.trim()) result = evaluateFormula(formula, vars); }
    catch (error) { formulaError = error instanceof Error ? error.message : String(error); }
    if (!formulaTruthy(result)) {
      hidden.push({ id: slide.id, name: slide.name, formula, result, reason: 'The condition is false for this customer.' });
      continue;
    }
    const colors = resolveSlideColors(slide, parsed);
    const namedColor = (id: string | undefined) => parsed.colors?.find((entry) => entry.id === id)?.value;
    visible.push({
      id: slide.id, name: slide.name, formula, result, formulaError, ...colors, bgImageId: slide.bgImageId,
      blocks: slide.blocks.map((block) => ({
        id: block.id, kind: block.kind, box: { x: block.x, y: block.y, w: block.w, h: block.h },
        text: block.uppercase ? fillTemplate(block.text ?? '', vars).toUpperCase() : fillTemplate(block.text ?? '', vars),
        color: resolveBlockColor(block, colors, parsed), fill: namedColor(block.fillColorId) ?? block.fill,
        stroke: namedColor(block.strokeColorId) ?? block.stroke, imageId: block.imageId,
      })),
    });
  }
  return { customer: chosen.name, visible, hidden };
}));

server.registerTool('write_wrap_package', {
  description: 'Write a validated preview package with its source CSV under the project public/ai directory.',
  inputSchema: { csvPath, settings: settingsInput, name: z.string().trim().min(1) },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
}, ({ csvPath, settings, name }) => toolResponse(() => {
  const parsed = validateSettings(settings);
  const file = readProjectFile(csvPath, '.csv');
  const pkg = buildPackage(loadDataset(file.text), parsed, { source: { name: basename(file.path), csv: file.text } });
  if (!parsePackage(pkg)?.source) throw new Error('The completed package did not pass package validation.');
  const slug = slugify(name);
  const fileSlug = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(slug) ? `wrap-${slug}` : slug;
  return writeLocalPackage(fileSlug, JSON.stringify(pkg, null, 2));
}));

if (require.main === module) {
  server.connect(new StdioServerTransport()).catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
