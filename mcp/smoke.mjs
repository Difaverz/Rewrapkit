import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const csvPath = fileURLToPath(new URL('../data/demo-gym-checkins.csv', import.meta.url));
const serverPath = fileURLToPath(new URL('./dist/mcp/src/index.js', import.meta.url));
const client = new Client({ name: 'rewrapkit-smoke', version: '0.1.0' });
const transport = new StdioClientTransport({ command: process.execPath, args: [serverPath] });

async function call(name, args) {
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 5000 });
  assert.equal(result.isError, undefined, JSON.stringify(result.content));
  const content = result.content[0];
  assert.equal(content?.type, 'text');
  const data = JSON.parse(content.text);
  console.log(name, name === 'export_wrap_package' ? `${data.totalCustomers} customers` : JSON.stringify(data, null, 2));
  return data;
}

try {
  await client.connect(transport, { timeout: 5000 });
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
} finally {
  await client.close();
}
