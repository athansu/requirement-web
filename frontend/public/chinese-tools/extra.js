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
      el('extra-clear').onclick = () => { for (const item of document.querySelectorAll('.workbench textarea, .workbench input')) { if (item.type === 'checkbox') item.checked = false; else item.value = ''; } setStatus(status, ''); };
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
    function pdfTool(tool) {
      const merge = tool.id === 'pdf-merge';
      shell(tool, field('pdf-files', merge?'选择 PDF（可多次添加）':'选择 PDF','file',`accept=".pdf,application/pdf" ${merge?'multiple':''}`) + '<small>仅处理未加密 PDF；文件总量不超过 100 MB。</small><ul class="file-list" id="pdf-list"></ul>' + (merge ? field('pdf-name','输出文件名（不含 .pdf）','text','value="merged"') + '<div class="switches"><label><input type="checkbox" id="pdf-blank">奇数页文件后补空白页（双面打印）</label><label><input type="checkbox" id="pdf-meta" checked>保留首个 PDF 标题和作者</label></div><div class="actions"><button id="pdf-sort">按文件名排序</button><button id="pdf-reverse">逆序</button></div>' : select('pdf-mode','拆分方式',[['range','提取指定页'],['ranges','每个逗号分隔范围单独输出 ZIP'],['chunks','每 N 页拆分为 ZIP'],['equal','拆为指定份数 ZIP']]) + field('pdf-range','页码（如 1,3-5,8-,odd,last）/每份页数/份数','text','value="1"')) + `<div class="actions">${button('pdf-run',merge?'合并并下载':'拆分并下载',true)}${button('pdf-clear','清空')}</div><div id="pdf-status" class="status" role="status"></div>`);
      let files = [];
      const list=el('pdf-list'), input=el('pdf-files'), status=el('pdf-status'), run=el('pdf-run');
      const paint = () => { list.innerHTML=files.map((f,i)=>`<li><span>${escapeHtml(f.name)}</span>${merge?`<button data-move="-1" data-index="${i}" aria-label="上移" ${i===0?'disabled':''}>↑</button><button data-move="1" data-index="${i}" aria-label="下移" ${i===files.length-1?'disabled':''}>↓</button>`:''}<button data-remove="${i}" aria-label="移除">移除</button></li>`).join(''); };
      if (merge) { el('pdf-sort').onclick=()=>{files.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));paint();}; el('pdf-reverse').onclick=()=>{files.reverse();paint();}; }
      input.onchange=()=>{files=merge?[...files,...input.files]:[...input.files];input.value='';paint();};
      list.onclick=(e)=>{const d=e.target.dataset;if(d.remove!==undefined)files.splice(Number(d.remove),1);else if(d.move){const i=Number(d.index),j=i+Number(d.move);if(j>=0&&j<files.length)[files[i],files[j]]=[files[j],files[i]];}paint();};
      el('pdf-clear').onclick=()=>{files=[];input.value='';paint();setStatus(status,'');};
      run.onclick=async()=>{
        const chosen=files.slice();
        const mode=merge?'merge':el('pdf-mode').value, spec=merge?'':el('pdf-range').value;
        const filename=merge?(el('pdf-name').value.trim().replace(/[\\/:*?"<>|]/g,'_')||'merged'):'', blank=merge&&el('pdf-blank').checked, meta=merge&&el('pdf-meta').checked;
        run.disabled=true;setStatus(status,'处理中…');
        try {
          if(chosen.length<(merge?2:1))throw Error(merge?'至少选择两个 PDF':'请选择 PDF');
          if(chosen.reduce((sum,f)=>sum+f.size,0)>100*1024*1024)throw Error('文件总量超过 100 MB');
          const {PDFDocument}=await script('pdf-lib.min.js','PDFLib');
          const load=async(f)=>PDFDocument.load(await f.arrayBuffer());
          const make=async(doc, indices)=>{const out=await PDFDocument.create();for(const page of await out.copyPages(doc,indices))out.addPage(page);return out.save();};
          if(merge){
            const out=await PDFDocument.create();
            for(const [i,f] of chosen.entries()){
              const doc=await load(f);
              if(i===0&&meta){if(doc.getTitle())out.setTitle(doc.getTitle());if(doc.getAuthor())out.setAuthor(doc.getAuthor());}
              for(const page of await out.copyPages(doc,doc.getPageIndices()))out.addPage(page);
              if(blank&&doc.getPageCount()%2){const {width,height}=doc.getPage(doc.getPageCount()-1).getSize();out.addPage([width,height]);}
              if(out.getPageCount()>5000)throw Error('合并最多支持 5000 页');
            }
            download(await out.save(),filename+'.pdf','application/pdf');setStatus(status,`已生成合并 PDF：${out.getPageCount()} 页`,'ok');
          } else {
            const doc=await load(chosen[0]),count=doc.getPageCount();
            if(mode==='range'){
              const indices=pagesFor(spec,count);download(await make(doc,indices),'extracted.pdf','application/pdf');setStatus(status,`已提取 ${indices.length} 页`,'ok');
            } else {
              let groups=[];
              if(mode==='ranges')groups=spec.split(/[,，]/).map(s=>pagesFor(s,count));
              else {
                const n=Number(spec);if(!Number.isInteger(n)||n<1||n>count)throw Error(`页数或份数必须在 1–${count} 内`);
                if(mode==='equal'){let start=0;for(let i=0;i<n;i++){const size=Math.floor(count/n)+(i<count%n?1:0);groups.push(Array.from({length:size},(_,j)=>start+j));start+=size;}}
                else for(let i=0;i<count;i+=n)groups.push(Array.from({length:Math.min(n,count-i)},(_,j)=>i+j));
              }
              if(groups.length>200||groups.reduce((sum,g)=>sum+g.length,0)>5000)throw Error('最多拆分 200 份、5000 页');
              const {zipSync}=await script('fflate.js','fflate');const parts={};
              for(const [i,indices] of groups.entries()){
                const key=mode==='ranges'?`part-${i+1}.pdf`:`pages-${indices[0]+1}-${indices.at(-1)+1}.pdf`;
                parts[key]=await make(doc,indices);
              }
              download(zipSync(parts),'split-pdfs.zip','application/zip');setStatus(status,`已拆分 ${groups.length} 份 PDF`,'ok');
            }
          }

        }catch(e){setStatus(status,'处理失败：'+(e.message||String(e)),'bad');}finally{run.disabled=false;}
      };
    }
    return {'line-tools':lineTool,'find-replace':replaceTool,'number-base':baseTool,hash:hashTool,percentage:percentTool,'pdf-merge':pdfTool,'pdf-split':pdfTool};
  }};
})();
