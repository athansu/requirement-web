import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import vm from 'node:vm';

const sourceUrl = 'https://toolkitty.pages.dev/js/registry.js';
const response = await fetch(sourceUrl, {signal: AbortSignal.timeout(20000)});
if (!response.ok) throw new Error(`Toolkitty registry request failed: ${response.status}`);
const source = await response.text();
const sandbox = { window: {} };
vm.createContext(sandbox, {codeGeneration:{strings:false,wasm:false}});
vm.runInContext(source, sandbox, { filename: 'toolkitty-registry.js', timeout: 1000 });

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
if (!tools.length || !categories.length || new Set(tools.map(t=>t.id)).size !== tools.length) throw Error('Invalid registry: no tools/categories or duplicate IDs');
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
const target = new URL('./toolkitty-baseline.json', import.meta.url);
const previous = await readFile(target,'utf8').then(JSON.parse).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
const prior = new Map((previous?.tools || []).map(t=>[t.id,t]));
const current = new Map(tools.map(t=>[t.id,t]));
const added = tools.filter(t=>!prior.has(t.id)).map(t=>t.id);
const removed = (previous?.tools || []).filter(t=>!current.has(t.id)).map(t=>t.id);
const changed = tools.filter(t=>prior.has(t.id)).flatMap(t=>{
  const fields = Object.keys(t).filter(k=>JSON.stringify(t[k])!==JSON.stringify(prior.get(t.id)[k])).map(k=>({field:k,before:prior.get(t.id)[k],after:t[k]}));
  return fields.length?[{id:t.id,fields}]:[];
});
console.log(JSON.stringify({previousCapturedAt:previous?.capturedAt,currentCapturedAt:baseline.capturedAt,previousTotal:previous?.total,total:baseline.total,sourceShaChanged:previous?.sourceSha256!==baseline.sourceSha256,added,removed,changed},null,2));
if(process.argv.includes('--write')) {
  await writeFile(target, `${JSON.stringify(baseline,null,2)}\n`);
  console.log('Saved new registry baseline (previous version retained in Git history).');
} else console.log('Dry run: pass --write to update the snapshot after review.');
