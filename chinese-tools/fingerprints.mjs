// Compare bytes only. Never evaluate or save third-party tool implementations.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
const target = new URL('./toolkitty-scripts.json', import.meta.url);
const { tools } = JSON.parse(await readFile(new URL('./toolkitty-baseline.json', import.meta.url)));
const previous = await readFile(target,'utf8').then(JSON.parse).catch(e=>{
  if (e.code !== 'ENOENT') throw e;
  return {};
});
const queue = tools.slice(), hashes = new Map(), failed = [];
async function worker() {
  while (queue.length) {
    const {id,file} = queue.shift();
    try {
      if (!/^[\w-]+\/[\w-]+\.js$/.test(file)) throw Error('Unexpected path');
      const res = await fetch('https://toolkitty.pages.dev/tools/'+file, {signal:AbortSignal.timeout(20000),redirect:'error'});
      if (!res.ok || !/javascript/i.test(res.headers.get('content-type'))) throw Error('Invalid response '+res.status);
      hashes.set(id,createHash('sha256').update(new Uint8Array(await res.arrayBuffer())).digest('hex'));
    } catch (err) { failed.push([id,err.message]); }
  }
}
await Promise.all(Array.from({length:4},worker));
const entries = [...hashes].sort(([a],[b])=>a.localeCompare(b));
console.log({checked:entries.length, failed, firstSeen:entries.filter(([id])=>!previous[id]).length,
  changed:entries.filter(([id,h])=>previous[id] && previous[id]!==h).map(([id])=>id)});
if (failed.length) process.exitCode=1;
else if (process.argv.includes('--write')) await writeFile(target,JSON.stringify(Object.fromEntries(entries),null,2)+'\n');
