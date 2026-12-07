import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import vm from 'node:vm';

const sourceUrl = 'https://toolkitty.pages.dev/js/registry.js';
const response = await fetch(sourceUrl);
if (!response.ok) throw new Error(`Toolkitty registry request failed: ${response.status}`);

const source = await response.text();
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'toolkitty-registry.js' });

const categories = Array.from(sandbox.window.TA_CATS || [], (item) => ({ ...item }));
const tools = Array.from(sandbox.window.TA_TOOLS || [], (item) => ({
  id: item.id,
  category: item.cat,
  name: item.name,
  description: item.desc,
  keywords: item.keys,
  file: item.file,
  libraries: Array.from(item.libs || []),
  accepts: Array.from(item.accepts || []),
}));

const counts = Object.fromEntries(categories.map((category) => [
  category.id,
  tools.filter((tool) => tool.category === category.id).length,
]));

const baseline = {
  schemaVersion: 1,
  capturedAt: new Date().toISOString(),
  sourceUrl,
  sourceSha256: createHash('sha256').update(source).digest('hex'),
  total: tools.length,
  counts,
  categories,
  tools,
};

await writeFile(new URL('./toolkitty-baseline.json', import.meta.url), `${JSON.stringify(baseline, null, 2)}\n`);
console.log(`Captured ${tools.length} tools from ${sourceUrl}`);
