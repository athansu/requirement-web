/* Independent local utilities. No input leaves the browser. */
(function () {
  'use strict';
  const el = (id) => document.getElementById(id);
  const field = (id, label, kind = 'text', attrs = '') => `<div class="field"><label for="${id}">${label}</label>${kind === 'textarea' ? `<textarea id="${id}" ${attrs}></textarea>` : `<input id="${id}" type="${kind}" ${attrs}>`}</div>`;
  const select = (id, label, items) => `<div class="field"><label for="${id}">${label}</label><select id="${id}">${items.map(([value, name]) => `<option value="${value}">${name}</option>`).join('')}</select></div>`;
  const button = (id, name, primary = false) => `<button id="${id}" ${primary ? 'class="primary"' : ''}>${name}</button>`;
  const download = (data, name, type) => { const url = URL.createObjectURL(new Blob([data], {type})); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); };
  const script = (file, global) => {
    if (window[global]) return Promise.resolve(window[global]);
    return new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = './vendor/' + file; s.onload = () => window[global] ? resolve(window[global]) : reject(Error('组件加载失败')); s.onerror = () => { s.remove(); reject(Error('组件加载失败，请刷新后重试')); }; document.head.append(s); });
  };
  const lines = (value) => value.split(/\r\n|\n|\r/);
  const numeric = (v) => { if (!v.trim() || !Number.isFinite(Number(v))) throw Error('请输入有效数字'); return Number(v); };
  function convertBase(value, from, to) {
    if (![from, to].every((n) => Number.isInteger(n) && n >= 2 && n <= 36)) throw Error('进制必须为 2 到 36 的整数');
    const raw = value.trim().toLowerCase();
    if (!/^[+-]?[0-9a-z]+$/.test(raw) || raw.length > 10000) throw Error('请输入有效整数（最多 10000 个字符）');
    let total = 0n;
    for (const c of raw.replace(/^[+-]/, '')) { const d = parseInt(c, 36); if (d >= from) throw Error(`字符 ${c} 不属于 ${from} 进制`); total = total * BigInt(from) + BigInt(d); }
    return (raw[0] === '-' ? -total : total).toString(to);
  }
  function pagesFor(spec, count) {
    if (!spec.trim()) throw Error('请输入页码');
    const result = [];
    for (const part of spec.split(/[,，]/)) {
      const token=part.trim().toLowerCase();
      let indices;
      if(token==='odd'||token==='even'||token==='奇数'||token==='偶数') {
        const parity=token==='odd'||token==='奇数'?0:1;
        indices=Array.from({length:count},(_,i)=>i).filter(i=>i%2===parity);
      } else if(token==='last'||token==='末页') indices=[count-1];
      else {
        const m=token.match(/^(\d+)$/) || token.match(/^(\d*)\s*-\s*(\d*)$/);
        if(!m||(!m[1]&&!m[2])) throw Error('页码格式示例：1,3-5,8-,odd,last');
        const a=Number(m[1]||1),b=Number(m.length===2?m[1]:(m[2]||count));
        if(a<1||b<1||a>count||b>count)throw Error(`页码须在 1–${count} 内`);
        if(Math.abs(b-a)+1>5000)throw Error('最多选择 5000 页');
        indices=Array.from({length:Math.abs(b-a)+1},(_,i)=>a-1+i*(a<=b?1:-1));
      }
      result.push(...indices);
      if(result.length>5000)throw Error('最多选择 5000 页');
    }
    if(!result.length)throw Error('没有符合条件的页面');
    return result;
  }
  window.WorkshopExtra = { convertBase, pagesFor, createRenderers({shell, setStatus, copyText, escapeHtml}) {
    function standard(tool, controls, compute) {
      shell(tool, controls + `<div class="actions">${button('extra-run', '执行', true)}${button('extra-copy', '复制结果')}${button('extra-download', '下载文本')}${button('extra-clear', '清空')}</div><div id="extra-status" class="status" role="status"></div><div class="field"><label for="extra-output">结果</label><textarea id="extra-output" readonly></textarea></div>`);
      const status = el('extra-status'), output = el('extra-output'), run = el('extra-run');
      run.onclick = async () => { run.disabled = true; output.value = ''; try { output.value = await compute(); setStatus(status, '处理完成', 'ok'); } catch (e) { setStatus(status, e.message || String(e), 'bad'); } finally {run.disabled = false;} };
      el('extra-copy').onclick = () => copyText(output.value, status);
      el('extra-download').onclick = () => download(output.value, tool.id + '.txt', 'text/plain;charset=utf-8');
      el('extra-clear').onclick = () => { for (const item of document.querySelectorAll('.workbench textarea, .workbench input')) { if (item.type === 'checkbox') item.checked = item.defaultChecked; else item.value = ''; } setStatus(status, ''); };
    }
    function lineTool(tool) {
      standard(tool, field('line-input', '输入多行文本', 'textarea') + select('line-mode', '处理方式', [['sort','升序'],['desc','降序'],['reverse','倒序'],['unique','去重（保留首次）'],['trim','去除每行首尾空白'],['empty','删除空行'],['number','行编号']]), () => {
        const list = lines(el('line-input').value);
        switch(el('line-mode').value) {
          case 'sort': return list.sort((a,b) => a.localeCompare(b, 'zh-CN')).join('\n');
          case 'desc': return list.sort((a,b) => b.localeCompare(a, 'zh-CN')).join('\n');
          case 'reverse': return list.reverse().join('\n');
          case 'unique': return [...new Set(list)].join('\n');
          case 'trim': return list.map((s) => s.trim()).join('\n');
          case 'empty': return list.filter((s) => s.trim()).join('\n');
          default: return list.map((s,i) => `${i+1}. ${s}`).join('\n');
        }
      });
    }
    function replaceTool(tool) {
      standard(tool, field('replace-input', '原文本','textarea') + field('replace-find','查找内容') + field('replace-with','替换为') + '<div class="switches"><label><input type="checkbox" id="replace-case" checked>区分大小写</label><label><input type="checkbox" id="replace-first">只替换第一个</label></div>', () => {
        const find = el('replace-find').value;
        if (!find) throw Error('查找内容不能为空');
        const pattern = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return el('replace-input').value.replace(new RegExp(pattern, (el('replace-case').checked ? '' : 'i') + (el('replace-first').checked ? '' : 'g')), () => el('replace-with').value);
      });
    }
    function baseTool(tool) {
      standard(tool, field('base-input','整数') + '<div class="row">' + field('base-from','原进制','number','min="2" max="36" value="10"') + field('base-to','目标进制','number','min="2" max="36" value="16"') + '</div>', () => convertBase(el('base-input').value, Number(el('base-from').value), Number(el('base-to').value)));
    }
    function hashTool(tool) {
      standard(tool, field('hash-input','文本','textarea') + field('hash-file','或选择文件（优先使用文件，最大 100 MB）','file') + select('hash-algorithm','算法',['SHA-256','SHA-384','SHA-512','SHA-1'].map(s=>[s,s])) + field('hash-compare','对比校验值（可选）'), async () => {
        const file = el('hash-file').files[0];
        if (file && file.size > 100 * 1024 * 1024) throw Error('文件超过 100 MB');
        if (!crypto.subtle) throw Error('请在 HTTPS 或 localhost 下使用');
        const expected = el('hash-compare').value.trim().toLowerCase();
        const data = file ? await file.arrayBuffer() : new TextEncoder().encode(el('hash-input').value);
        const hash = [...new Uint8Array(await crypto.subtle.digest(el('hash-algorithm').value, data))].map(x=>x.toString(16).padStart(2,'0')).join('');
        if (expected && (!/^[0-9a-f]+$/.test(expected) || expected.length !== hash.length)) throw Error('校验值格式或长度不正确');
        return hash + (expected ? '\n' + (hash === expected ? '校验一致' : '校验不一致') : '');
      });
    }
    function percentTool(tool) {
      standard(tool, select('percent-mode','计算方式',[['of','A% 的 B'],['ratio','A 是 B 的百分之几'],['change','从 A 变化到 B'],['increase','A 增加 B%'],['decrease','A 减少 B%']]) + '<div class="row">' + field('percent-a','A','number','step="any"') + field('percent-b','B','number','step="any"') + '</div>', () => {
        const a=numeric(el('percent-a').value), b=numeric(el('percent-b').value), mode=el('percent-mode').value;
        if ((mode==='ratio' && b===0)||(mode==='change' && a===0)) throw Error('分母不能为零');
        const result = ({of:()=>a/100*b,ratio:()=>a/b*100,change:()=>(b-a)/a*100,increase:()=>a*(1+b/100),decrease:()=>a*(1-b/100)})[mode]();
        if (!Number.isFinite(result)) throw Error('结果超出数值范围');
        return String(Number(result.toPrecision(12))) + (['ratio','change'].includes(mode)?'%':'');
      });
    }
    function diffTool(tool) {
      standard(tool, field('before','原 JSON','textarea') + field('after','新 JSON','textarea'), () => {
        const parse = (id,label) => {
          try { return JSON.parse(el(id).value); }
          catch (e) { throw Error(label + ' 格式有误：' + e.message); }
        };
        const changes = [];
        function visit(a,b,path) {
          if (a === b) return;
          if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
            for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
              const next = path + '[' + JSON.stringify(Array.isArray(a) ? Number(key) : key) + ']';
              visit(Object.hasOwn(a,key) ? a[key] : undefined, Object.hasOwn(b,key) ? b[key] : undefined, next);
            }
          } else if (a === undefined) changes.push('新增 ' + path + ' = ' + JSON.stringify(b));
          else if (b === undefined) changes.push('删除 ' + path + ' = ' + JSON.stringify(a));
          else changes.push('修改 ' + path + ' ' + JSON.stringify(a) + ' → ' + JSON.stringify(b));
        }
        visit(parse('before','原 JSON'),parse('after','新 JSON'),'$');
        return changes.join('\n') || '两份 JSON 一致';
      });
    }
    function csvTool(tool) {
      standard(tool,select('direction','转换方向',[['csv','JSON → CSV'],['json','CSV → JSON（保留文本）']]) +
        field('table','输入数据','textarea') + select('sep','分隔符',[[',','逗号'],[';','分号'],['tab','制表符'],['|','竖线']]) +
        '<div class="switches"><label><input id="header" type="checkbox" checked>首行为表头</label><label><input id="flatten" type="checkbox" checked>导出时展开嵌套对象（点分列名）</label><label><input id="guard" type="checkbox" checked>导出时防止字符串被识别为公式</label></div>', () => {
        const input = el('table').value.replace(/^\uFEFF/,'');
        const sep = el('sep').value === 'tab' ? '\t' : el('sep').value;
        const header = el('header').checked;
        if (!input.trim()) throw Error('请输入数据');
        if (el('direction').value === 'json') {
          const rows = [];
          let row = [], value = '', quoted = false, closed = false;
          for (let i=0; i<input.length; i++) {
            const c=input[i];
            if (quoted) {
              if (c !== '"') value+=c;
              else if (input[i+1] === '"') { value+='"'; i++; }
              else { quoted=false; closed=true; }
            } else if (c === sep || c === '\n' || c === '\r') {
              row.push(value); value=''; closed=false;
              if (c !== sep) {
                rows.push(row); row=[];
                if (c === '\r' && input[i+1] === '\n') i++;
              }
            } else if (closed || (c === '"' && value)) throw Error('CSV 引号位置有误');
            else if (c === '"') quoted=true;
            else value+=c;
          }
          if (quoted) throw Error('CSV 引号未闭合');
          if (row.length || value || closed) rows.push([...row,value]);
          const keys = header ? rows.shift() : rows[0].map((_,i)=>'column'+(i+1));
          if (keys.some(k=>!k.trim()) || new Set(keys).size!==keys.length) throw Error('表头不能为空或重复');
          return JSON.stringify(rows.map((r,i)=>{
            if (r.length !== keys.length) throw Error('第 '+(i+1)+' 条数据列数不一致');
            return Object.fromEntries(keys.map((k,j)=>[k,r[j]]));
          }),null,2);
        }
        const records=JSON.parse(input);
        if (!Array.isArray(records) || !records.length) throw Error('请输入非空 JSON 对象数组');
        const keys=new Set();
        const rows=records.map(record=>{
          if (!record || typeof record !== 'object' || Array.isArray(record)) throw Error('每条数据必须是对象');
          const row=new Map();
          function add(key,v) {
            if (el('flatten').checked && v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).length) {
              for (const [k,item] of Object.entries(v)) add(key+'.'+k,item);
              return;
            }
            if (!key.trim() || row.has(key)) throw Error('列名为空或冲突，请检查数据或关闭展开');
            keys.add(key); row.set(key,v);
          }
          for (const [k,v] of Object.entries(record)) add(k,v);
          return row;
        });
        if (!keys.size || rows.length*keys.size>1000000) throw Error('需要 1 至 100 万个单元格');
        const quote=v=>{
          let s=v==null?'':typeof v==='object'?JSON.stringify(v):String(v);
          if (typeof v==='string' && el('guard').checked && /^\s*[=+@-]/.test(s)) s="'"+s;
          return s.includes(sep)||/["\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
        };
        const output=rows.map(row=>[...keys].map(k=>quote(row.get(k))).join(sep));
        if (header) output.unshift([...keys].map(quote).join(sep));
        return output.join('\r\n');
      });
      el('extra-download').onclick=()=>{
        const data=el('extra-output').value;
        if (!data) return;
        const csv=el('direction').value==='csv';
        download(csv?'\uFEFF'+data:data,csv?'table.csv':'table.json',csv?'text/csv;charset=utf-8':'application/json');
      };
      el('extra-download').textContent='下载结果'; el('direction').onchange=()=>{ el('extra-output').value=''; setStatus(el('extra-status'),''); };
    }
    function pdfTool(tool) {
      const merge = tool.id === 'pdf-merge';
      const options = merge ?
        field('pdf-name','输出文件名（不含 .pdf）','text','value="merged"') +
        select('paper','图片纸张',[['a4','A4'],['letter','US Letter'],['native','图片原尺寸（1 像素 = 1 点，另加边距）'],['first','首份 PDF 首页']]) +
        field('margin','图片边距（毫米）','number','min="0" max="100" value="10"') +
        '<div class="switches"><label><input type="checkbox" id="pdf-blank">奇数页文件后补空白页（双面打印）</label><label><input type="checkbox" id="pdf-meta" checked>保留首个 PDF 标题和作者</label></div>' +
        '<div class="actions">'+button('pdf-sort','按文件名排序')+button('pdf-reverse','逆序')+'</div>' :
        select('pdf-mode','拆分方式',[['range','提取指定页'],['ranges','每个逗号分隔范围单独输出 ZIP'],['chunks','每 N 页拆分为 ZIP（1 即每页）'],['equal','拆为指定份数 ZIP'],['size','按每份体积上限拆分 ZIP（MB）']]) +
        field('pdf-range','页码（如 1,3-5,8-,odd,last）/ 每份页数 / 份数 / MB','text','value="1"') +
        field('template','文件名模板（可选，{name} 原名、{n} 序号、{from} 起页、{to} 末页）','text','placeholder="{name}-{n}-{from}-{to}" maxlength="120"') +
        button('preview','预览拆分计划')+'<ol id="plan" style="overflow-wrap:anywhere;max-height:18rem;overflow:auto"></ol>';
      shell(tool,field('pdf-files',merge?'添加 PDF、PNG 或 JPG（可多选，拖动列表排序）':'选择 PDF','file',merge?'multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"':'accept=".pdf,application/pdf"') +
        '<small>仅支持未加密 PDF，输入总量不超过 100 MB。最多 5000 页、200 份。</small><ul class="file-list" id="pdf-list"></ul>' +
        options + '<div class="actions">'+button('pdf-run',merge?'合并并下载':'拆分并下载',true)+button('pdf-clear','清空')+'</div><div id="pdf-status" class="status" role="status"></div>');
      let files=[], dragIndex=null;
      const list=el('pdf-list'), input=el('pdf-files'), status=el('pdf-status'), run=el('pdf-run'), plan=el('plan');
      const reset=()=>{ if(plan) plan.replaceChildren(); setStatus(status,''); };
      const paint=()=>{
        reset();
        list.innerHTML=files.map((f,i)=>`<li data-pos="${i}" draggable="${merge}"><span>${escapeHtml(f.name)}</span>${merge?`<button data-move="-1" data-index="${i}" aria-label="上移" ${i===0?'disabled':''}>↑</button><button data-move="1" data-index="${i}" aria-label="下移" ${i===files.length-1?'disabled':''}>↓</button>`:''}<button data-remove="${i}" aria-label="移除">移除</button></li>`).join('');
      };
      if (merge) {
        el('pdf-sort').onclick=()=>{files.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));paint();};
        el('pdf-reverse').onclick=()=>{files.reverse();paint();};
        list.ondragstart=e=>{dragIndex=Number(e.target.closest('li').dataset.pos);e.dataTransfer.setData('text/plain',String(dragIndex));};
        list.ondragover=e=>e.preventDefault();
        list.ondragend=()=>{dragIndex=null;};
        list.ondrop=e=>{
          e.preventDefault();
          const dest=e.target.closest('li');
          if (dest && dragIndex!==null && !run.disabled) {
            files.splice(Number(dest.dataset.pos),0,files.splice(dragIndex,1)[0]); paint();
          }
          dragIndex=null;
        };
      } else {
        for (const id of ['pdf-mode','pdf-range','template']) el(id).oninput=reset;
        el('preview').onclick=()=>process(true);
      }
      input.onchange=()=>{files=merge?[...files,...input.files]:[...input.files];input.value='';paint();};
      list.onclick=e=>{
        const d=e.target.dataset;
        if(d.remove!==undefined) files.splice(Number(d.remove),1);
        else if(d.move) {
          const i=Number(d.index), j=i+Number(d.move);
          if(j>=0&&j<files.length) [files[i],files[j]]=[files[j],files[i]];
        }
        paint();
      };
      el('pdf-clear').onclick=()=>{files=[];input.value='';paint();};
      const safe=s=>s.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').trim().replace(/\.pdf$/i,'');
      run.onclick=()=>process(false);
      async function process(preview) {
        const controls=[...run.closest('.workbench').querySelectorAll('input,select,button')].filter(x=>!x.disabled);
        controls.forEach(x=>x.disabled=true);
        reset(); setStatus(status,'处理中…');
        try {
          if(files.length<(merge?2:1)) throw Error(merge?'至少选择两个文件':'请选择 PDF');
          if(files.reduce((sum,f)=>sum+f.size,0)>100*1024*1024) throw Error('文件总量超过 100 MB');
          const {PDFDocument}=await script('pdf-lib.min.js','PDFLib');
          if (!run.isConnected) return;
          const load=async f=>PDFDocument.load(await f.arrayBuffer());
          if (merge) {
            const out=await PDFDocument.create(), paper=el('paper').value, blank=el('pdf-blank').checked;
            const image=f=>/\.(png|jpe?g)$/i.test(f.name)||/^image\/(png|jpeg)$/.test(f.type);
            const first=files.find(f=>!image(f));
            const name=safe(el('pdf-name').value)||'merged';
            const mm=files.some(image)?numeric(el('margin').value):0;
            if(mm<0 || mm>100) throw Error('边距应为 0–100 毫米');
            const margin=mm*72/25.4, meta=el('pdf-meta').checked;
            const source=first && await load(first);
            if(source && meta) {
              if(source.getTitle()) out.setTitle(source.getTitle());
              if(source.getAuthor()) out.setAuthor(source.getAuthor());
            }
            for(const f of files) {
              const start=out.getPageCount();
              if(image(f)) {
                const bytes=new Uint8Array(await f.arrayBuffer());
                const img=bytes[0]===137?await out.embedPng(bytes):await out.embedJpg(bytes);
                if(paper==='first' && !source) throw Error('请添加 PDF 或选择其他纸张');
                const size=paper==='first'?source.getPage(0).getSize():null;
                const [w,h]=size?[size.width,size.height]:paper==='native'?[img.width+2*margin,img.height+2*margin]:paper==='letter'?[612,792]:[595.28,841.89];
                if(Math.min(w,h)<=2*margin) throw Error('边距过大');
                const {width,height}=img.scaleToFit(w-2*margin,h-2*margin);
                out.addPage([w,h]).drawImage(img,{width,height,x:(w-width)/2,y:(h-height)/2});
              } else {
                const doc=f===first?source:await load(f);
                if(start+doc.getPageCount()>5000) throw Error('合并最多支持 5000 页');
                for(const page of await out.copyPages(doc,doc.getPageIndices())) out.addPage(page);
              }
              if(blank && (out.getPageCount()-start)%2) {
                const {width,height}=out.getPage(out.getPageCount()-1).getSize();
                out.addPage([width,height]);
              }
              if(out.getPageCount()>5000) throw Error('合并最多支持 5000 页');
            }
            if(run.isConnected) download(await out.save(),name+'.pdf','application/pdf');
            setStatus(status,'已生成合并 PDF：'+out.getPageCount()+' 页','ok');
            return;
          }
          const spec=el('pdf-range').value, mode=el('pdf-mode').value, template=el('template').value.trim();
          const doc=await load(files[0]), count=doc.getPageCount();
          if (!count || count>5000) throw Error('文档应为 1–5000 页');
          const make=async indices=>{
            const out=await PDFDocument.create();
            for(const page of await out.copyPages(doc,indices)) out.addPage(page);
            return out.save();
          };
          const groups=[];
          let total=0, bytes=0;
          async function add(indices,data) {
            total+=indices.length;
            if(groups.length>=200 || total>5000) throw Error('最多拆分 200 份、5000 页');
            const vars={name:safe(files[0].name),n:groups.length+1,from:indices[0]+1,to:indices.at(-1)+1};
            const fallback=mode==='range'?'extracted':mode==='ranges'?'part-{n}':'pages-{from}-{to}';
            const stem=safe((template||fallback).replace(/\{(name|n|from|to)\}/g,(_,k)=>vars[k]));
            if(!stem || /[{}]/.test(template.replace(/\{(name|n|from|to)\}/g,''))) throw Error('请检查文件名模板');
            const key=stem+'.pdf';
            if(groups.some(g=>g.key.toLowerCase()===key.toLowerCase())) throw Error('文件名重复，请在模板中加入 {n}');
            if(!preview) {
              data??=await make(indices);
              bytes+=data.length;
              if(bytes>200*1024*1024) throw Error('输出超过 200 MB，请减少页数');
            }
            groups.push({key,indices,data:preview?null:data});
          }
          if(mode==='range') await add(pagesFor(spec,count));
          else if(mode==='ranges') {
            for(const token of spec.split(/[,，]/)) await add(pagesFor(token,count));
          } else {
            const n=numeric(spec), pages=doc.getPageIndices();
            if(mode==='size') {
              const limit=Math.floor(n*1024*1024);
              if(limit<1 || n>100) throw Error('体积上限应大于 0 且不超过 100 MB');
              // Bisect oversized ranges, checking the actual serialized PDF bytes.
              async function fit(part) {
                const data=await make(part);
                if(data.length<=limit) return add(part,data);
                if(part.length===1) throw Error('第 '+(part[0]+1)+' 页单页已超过体积上限');
                const mid=Math.floor(part.length/2);
                await fit(part.slice(0,mid));
                await fit(part.slice(mid));
              }
              await fit(pages);
            } else {
              if(!Number.isInteger(n)||n<1||n>count) throw Error('页数或份数必须在 1–'+count+' 内');
              for(let i=0;i<count;) {
                const len=mode==='equal'?Math.floor(count/n)+Number(groups.length<count%n):n;
                await add(pages.slice(i,i+len));
                i+=len;
              }
            }
          }
          for(const {key,indices} of groups) {
            const li=document.createElement('li');
            li.textContent=key+' · '+indices.length+' 页 · '+indices.map(i=>i+1).join(', ');
            plan.append(li);
          }
          if(!run.isConnected) return;
          if(!preview) {
            if(mode==='range') download(groups[0].data,groups[0].key,'application/pdf');
            else {
              const {zipSync}=await script('fflate.js','fflate');
              download(zipSync(Object.fromEntries(groups.map(g=>[g.key,g.data])),{level:0}),'split-pdfs.zip','application/zip');
            }
          }
          setStatus(status,(preview?'计划生成 ':'已生成 ')+groups.length+' 份，共 '+total+' 页','ok');
        } catch(e) {setStatus(status,'处理失败：'+(e.message||String(e)),'bad');}
        finally {controls.forEach(x=>x.disabled=false);}
      }
    }
    return {'json-csv':csvTool,'json-diff':diffTool,'line-tools':lineTool,'find-replace':replaceTool,'number-base':baseTool,hash:hashTool,percentage:percentTool,'pdf-merge':pdfTool,'pdf-split':pdfTool};
  }};
})();
