import assert from 'node:assert/strict';
import { readFileSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

const csvPath = fileURLToPath(new URL('../data/demo-gym-checkins.csv', import.meta.url));
const serverPath = fileURLToPath(new URL('./dist/mcp/src/index.js', import.meta.url));
const makeClient = () => new Client({ name: 'rewrapkit-smoke', version: '0.1.0' });
let client = makeClient();
let fallbackServer;
const require = createRequire(import.meta.url);
const { parsePackage } = require('./dist/src/engine/package.js');
let writtenPath;

async function call(name, args, json = true) {
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 5000 });
  assert.equal(result.isError, undefined, JSON.stringify(result.content));
  const content = result.content[0];
  assert.equal(content?.type, 'text');
  console.log(`${name} passed`);
  return json ? JSON.parse(content.text) : content.text;
}

try {
  try {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [serverPath] }), { timeout: 5000 });
  } catch (error) {
    if (error?.code !== 'EPERM') throw error;
    console.log('Child processes are blocked. Exercising the same MCP server through an in-memory transport.');
    await client.close();
    client = makeClient();
    fallbackServer = require(serverPath).server;
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await fallbackServer.connect(serverTransport);
    await client.connect(clientTransport, { timeout: 5000 });
  }
  const overview = await call('analyze_customers', { csvPath });
  assert.equal(overview.rowCount, 1699);
  assert.equal(overview.customerCount, 63);

  const leaders = await call('list_top_customers', { csvPath, n: 1 });
  assert.equal(leaders[0]?.name, 'Lotte Peeters');
  assert.equal(leaders[0]?.count, 118);

  const wrap = await call('get_customer_wrap', { csvPath, customer: 'Lótte Peeters', businessName: 'FitLab Hasselt' });
  assert.equal(wrap.stats.count, 118);
  assert.equal(wrap.slides[0]?.title, 'Lotte, this was your 2026 at FitLab Hasselt');

  const pkg = await call('export_wrap_package', { csvPath, businessName: 'FitLab Hasselt', origin: 'https://example.test/' });
  assert.equal(pkg.format, 'rewrap/1');
  assert.equal(pkg.customers.length, 63);
  assert.equal(pkg.totalCustomers, 63);
  assert.equal(pkg.customers[0]?.stats?.count, 118);
  assert.equal(pkg.customers[0]?.rewardUrl, `https://example.test/#/reward/${pkg.customers[0].rewardCode}`);

  const guide = await call('get_design_guide', {}, false);
  assert.match(guide, /lint_wrap/);
  assert.match(guide, /write_wrap_package/);

  const variables = await call('get_variables', { csvPath });
  assert.equal(variables.customer, 'Lotte Peeters');
  assert.equal(variables.variables.find(({ name }) => name === 'n')?.value, '118');

  const block = { id: 'headline', kind: 'text', x: 8, y: 20, w: 84, h: 25, size: 9, text: '{firstName}: {n} visits' };
  const settings = { ...pkg.settings, customSlides: [
    { id: 'hello', name: 'Hello', theme: 'ink', blocks: [block] },
    { id: 'hidden', name: 'Hidden', theme: 'brand', blocks: [block], when: '{n} > 200' },
  ] };
  const lint = await call('lint_wrap', { csvPath, settings });
  assert.equal(lint.valid, true);
  assert.deepEqual(lint.errors, []);
  assert.equal(lint.issues.some(({ level }) => level === 'error'), false);

  const preview = await call('preview_wrap', { csvPath, settings, customer: 'Lotte Peeters' });
  assert.equal(preview.visible[0]?.blocks[0]?.text, 'Lotte: 118 visits');
  assert.equal(preview.hidden[0]?.result, false);

  const written = await call('write_wrap_package', { csvPath, settings, name: 'Codex smoke preview' });
  writtenPath = written.path;
  assert.equal(written.openUrl, `http://localhost:5174/#/load/ai/${basename(writtenPath)}`);
  const restored = parsePackage(JSON.parse(readFileSync(writtenPath, 'utf8')));
  assert.equal(restored?.source?.name, 'demo-gym-checkins.csv');
  assert.equal(restored?.source?.csv, readFileSync(csvPath, 'utf8'));
  assert.equal(restored?.customers.length, 63);
  const lintFile = await call('lint_wrap', { csvPath, settings: writtenPath });
  assert.equal(lintFile.valid, true);
} finally {
  try { if (writtenPath) unlinkSync(writtenPath); }
  finally {
    await client.close();
    await fallbackServer?.close();
  }
}
