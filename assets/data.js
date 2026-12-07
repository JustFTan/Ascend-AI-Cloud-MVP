/* Enterprise AI Studio MVP: dataset parsing and validation, model catalog, sample datasets,
   and the lightweight in-browser models that stand in for real Ascend training.
   Nothing here leaves the browser. */
(function () {
  const A = window.AAC;

  /* ---------- seeded random ---------- */
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e9) / 1e9; }; }
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  /* ---------- model catalog (public facts only; availability on this service is simulated) ---------- */
  const MODELS = [
    { id: 'pangu-7b', name: 'openPangu Embedded 7B', org: 'Huawei', task: 'chat', params: '7B', pB: 7, arch: 'Dense', license: 'openPangu Model License', methods: ['LoRA', 'Full', 'DPO'], fw: 'MindSpore', tps: 2400, native: true,
      desc: 'Huawei\'s 7B language model trained on Ascend NPUs, with fast and slow thinking modes. A good default for Chinese and English enterprise assistants.' },
    { id: 'pangu-moe', name: 'Pangu Pro MoE 72B', org: 'Huawei', task: 'chat', params: '72B total · 16B active', pB: 72, arch: 'Mixture of experts', license: 'Pangu Model License Agreement', methods: ['LoRA', 'Full', 'DPO'], fw: 'MindSpore', tps: 900, native: true,
      desc: 'Mixture-of-grouped-experts model built for Ascend. Higher quality for complex reasoning, at a higher training cost.' },
    { id: 'qwen3-8b', name: 'Qwen3-8B', org: 'Alibaba Qwen', task: 'chat', params: '8B', pB: 8, arch: 'Dense', license: 'Apache 2.0', methods: ['LoRA', 'Full', 'DPO'], fw: 'PyTorch + torch_npu', tps: 2300,
      desc: 'Popular open model with strong multilingual support, including Indonesian. Easy to move from existing GPU pipelines.' },
    { id: 'qwen3-32b', name: 'Qwen3-32B', org: 'Alibaba Qwen', task: 'chat', params: '32B', pB: 32, arch: 'Dense', license: 'Apache 2.0', methods: ['LoRA', 'Full', 'DPO'], fw: 'PyTorch + torch_npu', tps: 650,
      desc: 'Larger dense model for tasks that need more reasoning depth than an 8B model can give.' },
    { id: 'ds-r1-7b', name: 'DeepSeek-R1-Distill-Qwen-7B', org: 'DeepSeek', task: 'chat', params: '7B', pB: 7, arch: 'Dense', license: 'MIT', methods: ['LoRA', 'Full'], fw: 'PyTorch + torch_npu', tps: 2400,
      desc: 'Reasoning model distilled from DeepSeek-R1. Useful for step-by-step answers such as calculations and policy checks.' },
    { id: 'llama31-8b', name: 'Llama 3.1 8B Instruct', org: 'Meta', task: 'chat', params: '8B', pB: 8, arch: 'Dense', license: 'Llama 3.1 Community License', methods: ['LoRA', 'Full', 'DPO'], fw: 'PyTorch + torch_npu', tps: 2300,
      desc: 'Widely used English-first instruction model with a large ecosystem of recipes.' },
    { id: 'glm4-9b', name: 'GLM-4-9B-Chat', org: 'Zhipu AI', task: 'chat', params: '9B', pB: 9, arch: 'Dense', license: 'GLM-4 License', methods: ['LoRA', 'Full'], fw: 'PyTorch + torch_npu', tps: 2100,
      desc: 'Bilingual Chinese and English chat model, common in Chinese enterprise deployments.' },
    { id: 'xlmr-base', name: 'XLM-RoBERTa base', org: 'Meta AI', task: 'textcls', params: '270M', pB: 0.27, arch: 'Encoder', license: 'MIT', methods: ['Full'], fw: 'PyTorch + torch_npu', tps: 40000,
      desc: 'Multilingual encoder (about 100 languages, including Indonesian) for intent, topic and sentiment classification.' },
    { id: 'bert-zh', name: 'BERT-base-Chinese', org: 'Google', task: 'textcls', params: '110M', pB: 0.11, arch: 'Encoder', license: 'Apache 2.0', methods: ['Full'], fw: 'MindSpore', tps: 60000,
      desc: 'Compact Chinese encoder for classification when most of your text is in Chinese.' },
    { id: 'gbdt', name: 'Gradient-boosted trees', org: 'LightGBM', task: 'tabular', params: '≈ 300 trees', pB: 0, arch: 'Tree ensemble', license: 'MIT', methods: ['Standard'], fw: 'LightGBM', tps: 0,
      desc: 'Strong default for tables of numbers and categories: credit risk, churn, fraud.' },
    { id: 'xgb', name: 'XGBoost', org: 'DMLC', task: 'tabular', params: '≈ 500 trees', pB: 0, arch: 'Tree ensemble', license: 'Apache 2.0', methods: ['Standard'], fw: 'XGBoost', tps: 0,
      desc: 'Widely used boosted trees with built-in handling of missing values. Popular for fraud and risk scoring.' },
    { id: 'logreg', name: 'Logistic regression', org: 'Baseline', task: 'tabular', params: '1 weight per feature', pB: 0, arch: 'Linear', license: 'BSD-3', methods: ['Standard'], fw: 'scikit-learn', tps: 0,
      desc: 'Simple and explainable. Regulators and risk teams can read every weight.' },
    { id: 'resnet50', name: 'ResNet-50', org: 'Microsoft Research', task: 'vision', params: '25M', pB: 0.025, arch: 'CNN', license: 'BSD-3 (torchvision)', methods: ['Full'], fw: 'MindSpore', tps: 0, soon: true,
      desc: 'Image classification for quality inspection and document sorting. Image datasets come in the pilot.' },
    { id: 'vit-b16', name: 'ViT-B/16', org: 'Google', task: 'vision', params: '86M', pB: 0.086, arch: 'Transformer', license: 'Apache 2.0', methods: ['Full'], fw: 'PyTorch + torch_npu', tps: 0, soon: true,
      desc: 'Vision transformer for image classification. Image datasets come in the pilot.' }
  ];
  const TASKS = { chat: 'Chat and writing answers', textcls: 'Sorting text into categories', tabular: 'Predicting from a table', vision: 'Recognizing pictures' };
  const FORMATS = { chat: 'Chat conversations', instruction: 'Questions and answers', preference: 'Good vs bad answers', textcls: 'Text with categories', tabular: 'Table of facts and results' };
  const SIZES = [
    { id: 0, name: '1 node', cards: 8, fit: 'Enough for most small and medium models' },
    { id: 1, name: 'Small', cards: 16, fit: 'Faster, or bigger models' },
    { id: 2, name: 'Medium', cards: 64, fit: 'Large models like Pangu Pro MoE' },
    { id: 3, name: 'Supernode', cards: 384, fit: 'The biggest models, full training' }
  ];
  function recSize(m, method) {
    if (!m || m.task !== 'chat') return 0;
    const full = method === 'Full';
    if (m.pB >= 60) return full ? 3 : 2;
    if (m.pB >= 20) return full ? 2 : 1;
    return full ? 1 : 0;
  }

  /* ---------- tokens ---------- */
  const CJK = /[぀-ヿ㐀-鿿가-힯]/;
  function ntok(s) { s = String(s || ''); let c = 0; for (const ch of s) if (CJK.test(ch)) c++; return Math.ceil(c + (s.length - c) / 4); }
  const STOP = new Set('a an the and or of to in on for is are was be it this that with my i you we our your me at by from as do does did not no can could would should please hi hello hey thanks thank what how when where why who which there here get got need want know tell about some any much many also just quick question team good morning sorry asap'.split(' '));
  function words(s) {
    const out = [];
    for (const w of String(s || '').toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      if (!w) continue;
      if (CJK.test(w)) { for (const ch of w) out.push(ch); continue; }
      if (!STOP.has(w)) out.push(w.length > 5 ? w.slice(0, w.length - (w.endsWith('ing') ? 3 : w.endsWith('es') || w.endsWith('ed') ? 2 : w.endsWith('s') ? 1 : 0)) : w);
    }
    return out;
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    const delim = (() => { const l = text.split(/\r?\n/, 1)[0] || ''; const c = [',', ';', '\t'].map(d => [d, l.split(d).length]); c.sort((a, b) => b[1] - a[1]); return c[0][0]; })();
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; continue; }
      if (ch === '"') q = true;
      else if (ch === delim) { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
      else f += ch;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    const head = (rows.shift() || []).map((h, i) => h.trim().replace(/^﻿/, '') || 'column_' + (i + 1));
    return { head, rows: rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()]))), bad: rows.filter(r => r.length !== head.length).length };
  }

  /* ---------- detection ---------- */
  const LABELISH = /^(label|labels|intent|class|category|target|y|outcome|default|defaulted|churn|churned|fraud|is_fraud|sentiment|topic|status)$/i;
  const TEXTISH = /^(text|message|query|question|utterance|content|sentence|review|comment|description|body)$/i;
  function numeric(v) { return v !== '' && v != null && !isNaN(Number(String(v).replace(/,/g, ''))); }
  function profileCols(head, rows) {
    return head.map(h => {
      const vals = rows.slice(0, 2000).map(r => r[h]);
      const filled = vals.filter(v => v !== '' && v != null);
      const num = filled.filter(numeric).length;
      const uniq = new Set(filled).size;
      const avgLen = filled.reduce((s, v) => s + String(v).length, 0) / (filled.length || 1);
      return { name: h, numeric: filled.length > 0 && num / filled.length > .95, uniq, avgLen, missing: vals.length - filled.length };
    });
  }
  function guessMap(head, rows) {
    const prof = profileCols(head, rows);
    const target = (prof.find(p => LABELISH.test(p.name)) || [...prof].reverse().find(p => p.uniq >= 2 && p.uniq <= 30) || prof.at(-1))?.name;
    const textCol = (prof.find(p => TEXTISH.test(p.name) && !p.numeric) || prof.filter(p => !p.numeric && p.name !== target).sort((a, b) => b.avgLen - a.avgLen)[0]);
    const prompt = head.find(h => /^(prompt|instruction|question|input|query)$/i.test(h));
    const resp = head.find(h => /^(completion|response|answer|output|reply)$/i.test(h));
    if (prompt && resp) return { task: 'instruction', input: prompt, target: resp, features: [] };
    if (textCol && textCol.avgLen >= 20 && head.length <= 4) return { task: 'textcls', input: textCol.name, target, features: [] };
    return { task: 'tabular', input: '', target, features: head.filter(h => h !== target && !/(^|_)(id|uuid|index|no)$/i.test(h)) };
  }

  /* ---------- build examples ---------- */
  function lastUser(msgs) { const u = msgs.filter(m => m && m.role === 'user'); return u.length ? String(u.at(-1).content ?? '') : ''; }
  function fromJson(objs, lineNo) {
    const ex = [], errs = [];
    let fmt = null;
    objs.forEach((o, i) => {
      const ln = lineNo ? lineNo[i] : i + 1;
      if (!o || typeof o !== 'object') { errs.push(`Line ${ln}: this line is not in the right format`); return; }
      let kind = null, e = null;
      if (Array.isArray(o.messages)) {
        kind = 'chat';
        const ms = o.messages;
        if (!ms.length || ms.some(m => !m || typeof m.content !== 'string' || !['system', 'user', 'assistant'].includes(m.role))) { errs.push(`Line ${ln}: a message is missing who said it (user or assistant) or the text`); return; }
        const lastA = [...ms].reverse().find(m => m.role === 'assistant');
        if (!lastA) { errs.push(`Line ${ln}: there is a question but no answer to learn from`); return; }
        const sys = ms.find(m => m.role === 'system');
        e = { in: lastUser(ms.slice(0, ms.lastIndexOf(lastA))), out: lastA.content, sys: sys ? sys.content : '', turns: ms.length };
      } else if ('chosen' in o && 'rejected' in o) {
        kind = 'preference';
        const p = o.prompt ?? (o.input && Array.isArray(o.input.messages) ? lastUser(o.input.messages) : o.input);
        const txt = v => typeof v === 'string' ? v : Array.isArray(v) ? String(v.filter(m => m.role === 'assistant').at(-1)?.content ?? '') : String(v?.content ?? '');
        e = { in: String(p ?? ''), out: txt(o.chosen), rej: txt(o.rejected) };
      } else if (('prompt' in o && 'completion' in o) || ('instruction' in o && ('output' in o || 'response' in o))) {
        kind = 'instruction';
        const p = o.prompt ?? [o.instruction, o.input].filter(Boolean).join('\n');
        e = { in: String(p ?? ''), out: String(o.completion ?? o.output ?? o.response ?? '') };
      } else if ('text' in o && 'label' in o) {
        kind = 'textcls'; e = { in: String(o.text ?? ''), out: String(o.label ?? '') };
      } else { errs.push(`Line ${ln}: we don't recognize this layout. See "What should my file look like?" below`); return; }
      if (!fmt) fmt = kind;
      if (kind !== fmt) { errs.push(`Line ${ln}: a different kind of example (${FORMATS[kind].toLowerCase()}) is mixed into this file`); return; }
      ex.push(e);
    });
    return { ex, errs, fmt };
  }
  function fromTable(rows, map) {
    if (map.task === 'textcls' || map.task === 'instruction') return rows.map(r => ({ in: String(r[map.input] ?? ''), out: String(r[map.target] ?? '') }));
    return rows.map(r => ({ x: Object.fromEntries(map.features.map(f => [f, r[f]])), out: String(r[map.target] ?? '') }));
  }

  /* ---------- PII scan ---------- */
  const PII = [
    ['email', 'email addresses', /[\w.+-]+@[\w-]+\.[\w.-]+/g, '[EMAIL]'],
    ['id', 'national ID numbers', /\b\d{17}[\dXx]\b|\b\d{16}\b/g, '[ID]'],
    ['phone', 'phone numbers', /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b/g, '[PHONE]'],
    ['card', 'card numbers', /\b(?:\d{4}[\s-]){3}\d{4}\b/g, '[CARD]']
  ];
  function textOf(e) { return [e.in, e.out, e.rej, e.sys, e.x ? Object.values(e.x).filter(v => !numeric(v)).join(' ') : ''].filter(Boolean).join(' '); }
  function keyOf(e) { return e.x ? JSON.stringify(e.x) + '|' + e.out : textOf(e); }
  function scanPII(ex) {
    const c = { email: 0, id: 0, phone: 0, card: 0 };
    ex.forEach(e => { let t = textOf(e); for (const [k, , re, tag] of [PII[3], PII[0], PII[1], PII[2]]) { const m = t.match(re); if (m) { c[k] += m.length; t = t.replace(re, tag); } } });
    return c;
  }
  function maskPII(ex) {
    const m = s => { if (typeof s !== 'string') return s; for (const [, , re, tag] of [PII[3], PII[0], PII[1], PII[2]]) s = s.replace(re, tag); return s; };
    return ex.map(e => { const o = { ...e }; ['in', 'out', 'rej', 'sys'].forEach(k => { if (k in o) o[k] = m(o[k]); }); if (o.x) o.x = Object.fromEntries(Object.entries(o.x).map(([k, v]) => [k, typeof v === 'string' && !numeric(v) ? m(v) : v])); return o; });
  }

  /* ---------- quality report ---------- */
  function analyze(ex, fmt, extra = {}) {
    const issues = [];
    const isCls = fmt === 'textcls' || fmt === 'tabular';
    const empty = ex.filter(e => (e.in !== undefined && !String(e.in).trim()) || !String(e.out ?? '').trim()).length;
    const seen = new Set(); let dup = 0;
    ex.forEach(e => { const k = keyOf(e); if (seen.has(k)) dup++; else seen.add(k); });
    const toks = ex.map(e => ntok(e.sys) + ntok(e.in) + ntok(e.out) + (e.x ? Object.keys(e.x).length * 2 : 0)).sort((a, b) => a - b);
    const avgTok = toks.reduce((a, b) => a + b, 0) / (toks.length || 1);
    const p95Tok = toks[Math.floor(toks.length * .95)] || 0, maxTok = toks.at(-1) || 0;
    const labels = {};
    if (isCls) ex.forEach(e => { const l = String(e.out).trim(); if (l) labels[l] = (labels[l] || 0) + 1; });
    const pii = scanPII(ex);
    (extra.errs || []).slice(0, 4).forEach(m => issues.push({ lvl: 'err', msg: m }));
    if ((extra.errs || []).length > 4) issues.push({ lvl: 'err', msg: `…and ${extra.errs.length - 4} more broken lines. They will be skipped.` });
    if (extra.bad) issues.push({ lvl: 'warn', msg: `${extra.bad} rows have more or fewer columns than the first row. Check for stray commas.` });
    if (ex.length < 10) issues.push({ lvl: 'err', msg: `Only ${ex.length} usable examples. You need at least 10, and 100 or more works much better.` });
    else if (ex.length < 100) issues.push({ lvl: 'warn', msg: `${ex.length} examples. Fine for a quick try, but 100 or more usually works much better.` });
    if (empty) issues.push({ lvl: 'warn', msg: `${empty} examples are half empty and will be skipped` });
    if (dup) issues.push({ lvl: 'warn', msg: `${dup} examples appear twice. The copies will be removed.` });
    if (isCls) {
      const ls = Object.entries(labels).sort((a, b) => b[1] - a[1]);
      if (ls.length < 2) issues.push({ lvl: 'err', msg: 'The result column has only one value, so there is nothing to learn. Pick another column.' });
      else if (ls.length > 50) issues.push({ lvl: 'warn', msg: `${ls.length} different categories. Check that you picked the right result column.` });
      const few = ls.filter(([, n]) => n < 5);
      if (few.length) issues.push({ lvl: 'warn', msg: `${few.length} categor${few.length > 1 ? 'ies have' : 'y has'} fewer than 5 examples, so the AI will learn ${few.length > 1 ? 'them' : 'it'} poorly: ${few.slice(0, 3).map(([l]) => l).join(', ')}` });
      if (ls.length >= 2 && ls.at(-1)[1] / ls[0][1] < .1) issues.push({ lvl: 'warn', msg: `Uneven categories: "${ls[0][0]}" has ${ls[0][1]} examples but "${ls.at(-1)[0]}" only ${ls.at(-1)[1]}. Add more of the small one if you can.` });
    }
    if (fmt === 'tabular' && extra.cols) {
      extra.cols.filter(c => c.missing > 0 && extra.features.includes(c.name)).slice(0, 3).forEach(c => issues.push({ lvl: 'info', msg: `Column "${c.name}" has ${c.missing} empty cells. We'll fill them with a typical value.` }));
      extra.cols.filter(c => c.uniq === 1 && extra.features.includes(c.name)).forEach(c => issues.push({ lvl: 'warn', msg: `Column "${c.name}" is the same in every row, so it doesn't help` }));
    }
    const piiN = Object.values(pii).reduce((a, b) => a + b, 0);
    if (piiN) issues.push({ lvl: 'warn', pii: true, msg: `Private information found: ${PII.filter(([k]) => pii[k]).map(([k, l]) => `${pii[k]} ${l}`).join(', ')}. Hide it before training.` });
    if (!issues.some(i => i.lvl !== 'info')) issues.unshift({ lvl: 'ok', msg: 'Looks good. This data is ready to use.' });
    return { rows: ex.length, empty, dup, avgTok, p95Tok, maxTok, labels, pii, issues, ready: ex.length >= 10 && !(isCls && Object.keys(labels).length < 2) };
  }
  function clean(ex) {
    const seen = new Set();
    return ex.filter(e => { if ((e.in !== undefined && !String(e.in).trim()) || !String(e.out ?? '').trim()) return false; const k = keyOf(e); if (seen.has(k)) return false; seen.add(k); return true; });
  }

  /* ---------- read a file ---------- */
  async function readFile(file) {
    const name = file.name, ext = (name.split('.').pop() || '').toLowerCase();
    if (['parquet', 'zip', 'xlsx', 'xls'].includes(ext)) return { error: `.${ext} files will work in the full service. In this demo, please save your file as CSV (from Excel: File → Save As → CSV), JSONL or JSON.` };
    if (file.size > 60 * 1024 * 1024) return { error: 'This demo reads files up to 60 MB. The full service has no practical size limit.' };
    const text = await file.text();
    return parseText(text, name, file.size);
  }
  function parseText(text, name, size) {
    const ext = (name.split('.').pop() || '').toLowerCase();
    const t = text.trim();
    if (!t) return { error: 'The file is empty.' };
    if (ext === 'jsonl' || ext === 'ndjson' || (ext !== 'csv' && t[0] === '{')) {
      const objs = [], lines = [], errs = [];
      text.split(/\r?\n/).forEach((l, i) => { if (!l.trim()) return; try { objs.push(JSON.parse(l)); lines.push(i + 1); } catch { errs.push(`Line ${i + 1}: not valid JSON`); } });
      if (!objs.length && t[0] === '[') return parseText(text, name.replace(/\.\w+$/, '.json'), size);
      const r = fromJson(objs, lines);
      return { name, size, kind: 'json', fmt: r.fmt || 'chat', ex: r.ex, errs: [...errs, ...r.errs].sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5))), total: objs.length + errs.length };
    }
    if (ext === 'json' || t[0] === '[') {
      let arr; try { arr = JSON.parse(t); } catch { return { error: 'We couldn\'t read this JSON file. It may be damaged. Try saving it as JSONL (one example per line) or CSV.' }; }
      if (!Array.isArray(arr)) arr = arr.data || arr.examples || [arr];
      const r = fromJson(arr);
      return { name, size, kind: 'json', fmt: r.fmt || 'chat', ex: r.ex, errs: r.errs, total: arr.length };
    }
    const c = parseCSV(text);
    if (c.head.length < 2) return { error: 'The table needs at least two columns: what the AI looks at, and the answer.' };
    const map = guessMap(c.head, c.rows);
    return { name, size, kind: 'table', head: c.head, raw: c.rows, bad: c.bad, cols: profileCols(c.head, c.rows), map, total: c.rows.length };
  }
  /* turn a parsed file + mapping into examples + report */
  function build(p, map) {
    if (p.kind === 'json') return { fmt: p.fmt, ex: p.ex, rep: analyze(p.ex, p.fmt, { errs: p.errs }) };
    const m = map || p.map;
    const fmt = m.task === 'instruction' ? 'instruction' : m.task;
    const ex = fromTable(p.raw, m);
    return { fmt, ex, rep: analyze(ex, fmt, { bad: p.bad, cols: p.cols, features: m.features }) };
  }
  const taskOf = fmt => fmt === 'textcls' ? 'textcls' : fmt === 'tabular' ? 'tabular' : 'chat';

  /* ---------- sample datasets ---------- */
  function sampleIntents() {
    const r = rng(7);
    const L = {
      'Billing': ['my bill went up this month even though I did not change plans', 'why was I charged twice for {m}', 'I want a refund for the extra charge on my {m} invoice', 'the invoice amount is higher than my contract price', 'can you explain the late fee on my bill', 'I paid but the app still shows an outstanding balance', 'how do I get a copy of my {m} invoice', 'the auto-debit took money from the wrong account'],
      'Technical issue': ['the internet keeps disconnecting every evening', 'my connection has been very slow since {m}', 'I cannot log in to the router admin page', 'the app shows an error when I open my account', 'no signal at the office since this morning', 'video calls freeze all the time', 'the modem light is blinking red', 'my fiber connection is down again'],
      'Plan change': ['I want to upgrade to a faster plan', 'can I switch to the family package', 'please downgrade my plan from next month', 'what plans do you have with more data', 'I want to add a second line to my plan', 'how much is the business plan with a static IP', 'move my account to the yearly plan', 'change my plan to unlimited data'],
      'Cancellation': ['I want to cancel my subscription', 'please close my account at the end of {m}', 'how do I terminate the contract early', 'I am moving abroad and need to stop the service', 'cancel the extra line I added last month', 'what is the penalty if I quit before the contract ends', 'stop my service, I found a cheaper provider', 'I would like to end my contract'],
      'Delivery': ['when will my new router arrive', 'the courier did not deliver the SIM card yet', 'track the device I ordered on {d}', 'my package was delivered to the wrong address', 'can I change the delivery address for my order', 'the installer did not come at the scheduled time', 'reschedule the technician visit to {d}', 'order status for the new modem'],
      'Account access': ['I forgot my password', 'my account is locked after too many attempts', 'I did not receive the verification code', 'change the email on my account', 'someone else logged in to my account', 'how do I enable two-factor login', 'reset my PIN please', 'I cannot access the customer portal']
    };
    const months = ['January', 'February', 'March', 'April', 'May', 'June'], days = ['Monday', 'Tuesday', 'Friday', 'the 14th', 'next week'];
    const pre = ['', '', '', 'hi, ', 'hello, ', 'urgent: ', 'good morning, ', 'hey ', 'sorry to bother, ', 'customer here, '], post = ['', '', '', ' please', ' asap', ', thanks', '. this is the second time I ask', ' for my office account', ' on my home line', '. account 4471', ' today', ' before the weekend'];
    const mixed = [['I want to cancel the upgrade I ordered', 'Plan change'], ['cancel the delivery of the new router', 'Delivery'], ['the bill shows a plan I never chose', 'Billing'], ['I cannot log in to pay my bill', 'Account access'], ['the technician did not fix the slow internet', 'Technical issue'], ['refund me or I will cancel', 'Cancellation'], ['upgrade did not activate, still slow', 'Technical issue'], ['where is my refund for the returned modem', 'Billing'], ['my password reset link expired', 'Account access'], ['the new plan price is wrong on my invoice', 'Billing'], ['I moved house, please move my service', 'Plan change'], ['router delivered but it does not turn on', 'Technical issue']];
    const rows = [];
    const per = { 'Billing': 104, 'Technical issue': 112, 'Plan change': 76, 'Cancellation': 58, 'Delivery': 60, 'Account access': 70 };
    Object.entries(per).forEach(([lab, n]) => { for (let i = 0; i < n; i++) { const t = pick(r, L[lab]).replace('{m}', pick(r, months)).replace('{d}', pick(r, days)); rows.push([pick(r, pre) + t + pick(r, post), lab]); } });
    for (let i = 0; i < 46; i++) { const [t, l] = pick(r, mixed); rows.push([pick(r, pre) + t + pick(r, post), l]); }
    const labs = Object.keys(L);
    rows.forEach(r2 => { if (r() < .05) r2[1] = pick(r, labs.filter(l => l !== r2[1])); });
    rows.push(['please call me back on 0812-3456-7890 about my bill', 'Billing'], ['send the invoice to budi.santoso@example.co.id', 'Billing'], ['my account is locked, my email is rina@example.com', 'Account access']);
    rows.sort(() => r() - .5);
    return 'text,label\n' + rows.map(([t, l]) => `"${t.replace(/"/g, '""')}",${l}`).join('\n') + '\n';
  }
  function sampleLoans() {
    const r = rng(11), rows = [];
    const homes = ['rent', 'mortgage', 'own'];
    for (let i = 0; i < 1200; i++) {
      const inc = Math.round((6000 + r() * r() * 52000) / 100) * 100;
      const amt = Math.round((20000 + r() * 280000) / 1000) * 1000;
      const term = pick(r, [12, 24, 36, 48, 60]);
      const dti = Math.round(5 + r() * 55);
      const late = r() < .7 ? 0 : r() < .7 ? 1 : Math.floor(2 + r() * 5);
      const emp = Math.round(r() * 20 * 10) / 10;
      const home = pick(r, homes);
      const z = -3.1 + (dti - 30) * .07 + late * .62 + (amt / (inc * 12)) * 1.3 - emp * .06 - Math.log(inc / 15000) * .7 + (home === 'rent' ? .35 : home === 'own' ? -.3 : 0) + (r() - .5) * 1.4;
      const y = r() < 1 / (1 + Math.exp(-z)) ? 1 : 0;
      rows.push([10001 + i, inc, amt, term, dti, late, r() < .03 ? '' : emp, home, y]);
    }
    return 'application_id,monthly_income,loan_amount,term_months,debt_to_income,late_payments_12m,employment_years,home_ownership,defaulted\n' + rows.map(x => x.join(',')).join('\n') + '\n';
  }
  function sampleChat() {
    const r = rng(23);
    const QA = [
      [['How do I reset my password?', 'I forgot my laptop password', 'password reset steps please'], 'Go to selfservice.corp.example, choose "Forgot password", and confirm with the code sent to your work phone. If your account is locked, it unlocks automatically after 15 minutes.'],
      [['How do I connect to the VPN from home?', 'VPN not connecting', 'what is the VPN setup'], 'Install the Corp VPN client from the Software Center, sign in with your work account, and pick the "Jakarta" gateway. If it fails, restart the client once and check that your laptop clock is correct.'],
      [['How many days of annual leave do I get?', 'what is the leave policy', 'how much paid leave do employees have'], 'Permanent employees get 14 working days of annual leave per year, plus 2 extra days after 5 years of service. Unused leave can be carried over for 3 months.'],
      [['How do I submit a reimbursement?', 'how to claim travel expenses', 'expense claim process'], 'Open the Finance app, choose "New claim", attach a photo of each receipt, and submit within 30 days of the expense. Claims are paid with the next payroll.'],
      [['The printer on floor 3 is not working', 'cannot print', 'printer shows offline'], 'Check that you are on the office Wi-Fi, then re-add the printer "FL3-PRINT" from the Software Center. If it still shows offline, raise a ticket with the asset number on the printer label.'],
      [['How do I book a meeting room?', 'reserve a room for tomorrow', 'meeting room booking'], 'Use the "Rooms" tab in the calendar app. Rooms can be booked up to 30 days ahead; bookings with no check-in after 10 minutes are released automatically.'],
      [['When is payday?', 'what date is salary paid', 'salary schedule'], 'Salaries are paid on the 25th of each month. If the 25th is a weekend or public holiday, payment is made on the working day before.'],
      [['How do I get a new laptop?', 'my laptop is very old', 'request replacement laptop'], 'Laptops are refreshed every 4 years. Submit a hardware request in the IT portal; your manager approves it and the device is ready for pickup within 5 working days.'],
      [['Can I work from home?', 'remote work policy', 'how many WFH days are allowed'], 'Most roles can work from home up to 2 days a week, agreed with your manager. Customer-facing teams follow their own rota.'],
      [['How do I install software?', 'need to install Python', 'software installation request'], 'Approved software is in the Software Center and installs without admin rights. For anything else, raise a software request and the security team reviews it within 2 working days.'],
      [['I received a suspicious email', 'is this phishing', 'report a phishing email'], 'Do not click any link. Use the "Report phishing" button in your mail client, then delete the message. If you already clicked, change your password and call the IT hotline right away.'],
      [['How do I access my payslip?', 'where can I download my salary slip', 'payslip location'], 'Payslips are in the HR app under "Pay". You can download the last 24 months as PDF.']
    ];
    const pre = ['', '', 'Hi, ', 'Hello. ', 'Quick question: ', 'Sorry, ', 'Good morning. ', 'Hi team, '], post = ['', '', '?', ' please', ' thanks', ' asap', ' for my new hire', ' from the Surabaya office'];
    const open = ['', '', 'Sure. ', 'Happy to help. ', 'Here is how. '], close = ['', '', '', ' Let me know if you need anything else.', ' You can also call the helpdesk on extension 1234.'];
    const lines = [];
    for (let i = 0; i < 300; i++) {
      const [qs, a] = pick(r, QA);
      lines.push(JSON.stringify({ messages: [{ role: 'system', content: 'You are the internal IT and HR helpdesk assistant of PT Sinar Data.' }, { role: 'user', content: pick(r, pre) + pick(r, qs) + pick(r, post) }, { role: 'assistant', content: pick(r, open) + a + pick(r, close) }] }));
    }
    lines.splice(40, 0, '{"messages": [{"role": "user", "content": "hello"}]}');
    lines.splice(91, 0, '{"messages": [{"role": "user", "content": "broken line"');
    return lines.join('\n') + '\n';
  }
  const SAMPLES = [
    { id: 'intents', file: 'support-intents.csv', title: 'Customer messages by topic', task: 'textcls', sub: 'CSV · 529 messages · 6 topics', make: sampleIntents },
    { id: 'loans', file: 'loan-applications.csv', title: 'Loan applications', task: 'tabular', sub: 'CSV · 1,200 loans · paid back or not', make: sampleLoans },
    { id: 'helpdesk', file: 'it-helpdesk-chat.jsonl', title: 'Office helpdesk chats', task: 'chat', sub: 'JSONL · 302 chats, 2 broken', make: sampleChat }
  ];

  /* ---------- split ---------- */
  function split(ex, frac, seed = 42) {
    const r = rng(seed), idx = ex.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    const nv = Math.max(1, Math.round(ex.length * frac));
    return { val: idx.slice(0, nv).map(i => ex[i]), train: idx.slice(nv).map(i => ex[i]) };
  }

  /* ---------- in-browser models ---------- */
  function trainNB(train) {
    const cls = {}, vocab = new Set();
    train.forEach(e => { const c = cls[e.out] || (cls[e.out] = { n: 0, w: {}, tot: 0 }); c.n++; words(e.in).forEach(w => { c.w[w] = (c.w[w] || 0) + 1; c.tot++; vocab.add(w); }); });
    const V = vocab.size + 1, N = train.length;
    return { kind: 'nb', predict(text) {
      const ws = words(text), sc = Object.entries(cls).map(([l, c]) => [l, Math.log(c.n / N) + ws.reduce((s, w) => s + Math.log(((c.w[w] || 0) + 1) / (c.tot + V)), 0)]);
      const mx = Math.max(...sc.map(s => s[1])), ex = sc.map(([l, s]) => [l, Math.exp(s - mx)]), Z = ex.reduce((a, b) => a + b[1], 0);
      return ex.map(([l, v]) => [l, v / Z]).sort((a, b) => b[1] - a[1]);
    }, labels: Object.keys(cls) };
  }
  function trainLR(train, features, iters = 260) {
    const labels = [...new Set(train.map(e => e.out))].sort();
    const num = features.filter(f => train.filter(e => e.x[f] !== '' && e.x[f] != null).every(e => numeric(e.x[f])));
    const cat = features.filter(f => !num.includes(f));
    const med = {}, mu = {}, sd = {}, cats = {};
    num.forEach(f => { const v = train.map(e => e.x[f]).filter(numeric).map(Number).sort((a, b) => a - b); med[f] = v[v.length >> 1] || 0; const m = v.reduce((a, b) => a + b, 0) / (v.length || 1); mu[f] = m; sd[f] = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length || 1)) || 1; });
    cat.forEach(f => { const c = {}; train.forEach(e => { const k = String(e.x[f] ?? ''); c[k] = (c[k] || 0) + 1; }); cats[f] = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k); });
    const vec = x => [1, ...num.map(f => ((numeric(x[f]) ? Number(x[f]) : med[f]) - mu[f]) / sd[f]), ...cat.flatMap(f => cats[f].map(k => String(x[f] ?? '') === k ? 1 : 0))];
    const X = train.map(e => vec(e.x)), D = X[0]?.length || 1, K = labels.length;
    const W = labels.map(() => new Float64Array(D));
    const Y = train.map(e => labels.indexOf(e.out));
    const lr = 0.4, lam = 1e-3;
    for (let it = 0; it < iters; it++) {
      const G = labels.map(() => new Float64Array(D));
      for (let i = 0; i < X.length; i++) {
        const z = W.map(w => w.reduce((s, wj, j) => s + wj * X[i][j], 0)), m = Math.max(...z), e = z.map(v => Math.exp(v - m)), Z = e.reduce((a, b) => a + b, 0);
        for (let k = 0; k < K; k++) { const g = e[k] / Z - (Y[i] === k ? 1 : 0); for (let j = 0; j < D; j++) G[k][j] += g * X[i][j]; }
      }
      for (let k = 0; k < K; k++) for (let j = 0; j < D; j++) W[k][j] -= lr * (G[k][j] / X.length + lam * W[k][j]);
    }
    const names = ['(bias)', ...num, ...cat.flatMap(f => cats[f].map(k => `${f} = ${k}`))];
    return { kind: 'lr', labels, num, cat, cats, med, features, weights: K === 2 ? names.map((n, j) => [n, W[1][j] - W[0][j]]) : null,
      predict(x) { const v = vec(x), z = W.map(w => w.reduce((s, wj, j) => s + wj * v[j], 0)), m = Math.max(...z), e = z.map(q => Math.exp(q - m)), Z = e.reduce((a, b) => a + b, 0); return labels.map((l, k) => [l, e[k] / Z]).sort((a, b) => b[1] - a[1]); } };
  }
  function trainRet(train) {
    const df = {}, docs = train.map(e => { const tf = {}; words(e.in).forEach(w => tf[w] = (tf[w] || 0) + 1); Object.keys(tf).forEach(w => df[w] = (df[w] || 0) + 1); return tf; });
    const N = docs.length, idf = w => Math.log((N + 1) / ((df[w] || 0) + 1)) + 1;
    const vecs = docs.map(tf => { const v = {}; let n = 0; for (const w in tf) { v[w] = tf[w] * idf(w); n += v[w] ** 2; } return [v, Math.sqrt(n) || 1]; });
    return { kind: 'ret', predict(text) {
      const tf = {}; words(text).forEach(w => tf[w] = (tf[w] || 0) + 1);
      const q = {}; let qn = 0; for (const w in tf) { q[w] = tf[w] * idf(w); qn += q[w] ** 2; } qn = Math.sqrt(qn) || 1;
      let best = -1, bs = 0;
      vecs.forEach(([v, n], i) => { let s = 0; for (const w in q) if (v[w]) s += q[w] * v[w]; s /= n * qn; if (s > bs) { bs = s; best = i; } });
      return best < 0 ? { out: '', sim: 0, src: null } : { out: train[best].out, sim: bs, src: train[best] };
    } };
  }
  const GENERIC = 'Thanks for your question. I am a general assistant and do not know your organization\'s rules, so please check your internal documents or contact the right team.';
  function tokF1(a, b) {
    const x = words(a), y = words(b); if (!x.length || !y.length) return 0;
    const c = {}; y.forEach(w => c[w] = (c[w] || 0) + 1); let o = 0; x.forEach(w => { if (c[w]) { o++; c[w]--; } });
    if (!o) return 0; const p = o / x.length, r = o / y.length; return 2 * p * r / (p + r);
  }
  function clsMetrics(pairs, labels) {
    const idx = Object.fromEntries(labels.map((l, i) => [l, i])), M = labels.map(() => labels.map(() => 0));
    pairs.forEach(([y, p]) => { if (y in idx && p in idx) M[idx[y]][idx[p]]++; });
    const per = labels.map((l, i) => { const tp = M[i][i], fp = labels.reduce((s, _, k) => s + (k !== i ? M[k][i] : 0), 0), fn = M[i].reduce((a, b) => a + b, 0) - tp; const p = tp + fp ? tp / (tp + fp) : 0, r = tp + fn ? tp / (tp + fn) : 0; return { label: l, p, r, f1: p + r ? 2 * p * r / (p + r) : 0, n: tp + fn }; });
    const acc = pairs.filter(([y, p]) => y === p).length / (pairs.length || 1);
    const present = per.filter(x => x.n);
    return { acc, f1: present.reduce((a, b) => a + b.f1, 0) / (present.length || 1), per, M, labels };
  }
  function auc(scores) { const pos = scores.filter(s => s[1]), neg = scores.filter(s => !s[1]); if (!pos.length || !neg.length) return null; let c = 0; pos.forEach(([p]) => neg.forEach(([n]) => { c += p > n ? 1 : p === n ? .5 : 0; })); return c / (pos.length * neg.length); }

  /* train + evaluate; returns { model, metrics } */
  function fit(ds, ex, seed) {
    const { train, val } = split(ex, ds.split, seed);
    if (ds.fmt === 'textcls') {
      const m = trainNB(train), labels = [...new Set(ex.map(e => e.out))].sort();
      const preds = val.map(e => [e.out, m.predict(e.in)[0][0]]);
      const maj = Object.entries(train.reduce((c, e) => (c[e.out] = (c[e.out] || 0) + 1, c), {})).sort((a, b) => b[1] - a[1])[0][0];
      const mt = clsMetrics(preds, labels), base = clsMetrics(val.map(e => [e.out, maj]), labels);
      return { model: m, train, val, metrics: { kind: 'cls', acc: mt.acc, f1: mt.f1, baseAcc: base.acc, baseF1: base.f1, per: mt.per, M: mt.M, labels, nTrain: train.length, nVal: val.length, samples: val.slice(0, 14).map((e, i) => ({ in: e.in, y: e.out, p: preds[i][1] })) } };
    }
    if (ds.fmt === 'tabular') {
      const m = trainLR(train, ds.map.features), labels = m.labels;
      const pr = val.map(e => m.predict(e.x));
      const preds = val.map((e, i) => [e.out, pr[i][0][0]]);
      const maj = Object.entries(train.reduce((c, e) => (c[e.out] = (c[e.out] || 0) + 1, c), {})).sort((a, b) => b[1] - a[1])[0][0];
      const mt = clsMetrics(preds, labels), base = clsMetrics(val.map(e => [e.out, maj]), labels);
      const posL = labels.length === 2 ? (labels.includes('1') ? '1' : labels[1]) : null;
      const A = posL ? auc(val.map((e, i) => [pr[i].find(x => x[0] === posL)[1], e.out === posL])) : null;
      return { model: m, train, val, metrics: { kind: 'cls', acc: mt.acc, f1: mt.f1, auc: A, baseAcc: base.acc, baseF1: base.f1, baseAuc: posL ? .5 : null, per: mt.per, M: mt.M, labels, pos: posL, nTrain: train.length, nVal: val.length, weights: m.weights, samples: val.slice(0, 14).map((e, i) => ({ in: Object.entries(e.x).slice(0, 4).map(([k, v]) => `${k}: ${v}`).join(' · '), y: e.out, p: preds[i][1] })) } };
    }
    const m = trainRet(train);
    const res = val.map(e => { const p = m.predict(e.in); return { e, p, f1: tokF1(p.out, e.out), b: tokF1(GENERIC, e.out) }; });
    const avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    const pref = ds.fmt === 'preference' ? avg(res.map(r => tokF1(r.p.out, r.e.out) >= tokF1(r.p.out, r.e.rej || '') ? 1 : 0)) : null;
    return { model: m, train, val, metrics: { kind: 'gen', f1: avg(res.map(r => r.f1)), baseF1: avg(res.map(r => r.b)), exact: avg(res.map(r => r.f1 > .8 ? 1 : 0)), pref, nTrain: train.length, nVal: val.length, samples: res.slice(0, 8).map(r => ({ in: r.e.in, y: r.e.out, p: r.p.out, f1: r.f1 })) } };
  }

  Object.assign(A, { MODELS, TASKS, FORMATS, SIZES, recSize, ntok, words, readFile, parseText, build, clean, analyze, maskPII, taskOf, SAMPLES, split, fit, GENERIC, tokF1, rng, numeric, profileCols });
})();
