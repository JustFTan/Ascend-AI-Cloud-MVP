/* Ascend AI Cloud MVP: shared helpers, state store, and validation-session store.
   Everything runs in the browser; data is kept in localStorage on this device only. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = (n, d = 0) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = (p = '') => p + Math.random().toString(16).slice(2, 8);

  /* storage that survives private mode / blocked storage */
  const mem = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return k in mem ? mem[k] : d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { mem[k] = v; } },
    del(k) { try { localStorage.removeItem(k); } catch { delete mem[k]; } }
  };

  /* price list used for interviews (example values, not an official price list) */
  const PRICE = { cardHour: 8.3, storageRate: 0.04, per1kReq: 0.42 };
  const SIZES = [
    { id: 's', name: 'Kecil', cards: 16, fit: 'Eksperimen dan fine-tune model kecil' },
    { id: 'm', name: 'Sedang', cards: 64, fit: 'Fine-tune model menengah, training rutin' },
    { id: 'l', name: 'Besar', cards: 384, fit: 'Training model besar dalam satu supernode' }
  ];
  const TEMPLATES = [
    { id: 'kredit', name: 'Model risiko kredit', kind: 'Tabular, klasifikasi', cardHours: 730, fw: 'MindSpore', dataset: 'obs://data-anda/pengajuan-kredit' },
    { id: 'intent', name: 'Klasifikasi niat pelanggan', kind: 'Teks, fine-tune Pangu', cardHours: 1240, fw: 'Fine-tune Pangu', dataset: 'obs://data-anda/percakapan-cs' }
  ];

  const DEFAULT = {
    org: { name: '', industry: '', email: '', region: 'Tiongkok, Guiyang' },
    ver: { email: false, docs: false, enduse: false, pay: '' },
    cluster: { size: 1, fw: 'MindSpore', template: 'kredit', dataset: TEMPLATES[0].dataset, budget: 20000, created: false },
    job: null,
    endpoint: null,
    usage: { cardHours: 0, requests: 0, log: [] }
  };
  const S = {
    get() { return Object.assign(structuredClone(DEFAULT), store.get('aac.state', {})); },
    save(s) { store.set('aac.state', s); },
    reset() { store.del('aac.state'); }
  };

  /* validation sessions: one per interview participant */
  const V = {
    all() { return store.get('aac.sessions', []); },
    saveAll(a) { store.set('aac.sessions', a); },
    active() { const id = store.get('aac.active', null); return id ? V.all().find(s => s.id === id) || null : null; },
    start(p) {
      const s = { id: uid('ses-'), participant: p.participant, company: p.company, role: p.role, segment: p.segment, started: Date.now(), steps: {}, wtp: '', price: '', notes: '', finished: null, sim: false };
      const a = V.all(); a.push(s); V.saveAll(a); store.set('aac.active', s.id); return s;
    },
    update(fn) { const a = V.all(); const i = a.findIndex(s => s.id === store.get('aac.active', null)); if (i < 0) return null; fn(a[i]); V.saveAll(a); return a[i]; },
    stop() { store.del('aac.active'); },
    leads() { return store.get('aac.leads', []); },
    addLead(l) { const a = V.leads(); a.push(Object.assign({ id: uid('lead-'), at: Date.now() }, l)); store.set('aac.leads', a); }
  };

  const toast = m => { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600); };
  const logo = (s = 26) => `<svg width="${s}" height="${s}" viewBox="0 0 26 26" aria-hidden="true"><rect width="26" height="26" rx="7" fill="#c7000b"/><path d="M7 19 13 6l6 13M9.6 14h6.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const download = (name, text, type = 'text/csv') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const csv = rows => rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n');

  window.AAC = { $, $$, fmt, esc, uid, store, PRICE, SIZES, TEMPLATES, S, V, toast, logo, download, csv };
})();
