(function () {
  'use strict';

  const tools = [
    { id: 'word-counter', name: '字数统计', icon: '字', category: '文本', desc: '统计中英文字数、词数、句子、段落、阅读时间与高频词。', keys: '字数 词数 字符 阅读时间 高频词 text word counter' },
    { id: 'case-converter', name: '英文大小写转换', icon: 'Aa', category: '文本', desc: '在大写、小写、标题、句首、驼峰、蛇形和短横线格式间转换。', keys: '大小写 驼峰 snake kebab title camel case' },
    { id: 'json-formatter', name: 'JSON 格式化', icon: '{}', category: '开发', desc: '格式化、压缩、校验 JSON，并可按键名排序。', keys: 'json 格式化 压缩 校验 sort minify formatter' },
    { id: 'json-diff', name: 'JSON 对比', icon: '≠', category: '开发', desc: '忽略对象键顺序，按路径列出新增、删除和修改的值。', keys: 'json diff compare 比较 差异' },
    { id: 'json-csv', name: 'JSON 与 CSV 互转', icon: 'CSV', category: '数据', desc: '转换表格与 JSON，支持自定义分隔符、表头和嵌套字段。', keys: 'json csv 表格 转换 tsv excel' },
    { id: 'base64', name: 'Base64 编解码', icon: '64', category: '开发', desc: '以 UTF-8 安全地编码或解码文本，支持 URL 安全格式。', keys: 'base64 编码 解码 utf8 url safe' },
    { id: 'url-tools', name: 'URL 编解码与解析', icon: '://', category: '开发', desc: '编码、解码文本，或拆解网址的协议、主机、路径与查询参数。', keys: 'url encode decode query parse 参数 网址' },
    { id: 'timestamp', name: '时间戳转换', icon: '时', category: '开发', desc: 'Unix 秒/毫秒时间戳与本地、UTC 时间互转。', keys: '时间戳 unix epoch date utc 毫秒 秒' },
    { id: 'uuid', name: 'UUID 生成与校验', icon: 'ID', category: '开发', desc: '批量生成 UUID v4 或 v7，并检查已有 UUID。', keys: 'uuid guid v4 v7 生成 校验 id' },
    { id: 'line-tools', name: '行排序与去重', icon: '行', category: '文本', desc: '按行排序、倒序、去重、去空行、修剪空格与编号。', keys: '行排序 去重 清理 文本 line sort dedupe' },
    { id: 'find-replace', name: '查找与替换', icon: '替', category: '文本', desc: '按普通文本查找并替换首个或全部匹配，支持区分大小写。', keys: '查找 替换 文本 find replace' },
    { id: 'number-base', name: '进制转换', icon: '2→16', category: '开发', desc: '支持 2–36 进制整数互转，不丢失大整数精度。', keys: '进制 二进制 十六进制 八进制 number base hex' },
    { id: 'hash', name: '哈希生成', icon: '#', category: '开发', desc: '计算文本或文件的 SHA-1、SHA-256、SHA-384、SHA-512，并比较校验值。', keys: '哈希 摘要 校验和 sha checksum hash' },
    { id: 'percentage', name: '百分比计算器', icon: '%', category: '计算', desc: '计算百分数、占比、变化率，以及按百分比增加或减少。', keys: '百分比 百分数 增长率 比例 percentage' },
    { id: 'pdf-merge', name: 'PDF 合并', icon: 'PDF', category: 'PDF', desc: '混合合并 PDF 和 JPG、PNG 图片，调整顺序、纸张与边距。', keys: 'pdf 合并 拼接 merge combine' },
    { id: 'pdf-split', name: 'PDF 拆分', icon: 'PDF', category: 'PDF', desc: '按页码、份数或体积拆分，预览计划并自定义文件名。', keys: 'pdf 拆分 提取 页码 split extract' },
  ];

  const app = document.getElementById('app');
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const copyText = async (text, status) => {
    try { await navigator.clipboard.writeText(text); setStatus(status, '已复制到剪贴板', 'ok'); }
    catch { setStatus(status, '复制失败，请手动选择内容', 'bad'); }
  };
  const setStatus = (node, text, kind = '') => { node.textContent = text; node.className = `status ${kind}`; };

  const readList = (key) => { try { const value = JSON.parse(localStorage.getItem('workshop:' + key) || '[]'); return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []; } catch { return []; } };
  const writeList = (key, list) => { try { localStorage.setItem('workshop:' + key, JSON.stringify(list)); } catch { /* private mode */ } };
  let favorites = readList('favorites'), recent = readList('recent');
  const toggleFavorite = (id) => { favorites = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id]; writeList('favorites', favorites); };
  let shelf = '全部';
  function renderHome() {
    document.title = '随手工坊 · 本地运行的中文工具箱';
    app.innerHTML = `
      <section class="hero">
        <div class="eyebrow">FREE · LOCAL · PRIVATE</div>
        <h1>顺手解决，<br>不必上传。</h1>
        <p>一组真正能用的中文小工具。输入和文件只在当前浏览器处理，不需要账号。</p>
        <div class="privacy-note">● 当前已上线 ${tools.length} 个本地工具</div>
      </section>
      <section class="search-wrap">
        <input id="tool-search" type="search" autocomplete="off" placeholder="搜索工具，例如 JSON、时间戳、字数…" aria-label="搜索工具">
        <div id="shelves" class="actions filters" aria-label="工具分类"></div>
        <div id="result-meta" class="result-meta">全部 ${tools.length} 个工具</div>
      </section>
      <section id="tool-grid" class="tool-grid" aria-live="polite"></section>`;
    const input = document.getElementById('tool-search');
    const grid = document.getElementById('tool-grid');
    const meta = document.getElementById('result-meta');
    const shelves = document.getElementById('shelves');
    const paint = () => {
      shelves.innerHTML = ['全部', '收藏', '最近使用', ...new Set(tools.map((tool) => tool.category))].map((name) => `<button data-shelf="${name}" aria-pressed="${shelf === name}">${name}</button>`).join('');
      const q = input.value.trim().toLowerCase();
      const pool = shelf === '最近使用' ? recent.map((id) => tools.find((tool) => tool.id === id)).filter(Boolean) : tools.filter((tool) => shelf === '全部' || (shelf === '收藏' ? favorites.includes(tool.id) : tool.category === shelf));
      const rows = pool.filter((tool) => q.split(/\s+/).every((word) => `${tool.name} ${tool.desc} ${tool.keys} ${tool.category}`.toLowerCase().includes(word)));
      meta.textContent = q ? `找到 ${rows.length} 个相关工具` : `全部 ${rows.length} 个工具`;
      grid.innerHTML = rows.length ? rows.map((tool) => `
        <div class="tool-card-wrap"><a class="tool-card" href="#/tool/${tool.id}" data-tool-id="${tool.id}">
          <span class="tool-icon">${escapeHtml(tool.icon)}</span>
          <h2>${escapeHtml(tool.name)}</h2>
          <p>${escapeHtml(tool.desc)}</p>
          <span class="tool-tag">${escapeHtml(tool.category)} · 打开工具 →</span>
        </a><button class="favorite" data-favorite="${tool.id}" aria-label="收藏 ${escapeHtml(tool.name)}" aria-pressed="${favorites.includes(tool.id)}">${favorites.includes(tool.id) ? '★' : '☆'}</button></div>`).join('') : '<div class="empty">没有匹配的工具。试试其他分类或关键词。</div>';
    };
    input.addEventListener('input', paint);
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') grid.querySelector('a')?.click(); });
    shelves.addEventListener('click', (event) => { if (event.target.dataset.shelf) { shelf = event.target.dataset.shelf; paint(); } });
    grid.addEventListener('click', (event) => { if (event.target.dataset.favorite) { toggleFavorite(event.target.dataset.favorite); paint(); } });
    paint();
  }

  function shell(tool, body) {
    document.title = `${tool.name} · 随手工坊`;
    app.innerHTML = `<section class="tool-head"><a href="#/">← 返回全部工具</a><h1>${escapeHtml(tool.name)}</h1><p>${escapeHtml(tool.desc)}</p></section><section class="workbench">${body}</section>`;
  }

  function wordCounter(tool) {
    shell(tool, `<div class="field"><label for="wc-input">输入文本</label><textarea id="wc-input" placeholder="粘贴或输入要统计的内容…"></textarea></div><div id="wc-stats" class="stats"></div><div><span class="field-title">高频词（最多 10 个）</span><div id="wc-freq" class="freq-list"></div></div>`);
    const input = document.getElementById('wc-input');
    const stats = document.getElementById('wc-stats');
    const freq = document.getElementById('wc-freq');
    const paint = () => {
      const text = input.value;
      const chinese = text.match(/[\u3400-\u9fff]/g) || [];
      const latin = text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || [];
      const words = chinese.length + latin.length;
      const sentences = text.trim() ? (text.match(/[^。！？.!?]+[。！？.!?]?/g) || []).filter((x) => x.trim()).length : 0;
      const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).filter(Boolean).length : 0;
      const minutes = words ? Math.max(1, Math.ceil(words / 300)) : 0;
      const items = [['字符', text.length], ['不含空格', text.replace(/\s/g, '').length], ['中英词数', words], ['句子', sentences], ['段落', paragraphs], ['阅读分钟', minutes]];
      stats.innerHTML = items.map(([label, value]) => `<div class="stat"><strong>${value}</strong><span>${label}</span></div>`).join('');
      const tokens = [...chinese, ...latin.map((x) => x.toLowerCase())].filter((x) => x.length > 1 || /[\u3400-\u9fff]/.test(x));
      const counts = tokens.reduce((map, token) => (map[token] = (map[token] || 0) + 1, map), Object.create(null));
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
      freq.innerHTML = top.length ? top.map(([word, count]) => `<span>${escapeHtml(word)} × ${count}</span>`).join('') : '<span>暂无</span>';
    };
    input.addEventListener('input', paint); paint();
  }

  function caseConverter(tool) {
    shell(tool, `<div class="field"><label for="case-input">英文文本</label><textarea id="case-input" placeholder="hello world example"></textarea></div><div class="actions" id="case-actions"></div><div class="field"><label for="case-output">转换结果</label><textarea id="case-output" readonly></textarea></div><div class="actions"><button id="case-copy">复制结果</button></div><div id="case-status" class="status"></div>`);
    const input = document.getElementById('case-input'); const output = document.getElementById('case-output'); const actions = document.getElementById('case-actions'); const status = document.getElementById('case-status');
    const words = (s) => s.trim().replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean);
    const title = (s) => words(s).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    const modes = {
      '大写': (s) => s.toUpperCase(), '小写': (s) => s.toLowerCase(), '标题格式': title,
      '句首大写': (s) => s.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase()),
      'camelCase': (s) => { const w = words(s).map((x) => x.toLowerCase()); return (w[0] || '') + w.slice(1).map((x) => x[0].toUpperCase() + x.slice(1)).join(''); },
      'PascalCase': (s) => words(s).map((x) => x[0].toUpperCase() + x.slice(1).toLowerCase()).join(''),
      'snake_case': (s) => words(s).map((x) => x.toLowerCase()).join('_'), 'kebab-case': (s) => words(s).map((x) => x.toLowerCase()).join('-'),
    };
    actions.innerHTML = Object.keys(modes).map((name) => `<button data-mode="${name}">${name}</button>`).join('');
    actions.addEventListener('click', (event) => { const mode = event.target.dataset.mode; if (mode) output.value = modes[mode](input.value); });
    document.getElementById('case-copy').addEventListener('click', () => copyText(output.value, status));
  }

  function jsonFormatter(tool) {
    shell(tool, `<div class="field"><label for="json-input">JSON 输入</label><textarea id="json-input" spellcheck="false" placeholder='{"name":"随手工坊","tools":7}'></textarea></div><div class="switches"><label><input id="json-sort" type="checkbox"> 按键名排序</label></div><div class="actions"><button class="primary" data-json-action="format">格式化</button><button data-json-action="minify">压缩</button><button data-json-action="validate">仅校验</button><button id="json-copy">复制输出</button></div><div id="json-status" class="status"></div><div id="json-output" class="output" aria-live="polite"></div>`);
    const input = document.getElementById('json-input'); const output = document.getElementById('json-output'); const status = document.getElementById('json-status');
    const sortDeep = (value) => Array.isArray(value) ? value.map(sortDeep) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortDeep(value[k])])) : value;
    const run = (action) => {
      try { let value = JSON.parse(input.value); if (document.getElementById('json-sort').checked) value = sortDeep(value); output.textContent = action === 'validate' ? 'JSON 有效' : JSON.stringify(value, null, action === 'format' ? 2 : 0); setStatus(status, `校验通过 · ${Array.isArray(value) ? '数组' : typeof value}`, 'ok'); }
      catch (error) { output.textContent = ''; setStatus(status, `无效 JSON：${error.message}`, 'bad'); }
    };
    document.querySelectorAll('[data-json-action]').forEach((button) => button.addEventListener('click', () => run(button.dataset.jsonAction)));
    document.getElementById('json-copy').addEventListener('click', () => copyText(output.textContent, status));
  }

  function base64Tool(tool) {
    shell(tool, `<div class="field"><label for="b64-input">输入文本</label><textarea id="b64-input" placeholder="支持中文与 Emoji"></textarea></div><div class="switches"><label><input id="b64-safe" type="checkbox"> URL 安全格式（- 和 _，去掉 =）</label></div><div class="actions"><button class="primary" id="b64-encode">编码</button><button id="b64-decode">解码</button><button id="b64-copy">复制输出</button></div><div id="b64-status" class="status"></div><div id="b64-output" class="output"></div>`);
    const input = document.getElementById('b64-input'); const output = document.getElementById('b64-output'); const status = document.getElementById('b64-status'); const safe = document.getElementById('b64-safe');
    const encode = (text) => { const bytes = new TextEncoder().encode(text); let binary = ''; bytes.forEach((b) => binary += String.fromCharCode(b)); let result = btoa(binary); return safe.checked ? result.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : result; };
    const decode = (text) => { let raw = text.trim().replace(/-/g, '+').replace(/_/g, '/'); raw += '='.repeat((4 - raw.length % 4) % 4); const binary = atob(raw); return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (ch) => ch.charCodeAt(0))); };
    const run = (fn, label) => { try { output.textContent = fn(input.value); setStatus(status, `${label}成功 · 输出 ${output.textContent.length} 个字符`, 'ok'); } catch (error) { output.textContent = ''; setStatus(status, `${label}失败：${error.message}`, 'bad'); } };
    document.getElementById('b64-encode').addEventListener('click', () => run(encode, '编码')); document.getElementById('b64-decode').addEventListener('click', () => run(decode, '解码')); document.getElementById('b64-copy').addEventListener('click', () => copyText(output.textContent, status));
  }

  function urlTools(tool) {
    shell(tool, `<div class="field"><label for="url-input">文本或完整网址</label><textarea id="url-input" placeholder="https://example.com/path?q=随手工坊"></textarea></div><div class="actions"><button id="url-encode">编码文本</button><button id="url-decode">解码文本</button><button class="primary" id="url-parse">解析网址</button></div><div id="url-status" class="status"></div><div id="url-output" class="output"></div><div id="url-table"></div>`);
    const input = document.getElementById('url-input'); const output = document.getElementById('url-output'); const table = document.getElementById('url-table'); const status = document.getElementById('url-status');
    const simple = (fn, label) => { try { output.textContent = fn(input.value); table.innerHTML = ''; setStatus(status, `${label}成功`, 'ok'); } catch (error) { output.textContent = ''; table.innerHTML = ''; setStatus(status, `${label}失败：${error.message}`, 'bad'); } };
    document.getElementById('url-encode').addEventListener('click', () => simple(encodeURIComponent, '编码')); document.getElementById('url-decode').addEventListener('click', () => simple(decodeURIComponent, '解码'));
    document.getElementById('url-parse').addEventListener('click', () => { try { const url = new URL(input.value.trim()); output.textContent = `协议：${url.protocol}\n主机：${url.host}\n路径：${url.pathname}\n锚点：${url.hash || '—'}`; const rows = [...url.searchParams.entries()]; table.innerHTML = rows.length ? `<table class="table"><thead><tr><th>查询参数</th><th>值</th></tr></thead><tbody>${rows.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('')}</tbody></table>` : ''; setStatus(status, `解析成功 · ${rows.length} 个查询参数`, 'ok'); } catch (error) { output.textContent = ''; table.innerHTML = ''; setStatus(status, `网址无效：${error.message}`, 'bad'); } });
  }

  function timestampTool(tool) {
    shell(tool, `<div class="row"><div class="field"><label for="ts-input">Unix 时间戳（秒或毫秒）</label><input id="ts-input" type="text" inputmode="numeric"></div><div class="field"><label for="date-input">本地日期时间</label><input id="date-input" type="text" placeholder="2026-12-07 20:00:00"></div></div><div class="actions"><button class="primary" id="ts-convert">时间戳 → 日期</button><button id="date-convert">日期 → 时间戳</button><button id="ts-now">填入当前时间</button></div><div id="ts-status" class="status"></div><div id="ts-output" class="output"></div>`);
    const ts = document.getElementById('ts-input'); const dateInput = document.getElementById('date-input'); const output = document.getElementById('ts-output'); const status = document.getElementById('ts-status');
    const format = (date) => `本地：${date.toLocaleString()}\nUTC：${date.toISOString()}\nUnix 秒：${Math.floor(date.getTime() / 1000)}\nUnix 毫秒：${date.getTime()}`;
    const show = (date) => { if (Number.isNaN(date.getTime())) { output.textContent = ''; return setStatus(status, '无法识别这个日期或时间戳', 'bad'); } output.textContent = format(date); setStatus(status, '转换成功', 'ok'); };
    document.getElementById('ts-convert').addEventListener('click', () => { const raw = ts.value.trim(); const n = /^-?\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : NaN; show(new Date(String(Math.trunc(Math.abs(n))).length <= 10 ? n * 1000 : n)); });
    document.getElementById('date-convert').addEventListener('click', () => show(new Date(dateInput.value.trim().replace(' ', 'T'))));
    document.getElementById('ts-now').addEventListener('click', () => { const now = new Date(); ts.value = Math.floor(now.getTime() / 1000); dateInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`; show(now); });
  }

  function uuidTool(tool) {
    shell(tool, `<div class="row"><div class="field"><label for="uuid-version">版本</label><select id="uuid-version"><option value="4">UUID v4（随机）</option><option value="7">UUID v7（按时间排序）</option></select></div><div class="field"><label for="uuid-count">数量（1-100）</label><input id="uuid-count" type="number" min="1" max="100" value="5"></div></div><div class="actions"><button class="primary" id="uuid-generate">生成</button><button id="uuid-copy">复制全部</button></div><div id="uuid-output" class="output"></div><hr style="border:0;border-top:1px solid var(--line);margin:26px 0"><div class="field"><label for="uuid-check">校验 UUID</label><input id="uuid-check" type="text" placeholder="粘贴一个 UUID"></div><div id="uuid-status" class="status"></div>`);
    const output = document.getElementById('uuid-output'); const status = document.getElementById('uuid-status'); const check = document.getElementById('uuid-check');
    const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    const uuid4 = () => crypto.randomUUID ? crypto.randomUUID() : (() => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = hex(b); return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`; })();
    const uuid7 = () => { const b = crypto.getRandomValues(new Uint8Array(16)); let ms = Date.now(); for (let i = 5; i >= 0; i--) { b[i] = ms & 255; ms = Math.floor(ms / 256); } b[6] = 0x70 | (b[6] & 0x0f); b[8] = 0x80 | (b[8] & 0x3f); const h = hex(b); return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`; };
    const generate = () => { const count = Math.min(100, Math.max(1, Number(document.getElementById('uuid-count').value) || 1)); const fn = document.getElementById('uuid-version').value === '7' ? uuid7 : uuid4; output.textContent = Array.from({ length: count }, fn).join('\n'); setStatus(status, `已生成 ${count} 个 UUID`, 'ok'); };
    document.getElementById('uuid-generate').addEventListener('click', generate); document.getElementById('uuid-copy').addEventListener('click', () => copyText(output.textContent, status));
    check.addEventListener('input', () => { const value = check.value.trim(); if (!value) return setStatus(status, ''); const match = value.match(/^[0-9a-f]{8}-[0-9a-f]{4}-([1-8])[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i); setStatus(status, match ? `有效的 UUID v${match[1]}` : '不是有效的标准 UUID', match ? 'ok' : 'bad'); }); generate();
  }

  const renderers = { ...window.WorkshopExtra.createRenderers({shell, setStatus, copyText, escapeHtml}), 'word-counter': wordCounter, 'case-converter': caseConverter, 'json-formatter': jsonFormatter, base64: base64Tool, 'url-tools': urlTools, timestamp: timestampTool, uuid: uuidTool };
  function route() { const match = location.hash.match(/^#\/tool\/([^/?]+)/); if (!match) return renderHome(); const tool = tools.find((item) => item.id === match[1]); if (!tool || !renderers[tool.id]) return renderHome(); recent = [tool.id, ...recent.filter((id) => id !== tool.id)].slice(0, 20); writeList('recent', recent); renderers[tool.id](tool); app.focus(); window.scrollTo(0, 0); }
  window.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); shelf = '全部'; if (location.hash && location.hash !== '#/') { location.hash = '#/'; window.addEventListener('hashchange', () => document.getElementById('tool-search')?.focus(), {once:true}); } else { renderHome(); document.getElementById('tool-search')?.focus(); } }
  });
  window.addEventListener('hashchange', route); route();
})();
