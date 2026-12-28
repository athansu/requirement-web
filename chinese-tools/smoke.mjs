import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';
import { JSDOM, VirtualConsole } from 'jsdom';
import { PDFDocument } from 'pdf-lib';
import { unzipSync } from 'fflate';

const root = fileURLToPath(new URL('../frontend/dist/chinese-tools/', import.meta.url));
const server = createServer(async (req,res) => {
  try {
    const path = new URL(req.url,'http://localhost').pathname.replace(/^\/chinese-tools\//,'') || 'index.html';
    const type = {'.html':'text/html','.js':'text/javascript','.css':'text/css'}[extname(path)] || 'application/octet-stream';
    res.writeHead(200,{'Content-Type':type});res.end(await readFile(join(root,path)));
  } catch {res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const errors=[],downloads=[];
const vc = new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
const dom = await JSDOM.fromURL(`http://127.0.0.1:${server.address().port}/chinese-tools/`,{
  resources:'usable',runScripts:'dangerously',virtualConsole:vc,
  beforeParse(w) {
    w.scrollTo=()=>{};w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
    Object.defineProperty(w.crypto,'subtle',{value:webcrypto.subtle});
    w.URL.createObjectURL=blob=>{downloads.push(new Promise((resolve,reject)=>{const reader=new w.FileReader();reader.onload=()=>resolve(new Uint8Array(reader.result));reader.onerror=reject;reader.readAsArrayBuffer(blob);}));return 'blob:test';};
    w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click = new Proxy(w.HTMLAnchorElement.prototype.click,{apply(fn,self,args){if(self.download)return;return Reflect.apply(fn,self,args);}});
    const original=w.setTimeout.bind(w);w.setTimeout=(fn,ms,...args)=>original(fn,ms===30000?1:ms,...args);
  }
});
const w=dom.window, d=w.document;
const $=id=>{const node=d.getElementById(id);assert.ok(node,'Missing '+id);return node;};
const event=(node,type)=>node.dispatchEvent(new w.Event(type,{bubbles:true}));
const fill=(id,value)=>{const node=$(id);node.value=value;event(node,'input');};
const click=id=>$(id).click();
const until=async(fn,timeout=8000)=>{const stop=Date.now()+timeout;while(!fn()){if(Date.now()>stop)throw Error('Timeout waiting for UI; current status: '+d.body.textContent.slice(-350));await new Promise(r=>setTimeout(r,15));}};
const home=async()=>{if(w.location.hash!=='#/'&&w.location.hash!==''){d.querySelector('.tool-head a').click();}await until(()=>d.getElementById('tool-search'));d.querySelector('[data-shelf="全部"]').click();};
const open=async(query,id)=>{await home();fill('tool-search',query);const link=d.querySelector(`[data-tool-id="${id}"]`);assert.ok(link,'Search did not find '+id);link.click();await until(()=>w.location.hash==='#/tool/'+id&&d.querySelector('.tool-head'));};
const out=id=>$(id).value??$(id).textContent;
const run=async()=>{click('extra-run');await until(()=>!$('extra-run').disabled);};
const status=(id,kind)=>assert.ok($(id).classList.contains(kind),$(id).textContent);
const pdfRun=async()=>{click('pdf-run');await until(()=>!$('pdf-run').disabled);};
const pdfBytes=async(sizes)=>{const pdf=await PDFDocument.create();pdf.setTitle('Test fixture');pdf.setAuthor('Workshop smoke');sizes.forEach(size=>pdf.addPage([size,100]));return pdf.save();};
const choose=(files)=>{Object.defineProperty($('pdf-files'),'files',{configurable:true,value:files.map(([name,bytes])=>({name,size:bytes.length,arrayBuffer:async()=>w.Uint8Array.from(bytes).buffer}))});event($('pdf-files'),'change');};
const check=async(name,fn)=>{await fn();console.log('PASS',name);};
try{
  await until(()=>d.getElementById('tool-search'));
  assert.equal(d.querySelectorAll('[data-tool-id]').length,16);
  await check('首页收藏、分类、最近使用、键盘搜索',async()=>{d.querySelector('[data-favorite="word-counter"]').click();d.querySelector('[data-shelf="收藏"]').click();assert.equal(d.querySelectorAll('[data-tool-id]').length,1);d.querySelector('[data-shelf="PDF"]').click();assert.equal(d.querySelectorAll('[data-tool-id]').length,2);await open('字数','word-counter');await home();d.querySelector('[data-shelf="最近使用"]').click();assert.ok(d.querySelector('[data-tool-id="word-counter"]'));w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'k',ctrlKey:true}));assert.equal(d.activeElement.id,'tool-search');});
  await check('字数统计',async()=>{await open('字数','word-counter');fill('wc-input','你好 world');assert.match($('wc-stats').textContent,/3中英词数/);fill('wc-input','');assert.match($('wc-stats').textContent,/0中英词数/);});
  await check('大小写',async()=>{await open('驼峰','case-converter');fill('case-input','hello world');d.querySelector('[data-mode="camelCase"]').click();assert.equal(out('case-output'),'helloWorld');fill('case-input','');d.querySelector('[data-mode="camelCase"]').click();assert.equal(out('case-output'),'');});
  await check('JSON 格式化/非法 JSON',async()=>{await open('json','json-formatter');fill('json-input','{"z":1,"a":2,"__proto__":3}');$('json-sort').checked=true;d.querySelector('[data-json-action="minify"]').click();assert.equal(out('json-output'),'{"__proto__":3,"a":2,"z":1}');fill('json-input','{');d.querySelector('[data-json-action="format"]').click();status('json-status','bad');});
  await check('Base64 中文/无效编码',async()=>{await open('base64','base64');fill('b64-input','你好');click('b64-encode');assert.equal(out('b64-output'),'5L2g5aW9');fill('b64-input','!');click('b64-decode');status('b64-status','bad');});
  await check('URL 解析/无效网址',async()=>{await open('url','url-tools');fill('url-input','https://example.com/a?q=1');click('url-parse');assert.match(out('url-output'),/example.com/);assert.match($('url-table').textContent,/q1/);fill('url-input','not a url');click('url-parse');status('url-status','bad');});
  await check('时间戳/空输入',async()=>{await open('时间戳','timestamp');fill('ts-input','0');click('ts-convert');assert.match(out('ts-output'),/1970/);fill('ts-input','');click('ts-convert');status('ts-status','bad');assert.equal(out('ts-output'),'');});
  await check('UUID 生成/校验',async()=>{await open('uuid','uuid');fill('uuid-count','2');$('uuid-version').value='7';click('uuid-generate');const ids=out('uuid-output').split('\n');assert.equal(ids.length,2);assert.match(ids[0],/^[0-9a-f-]{14}7/);fill('uuid-check',ids[0]);status('uuid-status','ok');fill('uuid-check','invalid');status('uuid-status','bad');});
  await check('行去重',async()=>{await open('行排序','line-tools');fill('line-input','甲\n乙\n甲');$('line-mode').value='unique';await run();assert.equal(out('extra-output'),'甲\n乙');fill('line-input','');await run();assert.equal(out('extra-output'),'');});
  await check('查找替换/空关键词',async()=>{await open('查找','find-replace');fill('replace-input','a.a.');fill('replace-find','.');fill('replace-with','$&');await run();assert.equal(out('extra-output'),'a$&a$&');fill('replace-find','');await run();status('extra-status','bad');});
  await check('进制大整数/无效数字',async()=>{await open('进制','number-base');fill('base-input','9007199254740993');await run();assert.equal(out('extra-output'),'20000000000001');fill('base-from','2');fill('base-input','2');await run();status('extra-status','bad');});
  await check('SHA-256/校验值错误',async()=>{await open('哈希','hash');fill('hash-input','abc');await run();assert.equal(out('extra-output'),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');fill('hash-compare','x');await run();status('extra-status','bad');});
  await check('百分比/除零',async()=>{await open('百分比','percentage');fill('percent-a','20');fill('percent-b','150');await run();assert.equal(out('extra-output'),'30');$('percent-mode').value='ratio';fill('percent-b','0');await run();status('extra-status','bad');});
  await check('JSON 对比',async()=>{
    await open('JSON 对比','json-diff');
    fill('before','{"a":[1],"b":null}');fill('after','{"b":null,"a":[1]}');await run();
    assert.equal(out('extra-output'),'两份 JSON 一致');
    fill('after','{"a":[2],"__proto__":3}');await run();
    assert.equal(out('extra-output'),'修改 $["a"][0] 1 → 2\n删除 $["b"] = null\n新增 $["__proto__"] = 3');
    fill('after','{');await run();status('extra-status','bad');
  });
  await check('CSV 双向/转义/嵌套/错误',async()=>{
    await open('CSV','json-csv');
    fill('table',JSON.stringify([{a:{b:'x,y'},c:'"z"\n2',d:'=1'}]));await run();
    assert.equal(out('extra-output'),'a.b,c,d\n"x,y","""z""\n2",\'=1');
    fill('table',out('extra-output'));$('direction').value='json';await run();
    assert.deepEqual(JSON.parse(out('extra-output')),[{'a.b':'x,y',c:'"z"\n2',d:"'=1"}]);
    fill('table','a,a\n1,2');await run();status('extra-status','bad');
    fill('table','a\n"b');await run();status('extra-status','bad');
  });
  await check('图片与 PDF 混排',async()=>{
    await open('图片','pdf-merge');
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
    choose([['test.png',png],['test.pdf',await pdfBytes([300])]]);
    $('paper').value='letter';await pdfRun();status('pdf-status','ok');
    const doc=await PDFDocument.load(await downloads.at(-1));
    assert.deepEqual(doc.getPages().map(p=>p.getWidth()),[612,300]);
    assert.equal(doc.getTitle(),'Test fixture');
    $('paper').value='first';fill('margin','30');await pdfRun();status('pdf-status','bad');
  });
  await check('拆分计划/模板/体积限制',async()=>{
    await open('体积','pdf-split');
    choose([['样本.pdf',await pdfBytes([100,110,120])]]);
    $('pdf-mode').value='ranges';fill('pdf-range','3-2,1');fill('template','{name}_{n}_{from}-{to}');
    const before=downloads.length;
    click('preview');await until(()=>!$('pdf-run').disabled);
    assert.equal(downloads.length,before);assert.match($('plan').textContent,/样本_1_3-2.pdf/);
    await pdfRun();assert.deepEqual(Object.keys(unzipSync(await downloads.at(-1))),['样本_1_3-2.pdf','样本_2_1-1.pdf']);
    fill('template','same');await pdfRun();status('pdf-status','bad');
    $('pdf-mode').value='size';fill('template','');fill('pdf-range','0.0001');await pdfRun();status('pdf-status','bad');
    fill('pdf-range','0.00056');await pdfRun();status('pdf-status','ok');
    const widths=[];assert.ok(Object.keys(unzipSync(await downloads.at(-1))).length>1);
    for(const data of Object.values(unzipSync(await downloads.at(-1)))) {
      assert.ok(data.length<=587);
      widths.push(...(await PDFDocument.load(data)).getPages().map(p=>p.getWidth()));
    }
    assert.deepEqual(widths,[100,110,120]);
  });
  await check('PDF 合并/顺序/缺文件',async()=>{await open('pdf 合并','pdf-merge');await pdfRun();status('pdf-status','bad');choose([['a.pdf',await pdfBytes([100,110])],['b.pdf',await pdfBytes([200])]]);d.querySelector('[data-index="1"][data-move="-1"]').click();await pdfRun();status('pdf-status','ok');const doc=await PDFDocument.load(await downloads.at(-1));assert.deepEqual(doc.getPages().map(p=>p.getWidth()),[200,100,110]);assert.equal(doc.getTitle(),'Test fixture');$('pdf-blank').checked=true;await pdfRun();assert.equal((await PDFDocument.load(await downloads.at(-1))).getPageCount(),4);});
  await check('PDF 拆分/页码错误/ZIP 内容',async()=>{await open('pdf 拆分','pdf-split');choose([['fixture.pdf',await pdfBytes([100,110,120])]]);fill('pdf-range','4');await pdfRun();status('pdf-status','bad');fill('pdf-range','3,1');await pdfRun();status('pdf-status','ok');const doc=await PDFDocument.load(await downloads.at(-1));assert.deepEqual(doc.getPages().map(p=>p.getWidth()),[120,100]);$('pdf-mode').value='chunks';fill('pdf-range','2');await pdfRun();status('pdf-status','ok');const zip=unzipSync(await downloads.at(-1));assert.deepEqual(Object.keys(zip),['pages-1-2.pdf','pages-3-3.pdf']);assert.equal((await PDFDocument.load(zip['pages-1-2.pdf'])).getPageCount(),2);assert.equal((await PDFDocument.load(zip['pages-3-3.pdf'])).getPageCount(),1);$('pdf-mode').value='range';fill('pdf-range','last,1-2,odd');await pdfRun();assert.deepEqual((await PDFDocument.load(await downloads.at(-1))).getPages().map(p=>p.getWidth()),[120,100,110,100,120]);$('pdf-mode').value='ranges';fill('pdf-range','1,3-2');await pdfRun();const ranges=unzipSync(await downloads.at(-1));assert.deepEqual((await PDFDocument.load(ranges['part-2.pdf'])).getPages().map(p=>p.getWidth()),[120,110]);$('pdf-mode').value='equal';fill('pdf-range','2');await pdfRun();const equal=unzipSync(await downloads.at(-1));assert.equal(Object.keys(equal).length,2);});
  assert.deepEqual(errors,[]);
  console.log('PASS 16 tools + home, valid/invalid inputs and downloaded PDF/ZIP parsed from actual emitted bytes');
}finally{dom.window.close();server.close();}
