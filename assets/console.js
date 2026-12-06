/* Ascend AI Cloud MVP console.
   Journey: sign up → dataset → base model → fine-tune → evaluate → deploy → monitor.
   The cluster, timings and prices are simulated. Datasets are parsed in the browser, and a lightweight
   model trained on them (naive Bayes, logistic regression or nearest-example retrieval) stands in for the
   fine-tuned Ascend model, so predictions and metrics really come from the user's own data. */
(function () {
  const A = window.AAC;
  const { $, $$, fmt, esc, uid, PRICE, S, V, toast, logo, download, MODELS, TASKS, FORMATS, SIZES } = A;
  $$('.logo').forEach(e => e.innerHTML = logo());

  let st = S.get();
  const save = () => S.save(st);
  const ST = [
    ['signup', 'Sign up', 'organization'],
    ['data', 'Dataset', 'upload and check'],
    ['model', 'Base model', 'from the hub'],
    ['train', 'Fine-tune', 'on Ascend cards'],
    ['evaluate', 'Evaluate', 'metrics, try it'],
    ['deploy', 'Deploy', 'API endpoint'],
    ['monitor', 'Monitor', 'usage and bill']
  ];
  const TITLE = { signup: 'Organization', data: 'Datasets', model: 'Model hub', train: 'Fine-tuning', evaluate: 'Evaluate & playground', deploy: 'Endpoints', monitor: 'Usage & billing' };
  const ic = (n, c = '') => `<svg class="i ${c}"><use href="#i-${n}"/></svg>`;
  const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const pctf = v => fmt(v * 100, 1) + '%';
  const dur = h => h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : fmt(h, 1) + ' h';
  const money = v => 'CNY ' + (v < 100 ? fmt(v, 2) : fmt(v));

  /* ---------- derived state ---------- */
  const verified = () => !!(st.org.name && st.org.email && st.ver.email && st.ver.docs && st.ver.enduse && st.ver.pay);
  const dsById = id => st.datasets.find(d => d.id === id);
  const mdById = id => MODELS.find(m => m.id === id);
  const curDs = () => dsById(st.dsSel);
  const curMd = () => mdById(st.modelSel);
  const fits = (m, d) => { if (!m || !d || m.soon) return false; const t = A.taskOf(d.fmt); return m.task === t || (t === 'textcls' && m.task === 'chat'); };
  const runningJob = () => st.jobs.find(j => ['provisioning', 'running', 'recovering'].includes(j.status));
  const doneJobs = () => st.jobs.filter(j => j.status === 'done');
  const unlocked = v => ({ signup: true, data: verified(), model: verified(), train: verified() && !!curDs() && fits(curMd(), curDs()) || st.jobs.length > 0, evaluate: st.models.length > 0, deploy: st.models.length > 0, monitor: st.jobs.length > 0 }[v]);
  const doneStep = v => ({ signup: verified(), data: !!curDs(), model: fits(curMd(), curDs()), train: doneJobs().length > 0, evaluate: !!st.evaluated, deploy: !!st.endpoint, monitor: false }[v]);
  const cost = () => {
    const train = st.usage.cardHours * PRICE.cardHour, storage = train * PRICE.storageRate, infer = st.usage.requests / 1000 * PRICE.per1kReq;
    return { train, storage, infer, total: train + storage + infer };
  };

  /* ---------- dataset rows (kept apart from the main state; capped so they fit in browser storage) ---------- */
  const rowsMem = {};
  const ROWKEY = id => 'aac.en.rows.' + id;
  function putRows(id, ex) {
    rowsMem[id] = ex;
    const cap = ex.slice(0, 8000).map(e => { const o = {}; for (const k in e) o[k] = typeof e[k] === 'string' ? e[k].slice(0, 2000) : e[k]; return o; });
    try { localStorage.setItem(ROWKEY(id), JSON.stringify(cap)); return ex.length <= 8000; } catch { return false; }
  }
  function getRows(id) {
    if (rowsMem[id]) return rowsMem[id];
    try { const v = localStorage.getItem(ROWKEY(id)); if (v) return (rowsMem[id] = JSON.parse(v)); } catch { }
    return null;
  }
  function dropRows(id) { delete rowsMem[id]; try { localStorage.removeItem(ROWKEY(id)); } catch { } }
  function resetAll() { st.datasets.forEach(d => dropRows(d.id)); S.reset(); st = S.get(); Object.keys(fitMem).forEach(k => delete fitMem[k]); }

  /* trained stand-in models, cached per job */
  const fitMem = {};
  function fitFor(job) {
    if (fitMem[job.id]) return fitMem[job.id];
    const d = dsById(job.dsId), rows = d && getRows(d.id);
    if (!rows) return null;
    return (fitMem[job.id] = A.fit(d, rows, job.seed));
  }

  /* ---------- validation session ---------- */
  function sesMark(view, what) {
    const s = V.active(); if (!s) return;
    V.update(x => {
      const k = x.steps[view] || (x.steps[view] = { enter: null, done: null, clarity: null, unaided: null, note: '' });
      if (what === 'enter' && !k.enter) k.enter = Date.now();
      if (what === 'done' && !k.done) { k.done = Date.now(); if (!k.enter) k.enter = x.started; }
    });
    rSes();
  }
  function rSes() {
    const s = V.active(), bar = $('#sesbar');
    $('#sesBtn span').textContent = s ? 'End session' : 'Start validation session';
    if (!s) { bar.classList.add('hide'); return; }
    const n = ST.filter(([v]) => s.steps[v]?.done).length;
    const min = Math.floor((Date.now() - s.started) / 60000);
    bar.classList.remove('hide');
    bar.innerHTML = `<span class="rec"></span><b>Validation session: ${esc(s.participant)}</b><span class="muted">${esc(s.company)}${s.role ? ', ' + esc(s.role) : ''}</span><span class="muted num">${min} min · ${n}/${ST.length} steps done</span><span class="sp"></span><button class="btn s" id="fbBtn">Log feedback for this step</button>`;
  }
  setInterval(() => { if (V.active()) rSes(); }, 15000);

  function dlg(html, onsubmit, wide) {
    const d = $('#dlg');
    d.classList.toggle('wide', !!wide);
    d.innerHTML = `<form method="dialog" class="dlgf">${html}</form>`;
    d.showModal();
    const f = $('form', d);
    f.addEventListener('submit', e => {
      if (e.submitter?.value === 'cancel') return;
      const data = Object.fromEntries(new FormData(f));
      if (onsubmit && onsubmit(data, e.submitter) === false) e.preventDefault();
    });
    return d;
  }
  function startSession() {
    dlg(`<h2>Start a validation session</h2>
      <p class="sm muted">One session per prospective customer (target: 10 sessions of 45 minutes). Time on each step is recorded automatically. Use a pseudonym, not personal data.</p>
      <label class="fld">Participant pseudonym<input type="text" name="participant" required placeholder="e.g. Participant 01"></label>
      <div class="two"><label class="fld">Organization type<input type="text" name="company" required placeholder="e.g. Mid-size bank"></label>
      <label class="fld">Role<input type="text" name="role" placeholder="e.g. Head of data"></label></div>
      <label class="fld">Segment<select name="segment"><option>Mid-size enterprise</option><option>Research lab or university</option><option>AI startup</option><option>Large enterprise</option></select></label>
      <div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Start session</button></div>`,
      d => { V.start(d); stopLoop(); resetAll(); toast('Session started. The console has been cleared for the participant'); location.hash = 'signup'; show(); });
  }
  function feedback() {
    const v = cur(), s = V.active(); if (!s) return;
    const k = s.steps[v] || {};
    dlg(`<h2>Feedback: ${ST.find(x => x[0] === v)[1]}</h2>
      <fieldset class="rate"><legend>How clear was this step for the participant?</legend>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="clarity" value="${n}" ${k.clarity == n ? 'checked' : ''} required><span>${n}</span></label>`).join('')}<span class="xs muted">1 = confusing, 5 = very clear</span></fieldset>
      <fieldset class="rate"><legend>Completed without help from the interviewer?</legend><label><input type="radio" name="unaided" value="yes" ${k.unaided === 'yes' ? 'checked' : ''} required><span>Yes</span></label><label><input type="radio" name="unaided" value="no" ${k.unaided === 'no' ? 'checked' : ''}><span>No</span></label></fieldset>
      <label class="fld">Notes (participant quotes, confusion, ideas)<textarea name="note" rows="3">${esc(k.note || '')}</textarea></label>
      <div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Save</button></div>`,
      d => { V.update(x => { const y = x.steps[v] || (x.steps[v] = { enter: Date.now(), done: null }); y.clarity = +d.clarity; y.unaided = d.unaided; y.note = d.note; }); toast('Feedback saved'); rSes(); });
  }
  function endSession() {
    const s = V.active(); if (!s) return;
    dlg(`<h2>End session: ${esc(s.participant)}</h2>
      <fieldset class="rate"><legend>Would the participant's organization pay per card-hour?</legend>${['Yes', 'Maybe', 'No'].map(o => `<label><input type="radio" name="wtp" value="${o}" required><span>${o}</span></label>`).join('')}</fieldset>
      <label class="fld">Fair price according to the participant (CNY per card-hour)<input type="number" name="price" min="0" step="0.1" placeholder="example price: ${fmt(PRICE.cardHour, 1)}"></label>
      <fieldset class="rate"><legend>Join the functional MVP pilot (March 2027)?</legend><label><input type="radio" name="pilot" value="yes" required><span>Yes</span></label><label><input type="radio" name="pilot" value="no"><span>No</span></label></fieldset>
      <label class="fld">Final notes<textarea name="notes" rows="3" placeholder="reasons, objections, requested features"></textarea></label>
      <div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Save and end</button></div>`,
      d => { V.update(x => { x.wtp = d.wtp; x.price = d.price; x.pilot = d.pilot; x.notes = d.notes; x.finished = Date.now(); }); V.stop(); rSes(); toast('Session saved to the validation dashboard'); setTimeout(() => location.href = 'validation.html', 900); });
  }

  /* ---------- shared bits ---------- */
  const head = (t, l, extra = '') => `<div class="hrow"><div><h1 class="t">${t}</h1><p class="lead">${l}</p></div><span class="sp"></span>${extra ? `<div class="hx">${extra}</div>` : ''}</div>`;
  const PREV = { data: 'signup', model: 'data', train: 'model', evaluate: 'train', deploy: 'evaluate', monitor: 'train' };
  const lockView = (v, need, to = PREV[v], label = 'Go to the previous step') => `<div class="empty card pad">${ic('lock')}<h2>${TITLE[v]} is locked</h2><p class="muted">${need}</p><a class="btn p" href="#${to}">${label}</a></div>`;
  const pillQ = rep => { const e = rep.issues.filter(i => i.lvl === 'err').length, w = rep.issues.filter(i => i.lvl === 'warn').length; return e ? `<span class="pill p-err">${e} error${e > 1 ? 's' : ''}</span>` : w ? `<span class="pill p-warn">${w} warning${w > 1 ? 's' : ''}</span>` : '<span class="pill p-ok">Ready</span>'; };
  const ISS = { ok: ['check', 'ok'], warn: ['alert', 'warn'], err: ['x', 'err'], info: ['info', 'mut'] };
  const issues = rep => `<ul class="iss">${rep.issues.map(i => `<li class="${ISS[i.lvl][1]}">${ic(ISS[i.lvl][0])}<span>${esc(i.msg)}</span></li>`).join('')}</ul>`;
  const short = m => m.name.replace(/ Instruct| Embedded|-Chat|-Distill-Qwen/g, '').replace(/\s+/g, '-').toLowerCase();
  const slug = s => String(s || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'dataset';

  /* =====================================================================
     1. SIGN UP
     ===================================================================== */
  function rSignup() {
    const o = st.org, w = st.ver;
    const chk = (k, b, s, act) => `<div class="chk"><span class="tick ${w[k] ? '' : 'w'}">${w[k] ? ic('check') : ''}</span><div><b>${b}</b><span>${s}</span></div>${act}</div>`;
    const n = ['email', 'docs', 'enduse', 'pay'].filter(k => w[k]).length;
    $('#v-signup').innerHTML = head('Set up your organization', 'Verify once, then everyone on your team can upload data and start training without waiting for sales.') + `
    <div class="two-col"><div class="card">
      <div class="sec"><h3>Organization details</h3>
        <div class="two"><label class="fld">Organization name<input type="text" id="o-name" value="${esc(o.name)}" placeholder="e.g. Sinar Data Ltd." autocomplete="organization"></label>
        <label class="fld">Industry<select id="o-ind">${['', 'Financial services', 'Manufacturing', 'Telecommunications', 'Healthcare', 'Education and research', 'Government', 'Retail and e-commerce', 'Other'].map(x => `<option ${x === o.industry ? 'selected' : ''} value="${x}">${x || 'Choose an industry'}</option>`).join('')}</select></label></div>
        <div class="two" style="margin-top:14px"><label class="fld">Work email<input type="email" id="o-email" value="${esc(o.email)}" placeholder="ai-team@company.com" autocomplete="email"></label>
        <label class="fld">Data region<select id="o-reg">${['China, Guiyang', 'China, Ulanqab', 'Southeast Asia (planned)'].map(x => `<option ${x === o.region ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <p class="xs err hide" id="o-err" style="margin:10px 0 0"></p></div>
      <div class="sec"><div class="h3row"><h3>Verification</h3><span class="xs muted num">${n} of 4 done</span></div>
        ${chk('email', 'Work email', w.email ? esc(o.email) : 'Send a verification code to your work email', w.email ? '<span class="pill p-ok">Done</span>' : '<button class="btn s" data-act="vemail">Send code</button>')}
        ${chk('docs', 'Company documents', w.docs ? esc(w.docsName || 'Document uploaded') : 'Business license or articles of association (PDF or image; only the file name is kept)', w.docs ? '<span class="pill p-ok">Done</span>' : '<label class="btn s">Upload<input type="file" id="docf" accept=".pdf,image/*" class="hide"></label>')}
        ${chk('enduse', 'End-use statement', 'Models will not be used for purposes prohibited by export rules or local law', w.enduse ? '<span class="pill p-ok">Done</span>' : '<button class="btn s" data-act="venduse">Read and sign</button>')}
        ${chk('pay', 'Payment method', w.pay || 'Corporate contract or prepaid credit', w.pay ? '<span class="pill p-ok">Done</span>' : '<button class="btn s" data-act="vpay">Set up</button>')}
      </div>
      <div class="sec foot"><span class="xs muted">${verified() ? 'Your organization is verified.' : 'Fill in the details and finish all four checks to continue.'}</span><button class="btn p" data-go="data" ${verified() ? '' : 'disabled'}>Continue to datasets ${ic('arrow')}</button></div></div>
      <aside class="card pad"><h2 class="h2s">What you get after verifying</h2>
        <ul class="ticks"><li>Upload datasets that stay in the ${esc(o.region)} region</li><li>${MODELS.length} base models ready to fine-tune</li><li>Fine-tuning from 8 to 384 cards, billed per card-hour</li><li>Endpoints with API keys and auto-scaling</li></ul>
        <div class="note">Tested assumption: self-service sign-up is enough to start a trial. Measured by the share of participants who finish without help, and how long it takes.</div></aside>
    </div>`;
    ['o-name', 'o-ind', 'o-email', 'o-reg'].forEach(id => $('#' + id).addEventListener('change', e => {
      const k = { 'o-name': 'name', 'o-ind': 'industry', 'o-email': 'email', 'o-reg': 'region' }[id];
      st.org[k] = e.target.value.trim(); if (k === 'email') st.ver.email = false; save(); chrome(); rSignup();
    }));
    $('#docf')?.addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; st.ver.docs = true; st.ver.docsName = f.name + ', checked ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); save(); toast('Document received (only the file name is kept)'); afterVerify(); rSignup(); });
  }
  function afterVerify() { if (verified()) { sesMark('signup', 'done'); steps(cur()); } }

  /* =====================================================================
     2. DATASETS
     ===================================================================== */
  let draft = null;
  function rData() {
    if (!unlocked('data')) { $('#v-data').innerHTML = lockView('data', 'Verify your organization first. Datasets are stored in your organization\'s region.'); return; }
    if (draft) return rDraft();
    const list = st.datasets;
    $('#v-data').innerHTML = head('Datasets', 'Bring your own data. Every file is checked for format, quality and personal data before it can be used for training.', list.length ? `<label class="btn p">${ic('up')}Upload dataset<input type="file" class="hide" id="upf" accept=".csv,.jsonl,.json,.ndjson,.txt,.tsv,.parquet,.xlsx"></label>` : '') + `
    ${list.length ? `<div class="card tblc"><div class="ch"><h2>Your datasets</h2><span class="sp"></span><span class="xs muted">${list.length} saved · stored in ${esc(st.org.region)}</span></div><div class="tw"><table class="t rsp"><thead><tr><th>Name</th><th>Task</th><th class="r">Examples</th><th>Quality</th><th>Added</th><th></th></tr></thead><tbody>
      ${list.map(d => `<tr class="${d.id === st.dsSel ? 'sel' : ''}"><td><div class="fn">${ic('file')}<div><b>${esc(d.name)}</b><span>${esc(d.file)} · ${esc(FORMATS[d.fmt])}</span></div></div></td><td>${esc(TASKS[A.taskOf(d.fmt)])}</td><td class="r num">${fmt(d.rows)}<span class="xs muted"> (${fmt(d.nVal)} for validation)</span></td><td>${pillQ(d.rep)}${d.masked ? ' <span class="pill p-ind">PII masked</span>' : ''}${d.partial ? ' <span class="pill p-mut">first 8,000 kept</span>' : ''}</td><td class="muted">${new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</td>
        <td class="r act">${d.id === st.dsSel ? '<span class="pill p-ind">In use</span>' : `<button class="btn s" data-use="${d.id}">Use</button>`}<button class="btn s ghost" data-dsview="${d.id}" title="Details" aria-label="Details">${ic('eye')}</button><button class="btn s ghost" data-dsdel="${d.id}" title="Delete" aria-label="Delete">${ic('trash')}</button></td></tr>`).join('')}
      </tbody></table></div>${curDs() ? `<div class="sec foot"><span class="xs muted">Training will use <b>${esc(curDs().name)}</b>.</span><button class="btn p" data-go="model">Choose a base model ${ic('arrow')}</button></div>` : ''}</div>` : ''}
    <div class="dgrid2 ${list.length ? 'mt' : ''}">
      <label class="drop card" id="drop" tabindex="0">${ic('up')}<b>${list.length ? 'Add another dataset' : 'Drop a file here, or click to choose one'}</b><span class="muted sm">CSV, JSONL or JSON, up to 60 MB in this MVP. The file is read in your browser and never uploaded anywhere.</span>
        <input type="file" class="hide" id="upf2" accept=".csv,.jsonl,.json,.ndjson,.txt,.tsv,.parquet,.xlsx"><span class="btn s">Choose file</span></label>
      <div class="card pad"><h2 class="h2s">No data at hand? Try a sample</h2><div class="samples">${A.SAMPLES.map(s => `<div class="smp"><div><b>${s.title}</b><span class="xs muted">${s.sub} · ${TASKS[s.task]}</span></div><button class="btn s" data-sample="${s.id}">Use</button><button class="btn s ghost" data-sdl="${s.id}" title="Download the file to try the upload" aria-label="Download ${s.file}">${ic('down')}</button></div>`).join('')}</div>
        <p class="xs muted" style="margin:10px 0 0">Download a sample to try the full upload flow. The chat sample has two broken lines on purpose, so you can see the checks at work.</p></div>
    </div>
    <details class="card fmt"><summary>${ic('info')}Supported formats and what each one trains</summary><div class="fmtg">
      <div><b>Conversational · JSONL</b><span class="xs muted">Chat assistants. One conversation per line.</span><pre class="cmd">{"messages": [
  {"role": "system", "content": "You are our helpdesk."},
  {"role": "user", "content": "How do I reset my password?"},
  {"role": "assistant", "content": "Go to selfservice…"}]}</pre></div>
      <div><b>Instruction · JSONL or CSV</b><span class="xs muted">Prompt in, response out. Columns prompt and completion, or instruction and output.</span><pre class="cmd">{"prompt": "Summarize this claim: …",
 "completion": "Water damage, kitchen, …"}</pre></div>
      <div><b>Preference · JSONL</b><span class="xs muted">Teaches which answer is better (DPO).</span><pre class="cmd">{"prompt": "Explain the late fee",
 "chosen": "A late fee of …",
 "rejected": "Fees apply."}</pre></div>
      <div><b>Text classification · CSV</b><span class="xs muted">A text column and a label column.</span><pre class="cmd">text,label
"my bill went up",Billing
"internet is down",Technical issue</pre></div>
      <div><b>Tabular · CSV</b><span class="xs muted">Numbers and categories, one target column to predict.</span><pre class="cmd">income,loan_amount,late_payments,defaulted
18000,120000,0,0
9500,240000,3,1</pre></div>
    </div></details>`;
    ['#upf', '#upf2'].forEach(s => $(s)?.addEventListener('change', e => { const f = e.target.files[0]; if (f) ingest(f); e.target.value = ''; }));
    const dz = $('#drop');
    ['dragenter', 'dragover'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) ingest(f); });
    dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#upf2').click(); } });
  }
  async function ingest(file) {
    toast(`Reading ${file.name}…`);
    const p = await A.readFile(file);
    if (p.error) { dlg(`<h2>This file can't be used</h2><p class="sm">${esc(p.error)}</p><div class="dlgb"><button class="btn p" value="ok">OK</button></div>`); return; }
    openDraft(p, 'upload');
  }
  function openDraft(p, source) {
    draft = { p, source, name: p.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '), split: .1, masked: false, map: p.map ? structuredClone(p.map) : null };
    rebuildDraft(); location.hash = 'data'; rData(); window.scrollTo(0, 0);
  }
  function rebuildDraft() { const b = A.build(draft.p, draft.map); if (draft.masked) b.ex = A.maskPII(b.ex); b.rep = A.analyze(b.ex, b.fmt, { errs: draft.p.errs, bad: draft.p.bad, cols: draft.p.cols, features: draft.map?.features }); draft.b = b; }
  function previewTable(ex, fmt, n = 6, tgt) {
    if (fmt === 'tabular') {
      const cols = Object.keys(ex[0]?.x || {});
      return `<div class="tw"><table class="t pv"><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}<th class="tgt">${esc(tgt || draft?.map?.target || 'target')}</th></tr></thead><tbody>${ex.slice(0, n).map(e => `<tr>${cols.map(c => `<td class="num">${esc(e.x[c])}</td>`).join('')}<td class="tgt"><b>${esc(e.out)}</b></td></tr>`).join('')}</tbody></table></div>`;
    }
    const lab = fmt === 'textcls' ? ['Text', 'Label'] : fmt === 'preference' ? ['Prompt', 'Chosen answer'] : ['User message', 'Expected answer'];
    return `<div class="tw"><table class="t pv wrap"><thead><tr><th>${lab[0]}</th><th>${lab[1]}</th>${fmt === 'preference' ? '<th>Rejected answer</th>' : ''}</tr></thead><tbody>${ex.slice(0, n).map(e => `<tr><td>${esc(String(e.in).slice(0, 180))}</td><td>${fmt === 'textcls' ? `<span class="pill p-ind">${esc(e.out)}</span>` : esc(String(e.out).slice(0, 220))}</td>${fmt === 'preference' ? `<td class="muted">${esc(String(e.rej || '').slice(0, 160))}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  }
  function labelBars(labels) {
    const ls = Object.entries(labels).sort((a, b) => b[1] - a[1]), mx = ls[0]?.[1] || 1;
    return `<div class="lbars">${ls.slice(0, 10).map(([l, n]) => `<div><span title="${esc(l)}">${esc(l)}</span><i><b style="width:${n / mx * 100}%"></b></i><em class="num">${fmt(n)}</em></div>`).join('')}${ls.length > 10 ? `<p class="xs muted">+ ${ls.length - 10} more labels</p>` : ''}</div>`;
  }
  function rDraft() {
    const { p, b } = draft, rep = b.rep, m = draft.map;
    const isT = p.kind === 'table';
    const usable = Math.max(0, rep.rows - rep.dup - rep.empty), nVal = Math.max(1, Math.round(usable * draft.split)), nTr = Math.max(0, usable - nVal);
    const opt = (v, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(v)}</option>`;
    const isCls = b.fmt === 'textcls' || b.fmt === 'tabular';
    const blocking = !rep.ready;
    $('#v-data').innerHTML = head('Review the dataset', 'Check how the file was read, fix anything flagged, then save it.', `<button class="btn" data-act="dcancel">Cancel</button>`) + `
    <div class="two-col"><div class="card">
      <div class="sec"><div class="filehd">${ic('file')}<div><b>${esc(p.name)}</b><span class="xs muted">${fmt(p.size / 1024, p.size < 10240 ? 1 : 0)} KB · ${fmt(p.total)} ${isT ? 'rows' : 'lines'} read · detected: ${esc(FORMATS[b.fmt])}</span></div></div>
        <label class="fld" style="margin-top:14px">Dataset name<input type="text" id="d-name" value="${esc(draft.name)}" maxlength="60"></label></div>
      ${isT ? `<div class="sec"><h3>What should the model learn?</h3>
        <div class="two"><label class="fld">Task<select id="d-task">${[['textcls', 'Text classification: text → label'], ['tabular', 'Tabular prediction: columns → target'], ['instruction', 'Prompt → response']].map(([v, l]) => `<option value="${v}" ${m.task === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="fld">${m.task === 'tabular' ? 'Target column (what to predict)' : m.task === 'instruction' ? 'Response column' : 'Label column'}<select id="d-tgt">${p.head.map(h => opt(h, m.target)).join('')}</select></label></div>
        ${m.task === 'tabular' ? `<div class="fld" style="margin-top:14px">Feature columns <span class="xs muted">(click to include or leave out)</span><div class="chips">${p.head.filter(h => h !== m.target).map(h => { const c = p.cols.find(x => x.name === h); return `<button class="chip ${m.features.includes(h) ? 'on' : ''}" data-feat="${esc(h)}">${esc(h)}<small>${c.numeric ? 'number' : 'category'}</small></button>`; }).join('')}</div></div>`
        : `<label class="fld" style="margin-top:14px">${m.task === 'instruction' ? 'Prompt column' : 'Text column'}<select id="d-in">${p.head.filter(h => h !== m.target).map(h => opt(h, m.input)).join('')}</select></label>`}
      </div>` : ''}
      <div class="sec"><div class="h3row"><h3>Preview</h3><span class="xs muted">first 6 of ${fmt(rep.rows)} examples read${draft.masked ? ' · personal data masked' : ''}</span></div>${rep.rows ? previewTable(b.ex, b.fmt) : '<p class="muted sm">No usable examples were found.</p>'}</div>
      <div class="sec two stats">${isCls && Object.keys(rep.labels).length ? `<div><h3>Label distribution</h3>${labelBars(rep.labels)}</div>` : ''}
        <div><h3>Size</h3><dl class="kv tight"><dt>Examples read</dt><dd class="num">${fmt(rep.rows)}</dd>${rep.dup || rep.empty ? `<dt>Usable after cleanup</dt><dd class="num">${fmt(usable)}</dd>` : ''}<dt>Average length</dt><dd class="num">${fmt(rep.avgTok)} tokens</dd><dt>95th percentile</dt><dd class="num">${fmt(rep.p95Tok)} tokens</dd><dt>Longest</dt><dd class="num">${fmt(rep.maxTok)} tokens</dd></dl></div></div>
    </div>
    <aside class="side"><div class="card pad"><div class="h3row"><h2 class="h2s">Quality checks</h2>${pillQ(rep)}</div>${issues(rep)}
      ${Object.values(rep.pii).some(Boolean) ? `<button class="btn w" data-act="mask">${ic('mask')}Mask personal data</button>` : draft.masked ? '<p class="xs muted" style="margin:0">Personal data replaced with [EMAIL], [PHONE], [ID] and [CARD] tags.</p>' : ''}</div>
      <div class="card pad"><h2 class="h2s">Validation split</h2><p class="xs muted" style="margin:-4px 0 10px">Held back from training to measure the model honestly.</p>
        <input type="range" id="d-split" min="5" max="30" step="5" value="${draft.split * 100}" aria-label="Validation share">
        <div class="splitbar"><i style="flex:${nTr}"></i><i style="flex:${nVal}"></i></div><div class="splitlab"><span><b class="num">${fmt(nTr)}</b> training</span><span><b class="num">${fmt(nVal)}</b> validation · ${Math.round(draft.split * 100)}%</span></div>
        <button class="btn p w" data-act="dsave" ${blocking ? 'disabled' : ''} style="margin-top:14px">Save dataset</button>
        ${blocking ? '<p class="xs err" style="margin:8px 0 0">Fix the errors above first. For a table, check the task and columns.</p>' : '<p class="xs muted" style="margin:8px 0 0">Lines with errors, empty examples and duplicates are left out automatically.</p>'}</div></aside>
    </div>`;
    $('#d-name').addEventListener('input', e => draft.name = e.target.value);
    $('#d-split').addEventListener('input', e => { draft.split = +e.target.value / 100; rDraft(); $('#d-split').focus(); });
    if (isT) {
      $('#d-task').addEventListener('change', e => { const t = e.target.value; draft.map.task = t; if (t === 'tabular') draft.map.features = p.head.filter(h => h !== draft.map.target && !/(^|_)(id|uuid|index|no)$/i.test(h)); else { const c = p.cols.filter(c => !c.numeric && c.name !== draft.map.target).sort((a, b) => b.avgLen - a.avgLen)[0]; draft.map.input = c ? c.name : p.head.find(h => h !== draft.map.target); } rebuildDraft(); rDraft(); });
      $('#d-tgt').addEventListener('change', e => { draft.map.target = e.target.value; draft.map.features = draft.map.features.filter(f => f !== e.target.value); if (draft.map.input === e.target.value) draft.map.input = p.head.find(h => h !== e.target.value); rebuildDraft(); rDraft(); });
      $('#d-in')?.addEventListener('change', e => { draft.map.input = e.target.value; rebuildDraft(); rDraft(); });
    }
  }
  function saveDraft() {
    const b = draft.b, ex = A.clean(b.ex);
    const id = uid('ds-');
    const ok = putRows(id, ex);
    const rep = A.analyze(ex, b.fmt);
    const d = { id, name: (draft.name || 'Dataset').trim(), file: draft.p.name, fmt: b.fmt, map: draft.map, rows: ex.length, nVal: Math.max(1, Math.round(ex.length * draft.split)), split: draft.split, rep: { ...b.rep, issues: b.rep.issues }, stats: { avgTok: rep.avgTok, p95Tok: rep.p95Tok, maxTok: rep.maxTok }, masked: draft.masked, partial: !ok, at: Date.now(), source: draft.source };
    st.datasets.unshift(d); st.dsSel = id;
    const m = curMd(); if (!fits(m, d)) st.modelSel = null;
    st.cfg = null; save(); draft = null;
    sesMark('data', 'done');
    toast(ok ? 'Dataset saved and selected for training' : 'Saved. The file is large, so only the first 8,000 examples are kept in this browser');
    rData(); chrome();
  }
  function dsDetails(id) {
    const d = dsById(id), ex = getRows(id) || [];
    draft = null;
    dlg(`<div class="dh"><h2>${esc(d.name)}</h2><button class="btn s ghost" value="cancel" formnovalidate aria-label="Close">${ic('x')}</button></div>
      <p class="xs muted" style="margin-top:-8px">${esc(d.file)} · ${esc(FORMATS[d.fmt])} · ${fmt(d.rows)} examples, ${fmt(d.nVal)} held out for validation</p>
      ${issues(d.rep)}${ex.length ? previewTable(ex, d.fmt, 5, d.map?.target) : '<p class="muted sm">Rows are no longer stored in this browser. Upload the file again to train on it.</p>'}
      <div class="dlgb"><button class="btn" value="cancel" formnovalidate>Close</button>${d.id === st.dsSel ? '' : `<button class="btn p" value="use">Use for training</button>`}</div>`,
      (_, sub) => { if (sub?.value === 'use') { st.dsSel = id; st.cfg = null; if (!fits(curMd(), d)) st.modelSel = null; save(); sesMark('data', 'done'); rData(); chrome(); } }, true);
  }

  /* =====================================================================
     3. MODEL HUB
     ===================================================================== */
  let hubTask = null, hubQ = '';
  function estimate(d, m, cfg) {
    if (!d || !m) return null;
    const c = cfg || defaults(d, m);
    const trainN = d.rows - d.nVal;
    const tokEpoch = trainN * (d.stats?.avgTok || 40);
    const total = tokEpoch * c.epochs;
    const cards = SIZES[c.size].cards;
    const tps = m.tps * (c.method === 'Full' && m.task === 'chat' ? .55 : c.method === 'DPO' ? .45 : 1);
    const compute = m.task === 'tabular' ? .04 + trainN / 2e6 : total / (tps * cards * 3600);
    const hours = .12 + compute;
    const ch = hours * cards;
    return { trainN, tokEpoch, total, cards, hours, ch, cost: ch * PRICE.cardHour * (1 + PRICE.storageRate), steps: Math.max(10, Math.ceil(trainN * c.epochs / c.batch)) };
  }
  function rModel() {
    if (!unlocked('model')) { $('#v-model').innerHTML = lockView('model', 'Verify your organization first.', 'signup', 'Go to sign up'); return; }
    const d = curDs(), dt = d ? A.taskOf(d.fmt) : null;
    if (hubTask === null || (hubTask === 'fit' && !d)) hubTask = d ? 'fit' : 'all';
    const q = hubQ.toLowerCase();
    const list = MODELS.filter(m => (hubTask === 'all' || (hubTask === 'fit' ? fits(m, d) : m.task === hubTask)) && (!q || (m.name + m.org + m.license + m.arch).toLowerCase().includes(q)));
    const counts = Object.fromEntries(Object.keys(TASKS).map(t => [t, MODELS.filter(m => m.task === t).length]));
    $('#v-model').innerHTML = head('Choose a base model', 'Start from a pre-trained model instead of from scratch. Every model here is pre-installed on Ascend with CANN, MindSpore and torch_npu.') + `
    <div class="ctx card">${d ? `${ic('db')}<span>Fine-tuning on <b>${esc(d.name)}</b> · ${esc(TASKS[dt])} · ${fmt(d.rows)} examples</span><a class="btn s ghost" href="#data">Change</a>` : `${ic('info')}<span>No dataset selected yet. You can browse, but you need a dataset to fine-tune.</span><a class="btn s" href="#data">Add a dataset</a>`}</div>
    <div class="hubbar"><div class="seg" id="hubt">${d ? `<button data-ht="fit" class="${hubTask === 'fit' ? 'on' : ''}">Fits your data <small>${MODELS.filter(m => fits(m, d)).length}</small></button>` : ''}<button data-ht="all" class="${hubTask === 'all' ? 'on' : ''}">All <small>${MODELS.length}</small></button>${Object.entries(TASKS).map(([k, l]) => `<button data-ht="${k}" class="${hubTask === k ? 'on' : ''}">${l} <small>${counts[k]}</small></button>`).join('')}</div>
      <label class="srch">${ic('search')}<input type="search" id="hubq" placeholder="Search models, publishers, licenses" value="${esc(hubQ)}"></label></div>
    <div class="mgrid">${list.map(m => {
      const ok = fits(m, d), sel = m.id === st.modelSel, e = ok ? estimate(d, m) : null;
      const why = m.soon ? 'Image datasets come in the pilot' : !d ? 'Add a dataset to select' : `Needs a ${TASKS[m.task].toLowerCase()} dataset`;
      return `<article class="mcard ${sel ? 'on' : ''} ${ok ? '' : 'dim'}"><div class="mtop"><span class="mav ${m.native ? 'hw' : ''}">${esc(m.org.split(' ').map(w => w[0]).join('').slice(0, 2))}</span><div><h3>${esc(m.name)}</h3><span class="xs muted">${esc(m.org)} · ${esc(d && dt === 'textcls' && m.task === 'chat' ? 'LLM as classifier' : TASKS[m.task])}</span></div>${sel ? '<span class="pill p-ind sp2">Selected</span>' : ''}</div>
        <p class="sm muted mdesc">${esc(m.desc)}</p>
        <div class="mfacts"><span><small>Size</small>${esc(m.params)}</span><span><small>Architecture</small>${esc(m.arch)}</span><span><small>Methods</small>${m.methods.join(', ')}</span></div>
        <div class="mtags"><span class="pill p-mut">${esc(m.license)}</span><span class="pill p-mut">${esc(m.fw)}</span>${m.native ? '<span class="pill p-red">Trained on Ascend</span>' : ''}</div>
        <div class="mfoot">${e ? `<span class="xs"><b class="num">≈ ${money(e.cost)}</b> <span class="muted">· ${dur(e.hours)} on ${e.cards} cards</span></span>` : `<span class="xs muted">${why}</span>`}
          <span class="sp"></span><button class="btn s ghost" data-mdet="${m.id}">Details</button>${sel ? `<button class="btn s p" data-go="train">Configure ${ic('arrow')}</button>` : `<button class="btn s ${ok ? 'p' : ''}" data-msel="${m.id}" ${ok ? '' : 'disabled'}>Select</button>`}</div></article>`;
    }).join('') || '<p class="muted">No models match that search.</p>'}</div>
    <p class="xs muted" style="margin-top:14px">Model names, sizes and licenses are from each publisher. Availability on this service, training speed and prices are simulated for customer interviews. Check each license before commercial use.</p>`;
    $('#hubq').addEventListener('input', e => { hubQ = e.target.value; const pos = e.target.selectionStart; rModel(); const i = $('#hubq'); i.focus(); i.setSelectionRange(pos, pos); });
  }
  function modelDetails(id) {
    const m = mdById(id), d = curDs(), ok = fits(m, d), cfg = ok ? defaults(d, m) : null, e = ok ? estimate(d, m) : null;
    dlg(`<div class="dh"><h2>${esc(m.name)}</h2><button class="btn s ghost" value="cancel" formnovalidate aria-label="Close">${ic('x')}</button></div>
      <p class="sm muted" style="margin-top:-6px">${esc(m.desc)}</p>
      <dl class="kv"><dt>Publisher</dt><dd>${esc(m.org)}</dd><dt>Task</dt><dd>${esc(TASKS[m.task])}</dd><dt>Size</dt><dd>${esc(m.params)}</dd><dt>Architecture</dt><dd>${esc(m.arch)}</dd><dt>License</dt><dd>${esc(m.license)}</dd><dt>Fine-tuning methods</dt><dd>${m.methods.join(', ')}</dd><dt>Framework on Ascend</dt><dd>${esc(m.fw)}</dd><dt>Smallest cluster (LoRA / full)</dt><dd class="num">${m.task === 'chat' ? `${SIZES[A.recSize(m, 'LoRA')].cards} / ${SIZES[A.recSize(m, 'Full')].cards} cards` : '8 cards'}</dd></dl>
      ${e ? `<div class="note">For <b>${esc(d.name)}</b> with recommended settings (${cfg.method}, ${cfg.epochs} epochs): about <b>${dur(e.hours)}</b> on ${e.cards} cards, <b>${money(e.cost)}</b>. Simulated estimate.</div>` : ''}
      <div class="dlgb"><button class="btn" value="cancel" formnovalidate>Close</button>${ok && m.id !== st.modelSel ? '<button class="btn p" value="sel">Select this model</button>' : ''}</div>`,
      (_, sub) => { if (sub?.value === 'sel') selModel(id); }, true);
  }
  function selModel(id) { st.modelSel = id; st.cfg = null; save(); sesMark('model', 'done'); toast(`${mdById(id).name} selected`); rModel(); chrome(); }

  /* =====================================================================
     4. FINE-TUNING: configure
     ===================================================================== */
  function defaults(d, m) {
    const n = d.rows - d.nVal, chat = m.task === 'chat';
    const method = chat ? (d.fmt === 'preference' && m.methods.includes('DPO') ? 'DPO' : 'LoRA') : m.task === 'tabular' ? 'Standard' : 'Full';
    const p95 = d.stats?.p95Tok || 64;
    let seq = 128; while (seq < p95 * 1.15 && seq < 8192) seq *= 2;
    return { dsId: d.id, modelId: m.id, name: `${short(m)}-${slug(d.name)}`.slice(0, 48), method, epochs: m.task === 'tabular' ? 1 : n < 1000 ? 5 : n < 10000 ? 3 : 2,
      lr: method === 'LoRA' ? '1e-4' : method === 'DPO' ? '5e-6' : chat ? '1e-5' : '3e-5', batch: chat ? 16 : 32, seq: chat ? Math.max(512, seq) : Math.max(128, seq), rank: 16, alpha: 32,
      warmup: .03, sched: 'cosine', ckpt: 3, early: true, restart: true, maxRestart: 3, size: A.recSize(m, method), iters: 300, l2: '1e-3' };
  }
  function cfgNow() {
    const d = curDs(), m = curMd();
    if (!st.cfg || st.cfg.dsId !== d.id || st.cfg.modelId !== m.id) { st.cfg = defaults(d, m); save(); }
    return st.cfg;
  }
  function rTrain() {
    const open = st.jobs.find(j => j.id === st.jobOpen);
    if (open) return rJob(open);
    const d = curDs(), m = curMd();
    if (!d || !fits(m, d)) {
      $('#v-train').innerHTML = (!verified() ? lockView('train', 'Verify your organization first.', 'signup', 'Go to sign up')
        : `<div class="empty card pad">${ic('pulse')}<h2>${!d ? 'Choose a dataset first' : 'Choose a base model for this dataset'}</h2><p class="muted">${!d ? 'A fine-tuning job needs a dataset and a compatible base model.' : `${esc(d.name)} is a ${TASKS[A.taskOf(d.fmt)].toLowerCase()} dataset. Pick a matching model in the hub.`}</p><a class="btn p" href="#${!d ? 'data' : 'model'}">${!d ? 'Go to datasets' : 'Open the model hub'}</a></div>`) + jobsTable();
      return;
    }
    const c = cfgNow(), e = estimate(d, m, c), need = A.recSize(m, c.method), small = c.size < need;
    const over = e.cost > st.budget, live = runningJob();
    const rows = getRows(d.id);
    const longN = rows && m.task === 'chat' ? rows.filter(x => A.ntok(x.sys) + A.ntok(x.in) + A.ntok(x.out) > c.seq).length : 0;
    const chat = m.task === 'chat', tab = m.task === 'tabular';
    const num = (k, label, hint, attrs) => `<label class="fld">${label}<input type="number" data-cfg="${k}" value="${esc(c[k])}" ${attrs}><span class="hint">${hint}</span></label>`;
    const txt = (k, label, hint) => `<label class="fld">${label}<input type="text" data-cfg="${k}" value="${esc(c[k])}" spellcheck="false" inputmode="decimal"><span class="hint">${hint}</span></label>`;
    $('#v-train').innerHTML = head('New fine-tuning job', 'Recommended settings are filled in from your dataset size and the model. Change anything you like.', '<button class="btn s" data-act="cfgreset">Reset to recommended</button>') + `
    <div class="two-col"><div class="card">
      <div class="sec"><label class="fld">Job name<input type="text" data-cfg="name" value="${esc(c.name)}" maxlength="48" spellcheck="false"></label>
        <div class="fld" style="margin-top:14px">Data and model<div class="pair"><a href="#data">${ic('db')}<span><b>${esc(d.name)}</b><small>${fmt(e.trainN)} train · ${fmt(d.nVal)} validation</small></span></a><a href="#model">${ic('cube')}<span><b>${esc(m.name)}</b><small>${esc(m.params)} · ${esc(m.fw)}</small></span></a></div></div></div>
      <div class="sec"><h3>Method</h3><div class="meth">${m.methods.map(x => `<button class="${c.method === x ? 'on' : ''}" data-meth="${x}" ${x === 'DPO' && d.fmt !== 'preference' ? 'disabled title="Needs a preference dataset (chosen vs rejected)"' : ''}><b>${{ LoRA: 'LoRA', Full: 'Full fine-tuning', DPO: 'DPO (preference)', Standard: 'Standard training' }[x]}</b><span>${{ LoRA: 'Trains small adapter layers. Fast, cheap, close to full quality.', Full: tab ? '' : chat ? 'Updates every weight. Highest quality, needs more cards.' : 'Updates every weight of this compact encoder.', DPO: 'Learns from chosen vs rejected answers.', Standard: 'Fits the model on all feature columns.' }[x]}</span></button>`).join('')}</div></div>
      <div class="sec"><h3>Hyperparameters</h3>
        ${tab ? `<div class="hp">${num('iters', 'Max iterations', '300 is plenty for most tables', 'min="50" max="2000" step="50"')}${txt('l2', 'Regularization', 'Higher = simpler model, less overfitting')}</div>`
        : `<div class="hp">${num('epochs', 'Epochs', d.rows < 1000 ? 'Hundreds of examples: 4–8' : d.rows < 10000 ? 'Thousands of examples: 2–4' : 'Large dataset: 1–2', 'min="1" max="20"')}${txt('lr', 'Learning rate', c.method === 'LoRA' ? 'LoRA usually 5e-5 to 2e-4' : 'Full tuning usually 1e-5 to 5e-5')}${num('batch', 'Batch size', `${fmt(e.steps)} steps in total`, 'min="1" max="512"')}${num('seq', 'Max sequence length', `95% of examples ≤ ${fmt(d.stats?.p95Tok || 0)} tokens`, 'min="64" max="32768" step="64"')}${c.method === 'LoRA' ? num('rank', 'LoRA rank', '8–64; higher learns more', 'min="4" max="128" step="4"') : ''}</div>`}
        ${longN ? `<p class="xs warnt">${ic('alert')}${fmt(longN)} examples are longer than ${fmt(c.seq)} tokens and will be cut off. Raise the sequence length to keep them whole.</p>` : ''}
        <details class="adv"><summary>Advanced</summary><div class="hp">
          ${tab ? '' : `<label class="fld">Learning-rate schedule<select data-cfg="sched">${['cosine', 'linear', 'constant'].map(x => `<option ${c.sched === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>${txt('warmup', 'Warmup ratio', 'Share of steps used to ramp up')}`}
          ${num('ckpt', 'Checkpoints to keep', 'Saved every 10% of training', 'min="1" max="5"')}
          <label class="sw"><input type="checkbox" data-cfg="early" ${c.early ? 'checked' : ''}><div><b>Early stopping</b><span>Stop when validation loss stops improving</span></div></label>
        </div></details></div>
      <div class="sec"><div class="h3row"><h3>Cluster</h3><span class="xs muted">Recommended: ${SIZES[need].cards} cards</span></div>
        <div class="size four">${SIZES.map((z, i) => `<button class="sz ${i === c.size ? 'on' : ''}" data-size="${i}" ${i < need ? 'disabled' : ''}><span class="nm">${z.name}${i === need ? ' <span class="pill p-ok">Fits</span>' : ''}</span><span class="big num">${z.cards}<small>cards</small></span><span class="fit">${i < need ? 'Not enough memory for this model and method' : z.fit}</span><span class="px num">${money(z.cards * PRICE.cardHour)} / hour</span></button>`).join('')}</div>
        <label class="sw" style="margin-top:14px"><input type="checkbox" data-cfg="restart" ${c.restart ? 'checked' : ''}><div><b>Automatic recovery</b><span>If a node fails, replace it and resume from the last checkpoint (up to 3 times)</span></div></label></div>
    </div>
    <aside class="card pad sum sticky"><h2 class="h2s">Estimate</h2>
      <div class="row"><span class="muted">Training examples × epochs</span><span class="num">${fmt(e.trainN)} × ${c.epochs}</span></div>
      ${tab ? '' : `<div class="row"><span class="muted">Tokens processed</span><span class="num">${e.total >= 1e6 ? fmt(e.total / 1e6, 1) + ' M' : fmt(e.total / 1e3, 0) + ' K'}</span></div>`}
      <div class="row"><span class="muted">Time on ${e.cards} cards</span><span class="num">≈ ${dur(e.hours)}</span></div>
      <div class="row"><span class="muted">Card-hours</span><span class="num">${fmt(e.ch, e.ch < 10 ? 1 : 0)}</span></div>
      <div class="row tot"><span>Estimated cost</span><span class="num">${money(e.cost)}</span></div>
      ${over ? `<div class="cmp warnb">Over the ${money(st.budget)} monthly budget. Lower the epochs or raise the budget in billing.</div>` : `<div class="cmp">Within the ${money(st.budget)} monthly budget</div>`}
      <dl class="kv"><dt>Data stays in</dt><dd>${esc(st.org.region)}</dd><dt>Output</dt><dd>Model registry, version ${st.models.filter(x => x.base === m.id).length + 1}</dd></dl>
      ${live ? `<button class="btn w" data-job="${live.id}">A job is already running</button>` : `<button class="btn p w" data-act="start" ${small || over ? 'disabled' : ''}>${ic('play')}Start fine-tuning</button>`}
      <p class="xs muted" style="margin:10px 0 0">Example price CNY ${fmt(PRICE.cardHour, 1)} per card-hour, includes about 7 minutes of setup. Simulated, not an official price list.</p>
    </aside></div>${jobsTable()}`;
  }
  function jobsTable() {
    if (!st.jobs.length) return '';
    const S2 = { provisioning: 'p-warn', running: 'p-ok', recovering: 'p-warn', done: 'p-ind', stopped: 'p-mut' };
    return `<div class="card tblc mt"><div class="ch"><h2>Jobs</h2><span class="sp"></span><span class="xs muted">${st.jobs.length} in this workspace</span></div><div class="tw"><table class="t rsp"><thead><tr><th>Job</th><th>Base model</th><th>Dataset</th><th>Status</th><th class="r">Validation result</th><th class="r">Cost</th></tr></thead><tbody>
      ${st.jobs.map(j => `<tr data-job="${j.id}" class="click"><td><b>${esc(j.name)}</b><span class="xs muted mono"> ${j.id}</span></td><td>${esc(mdById(j.modelId).name)}</td><td>${esc(j.dsName)}</td><td><span class="pill ${S2[j.status]}">${{ provisioning: 'Starting', running: Math.round(j.progress * 100) + '%', recovering: 'Recovering', done: 'Finished', stopped: 'Stopped' }[j.status]}</span></td><td class="r num">${j.metrics ? primary(j.metrics) : '–'}</td><td class="r num">${money(j.billed * PRICE.cardHour * (1 + PRICE.storageRate))}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  }
  const primary = m => m.kind === 'cls' ? `${pctf(m.acc)} accuracy` : `${fmt(m.f1, 2)} answer F1`;

  /* ---------- training simulation ---------- */
  let speed = 1, tickH = null, jobTab = 'metrics';
  function ev(j, kind, title, sub) { j.events.unshift({ t: clock(), kind, title, sub }); }
  function lg(j, s) { j.logs.push(`[${clock()}] ${s}`); if (j.logs.length > 300) j.logs.splice(0, j.logs.length - 300); }
  function startJob() {
    const d = curDs(), m = curMd(), c = { ...cfgNow() }, e = estimate(d, m, c);
    const rows = getRows(d.id);
    if (!rows) { dlg(`<h2>Upload the file again</h2><p class="sm">The rows of ${esc(d.name)} are no longer in this browser. Upload the file again to train on it.</p><div class="dlgb"><button class="btn p" value="ok">OK</button></div>`); return; }
    const j = { id: 'ft-' + uid(), name: c.name || 'job', dsId: d.id, dsName: d.name, modelId: m.id, method: c.method, cfg: c, cards: e.cards, hours: e.hours, cardHours: e.ch, totalSteps: e.steps, seed: Math.floor(Math.random() * 1e6),
      status: 'provisioning', prov: 0, progress: 0, ckpt: 0, loss: [], ckpts: [], logs: [], events: [], recovered: 0, faults: [], billed: 0, started: Date.now() };
    const f = A.fit(d, rows, j.seed); fitMem[j.id] = f;
    const q = f.metrics.kind === 'cls' ? f.metrics.acc : f.metrics.f1;
    j.lossEnd = +(0.08 + (1 - q) * 1.25).toFixed(3); j.lossStart = m.task === 'chat' ? 2.4 : m.task === 'tabular' ? .69 : 1.8;
    j.overfit = c.epochs > 6 ? Math.min(.35, (c.epochs - 6) * .05) : 0;
    ev(j, 'ok', 'Job created', `${m.name}, ${c.method}, ${e.cards} cards`);
    lg(j, `job ${j.id} created: base=${m.id} method=${c.method} dataset=${d.id} (${e.trainN} train / ${d.nVal} val)`);
    st.jobs.unshift(j); st.jobOpen = j.id; jobTab = 'metrics'; save();
    sesMark('train', 'enter'); location.hash = 'train'; rTrain(); chrome(); loop();
  }
  const lossAt = (j, p, val) => { const base = j.lossEnd + (j.lossStart - j.lossEnd) * Math.exp(-p * 4.4); const n = Math.sin(j.seed + p * 900) * .04 * (1 - p); return val ? base * 1.06 + .03 + (j.overfit * Math.max(0, p - .55) * 2) : base + n; };
  function tick() {
    const j = runningJob(); if (!j) { stopLoop(); return; }
    const m = mdById(j.modelId), c = j.cfg;
    if (j.status === 'provisioning') {
      const was = j.prov; j.prov += .25 * speed;
      [[.5, 'Cards allocated', `${j.cards} Ascend cards, ${j.cards / 8} node${j.cards > 8 ? 's' : ''}`, `allocated ${j.cards} NPUs`], [1.5, 'Image ready', `${m.fw} with CANN`, `image pulled: ${m.fw.toLowerCase().replace(/ \+ /, '+')} + CANN`], [2.5, 'Data loaded', `${fmt(j.totalSteps)} steps planned`, `dataset tokenized, max_seq_len=${c.seq || '-'}`], [3, 'Base model loaded', m.name, `weights loaded: ${m.id}`]].forEach(([at, a, b, l]) => { if (was < at && j.prov >= at) { ev(j, 'ok', a, b); lg(j, l); } });
      if (j.prov >= 4) { j.status = 'running'; ev(j, 'ok', 'Training started', 'checkpoint every 10%'); lg(j, 'training started'); }
    } else if (j.status === 'recovering') {
      j.rec += .25 * speed;
      if (j.rec >= 3) { j.status = 'running'; j.progress = j.ckpt; j.loss = j.loss.filter(x => x[0] <= j.ckpt); ev(j, 'ok', 'Resumed from checkpoint', `back to ${Math.round(j.ckpt * 100)}%, no action needed`); lg(j, `node replaced, resumed from checkpoint ${Math.round(j.ckpt * 100)}%`); }
    } else if (j.status === 'running') {
      const dp = .25 * speed / 60, np = Math.min(1, j.progress + dp);
      const used = (np - j.progress) * j.cardHours;
      j.billed += used; st.usage.cardHours += used;
      j.progress = np;
      const tl = lossAt(j, np, false), vl = Math.floor(np * 20) > Math.floor((np - dp) * 20) || np >= 1 ? lossAt(j, np, true) : null;
      j.loss.push([np, tl, vl]);
      const step = Math.round(np * j.totalSteps);
      if (Math.floor(np * 50) > Math.floor((np - dp) * 50)) lg(j, `step ${fmt(step)}/${fmt(j.totalSteps)} | loss ${tl.toFixed(4)}${vl ? ' | val_loss ' + vl.toFixed(4) : ''} | ${m.tps ? fmt(m.tps * (.93 + Math.sin(step) * .05)) + ' tok/s/card' : fmt(1500) + ' rows/s'}`);
      const ck = Math.floor(np * 10) / 10;
      if (ck > j.ckpt && ck < 1) { j.ckpt = ck; j.ckpts.unshift({ at: ck, step, loss: lossAt(j, ck, true), t: clock() }); if (j.ckpts.length > c.ckpt) j.ckpts.length = c.ckpt; ev(j, 'ok', 'Checkpoint saved', `${Math.round(ck * 100)}%, validation loss ${lossAt(j, ck, true).toFixed(3)}`); lg(j, `checkpoint saved at step ${step}`); }
      if (np >= 1) finishJob(j);
      budgetAlert();
    }
    save();
    if (cur() === 'train' && st.jobOpen === j.id) rJobLive(j);
    else if (cur() === 'monitor') rMonitor();
    chrome();
  }
  function finishJob(j) {
    j.status = 'done'; j.finished = Date.now();
    const f = fitFor(j); j.metrics = f ? f.metrics : null;
    const m = mdById(j.modelId), ver = st.models.filter(x => x.base === j.modelId).length + 1;
    const mv = { id: 'mv-' + uid(), name: j.name, ver, base: j.modelId, jobId: j.id, dsId: j.dsId, dsName: j.dsName, fmt: dsById(j.dsId)?.fmt, metrics: j.metrics, at: Date.now() };
    st.models.unshift(mv); st.evalSel = mv.id;
    ev(j, 'ok', 'Training finished', `${dur(j.hours)} on ${j.cards} cards, ${j.recovered} automatic ${j.recovered === 1 ? 'recovery' : 'recoveries'}`);
    ev(j, 'ok', 'Registered in the model registry', `${j.name} v${ver}`);
    lg(j, `training finished; model registered as ${j.name}:v${ver}`);
    if (j.metrics) lg(j, `validation: ${primary(j.metrics)}`);
    toast('Fine-tuning finished. Evaluate the model next');
    sesMark('train', 'done');
  }
  function budgetAlert() {
    const c = cost().total, b = st.budget, a = st.usage.log;
    [[.5, '50% of budget used'], [.8, '80% of budget used'], [1, 'Budget exceeded']].forEach(([r, m]) => { if (c >= b * r && !a.some(x => x.title === m)) a.unshift({ t: clock(), kind: r >= 1 ? 'err' : 'warn', title: m, sub: `${money(c)} of ${money(b)}` }); });
  }
  const loop = () => { if (!tickH) tickH = setInterval(tick, 250); };
  const stopLoop = () => { clearInterval(tickH); tickH = null; };

  function rJob(j) {
    const m = mdById(j.modelId);
    $('#v-train').innerHTML = `<button class="back" data-act="jobsback">${ic('back')}All jobs and new job</button>` + head(esc(j.name), `<span class="mono">${j.id}</span> · ${esc(m.name)} · ${esc(j.dsName)} · ${j.method} · ${j.cards} cards`, `<span id="jst"></span>`) + `
    <div class="jk"><div class="k"><div class="l">Progress</div><div class="v num" id="k-p"></div><div class="meter" style="margin-top:8px"><span id="k-pb"></span></div><div class="d muted num" id="k-p2"></div></div>
      <div class="k"><div class="l">Time remaining</div><div class="v num" id="k-r"></div><div class="d muted" id="k-r2"></div></div>
      <div class="k"><div class="l">Loss</div><div class="v num" id="k-l"></div><div class="d" id="k-l2"></div></div>
      <div class="k"><div class="l">Automatic recoveries</div><div class="v num" id="k-rc"></div><div class="d muted">resumed from checkpoint</div></div></div>
    <div class="ctl card"><div class="seg" id="spd"><button data-spd="1" class="${speed === 1 ? 'on' : ''}">Speed 1×</button><button data-spd="4" class="${speed === 4 ? 'on' : ''}">4×</button><button data-spd="12" class="${speed === 12 ? 'on' : ''}">12×</button></div>
      <span class="sp"></span><button class="btn s" data-act="fault" id="b-fault">Simulate a node failure</button><button class="btn s" data-act="stop" id="b-stop">Stop</button><a class="btn s p hide" id="b-ev" href="#evaluate">${ic('flask')}Evaluate the model</a></div>
    <div class="jm"><div class="card"><div class="tabs" role="tablist">${[['metrics', 'Metrics'], ['ckpt', 'Checkpoints'], ['logs', 'Logs'], ['cluster', 'Cluster']].map(([k, l]) => `<button role="tab" data-jt="${k}" aria-selected="${jobTab === k}">${l}</button>`).join('')}</div><div id="jtab"></div></div>
      <div class="side"><div class="card"><div class="ch"><h2>Events</h2></div><div id="ev" class="evs"></div></div>
      <div class="card pad"><h2 class="h2s">Configuration</h2><dl class="kv tight">${cfgList(j)}</dl></div></div></div>`;
    rJobLive(j); if (['provisioning', 'running', 'recovering'].includes(j.status)) loop();
  }
  function cfgList(j) {
    const c = j.cfg, tab = mdById(j.modelId).task === 'tabular';
    const r = tab ? [['Method', c.method], ['Max iterations', c.iters], ['Regularization', c.l2]] : [['Method', c.method], ['Epochs', c.epochs], ['Learning rate', c.lr], ['Batch size', c.batch], ['Max sequence', c.seq], ...(c.method === 'LoRA' ? [['LoRA rank', c.rank]] : []), ['Schedule', `${c.sched}, warmup ${c.warmup}`]];
    return [...r, ['Checkpoints kept', c.ckpt], ['Early stopping', c.early ? 'On' : 'Off'], ['Automatic recovery', c.restart ? 'On, up to 3' : 'Off']].map(([a, b]) => `<dt>${a}</dt><dd class="num">${esc(b)}</dd>`).join('');
  }
  function rJobLive(j) {
    if (!$('#k-p')) return;
    const S2 = { provisioning: ['mig', 'Starting'], running: ['run', 'Running'], recovering: ['mig', 'Recovering'], done: ['run', 'Finished'], stopped: ['err2', 'Stopped'] }[j.status];
    $('#jst').innerHTML = `<span class="status ${S2[0]}"><i></i>${S2[1]}</span>`;
    $('#k-p').textContent = Math.round(j.progress * 100) + '%'; $('#k-pb').style.width = j.progress * 100 + '%';
    $('#k-p2').textContent = `step ${fmt(Math.round(j.progress * j.totalSteps))} of ${fmt(j.totalSteps)}`;
    const rem = (1 - j.progress) * (j.hours - .12) + (j.status === 'provisioning' ? .12 * (1 - j.prov / 4) : 0);
    $('#k-r').textContent = j.status === 'done' || j.status === 'stopped' ? '–' : dur(Math.max(rem, 0));
    $('#k-r2').textContent = j.status === 'done' ? 'finished' : j.status === 'stopped' ? 'stopped by user' : j.status === 'provisioning' ? 'cluster starting' : 'estimated, real time';
    const last = j.loss.at(-1), lastV = [...j.loss].reverse().find(x => x[2] != null);
    $('#k-l').innerHTML = last ? `${fmt(last[1], 3)}<small>train</small>` : '–';
    $('#k-l2').innerHTML = lastV ? `<span class="muted">validation ${fmt(lastV[2], 3)}</span>${j.overfit && j.progress > .7 ? ' <span style="color:var(--warn)">· rising: fewer epochs may help</span>' : ''}` : '<span class="muted">waiting for the first step</span>';
    $('#k-rc').innerHTML = `${j.recovered}<small>${j.recovered === 1 ? 'time' : 'times'}</small>`;
    const live = ['provisioning', 'running', 'recovering'].includes(j.status);
    $('#b-fault').disabled = j.status !== 'running' || !j.cfg.restart || j.recovered >= 3; $('#b-stop').classList.toggle('hide', !live); $('#b-ev').classList.toggle('hide', j.status !== 'done');
    $('#spd').classList.toggle('hide', !live); $('#b-fault').classList.toggle('hide', !live);
    $$('[data-jt]').forEach(b => b.setAttribute('aria-selected', b.dataset.jt === jobTab));
    const T = $('#jtab');
    if (jobTab === 'metrics') T.innerHTML = lossChart(j) + (j.metrics ? `<div class="sec res2">${ic('check')}<span><b>Validation result: ${primary(j.metrics)}</b> on ${fmt(j.metrics.nVal)} held-out examples. <a href="#evaluate">See the full evaluation</a></span></div>` : '');
    else if (jobTab === 'ckpt') T.innerHTML = j.ckpts.length ? `<div class="tw"><table class="t"><thead><tr><th>Checkpoint</th><th class="r">Step</th><th class="r">Validation loss</th><th>Saved</th><th></th></tr></thead><tbody>${j.ckpts.map((k, i) => `<tr><td>${Math.round(k.at * 100)}%</td><td class="r num">${fmt(k.step)}</td><td class="r num">${k.loss.toFixed(3)}</td><td class="muted">${k.t}</td><td>${i === 0 ? '<span class="pill p-ind">Latest</span>' : ''}</td></tr>`).join('')}</tbody></table></div><p class="xs muted" style="padding:0 18px 14px;margin:10px 0 0">The newest ${j.cfg.ckpt} checkpoints are kept. Recovery resumes from the latest one.</p>` : '<p class="muted sm pad">The first checkpoint is saved at 10%.</p>';
    else if (jobTab === 'logs') { T.innerHTML = `<pre class="cmd logs" id="logs">${esc(j.logs.slice(-120).join('\n'))}</pre>`; const L = $('#logs'); L.scrollTop = L.scrollHeight; }
    else T.innerHTML = `<div class="cards">${Array.from({ length: Math.min(j.cards, 128) }, (_, i) => `<i class="${j.status === 'recovering' && i === 13 ? 'x' : j.status === 'running' ? 'm' : ''}" title="card ${i + 1}"></i>`).join('')}</div><p class="xs muted" style="padding:0 18px 14px;margin:0">${j.cards > 128 ? `Showing 128 of ${j.cards} cards. ` : ''}${j.status === 'running' ? 'All cards busy, about 92% utilization.' : j.status === 'recovering' ? 'One node failed; a spare node is taking over.' : 'Cards are released when the job ends, so billing stops.'}</p>`;
    const C = { ok: 'var(--ok)', warn: 'var(--warn)', err: 'var(--err)' };
    $('#ev').innerHTML = j.events.slice(0, 10).map(e => `<div class="ev"><time>${e.t}</time><div><b><span class="dot" style="background:${C[e.kind]}"></span>${esc(e.title)}</b><div class="muted xs" style="margin-top:2px">${esc(e.sub)}</div></div></div>`).join('');
  }
  function lossChart(j) {
    const W = 720, H = 250, P = 40, top = Math.max(j.lossStart * 1.08, .5), x = p => P + p * (W - P - 10), y = v => 10 + (top - v) / top * (H - P - 10);
    const tr = j.loss, va = j.loss.filter(l => l[2] != null);
    const ticks = [0, .25, .5, .75, 1].map(f => +(top * f).toFixed(2));
    return `<div class="legrow" style="padding:14px 18px 0;margin:0"><div><i style="background:var(--ind)"></i>Training loss</div><div><i style="background:var(--warn)"></i>Validation loss</div><span class="xs muted" style="margin-inline-start:auto">x-axis: share of training done</span></div>
    <div class="chart" style="padding:6px 14px 10px"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Training and validation loss">${ticks.map(v => `<line x1="${P}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${P - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--faint)">${v}</text>`).join('')}
      ${j.faults.map(p => `<rect x="${x(p) - 3}" y="10" width="6" height="${H - P - 10}" fill="var(--warnw)"/><text x="${x(p)}" y="24" text-anchor="middle" font-size="11" fill="var(--warn)" font-weight="600">node replaced</text>`).join('')}
      ${tr.length > 1 ? `<path d="${tr.map(([p, v], i) => (i ? 'L' : 'M') + x(p).toFixed(1) + ' ' + y(v).toFixed(1)).join('')}" fill="none" stroke="var(--ind)" stroke-width="2"/>` : `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="var(--faint)">The curves appear once training starts</text>`}
      ${va.length > 1 ? `<path d="${va.map(([p, , v], i) => (i ? 'L' : 'M') + x(p).toFixed(1) + ' ' + y(v).toFixed(1)).join('')}" fill="none" stroke="var(--warn)" stroke-width="2" stroke-dasharray="5 4"/>` : ''}
      ${va.map(([p, , v]) => `<circle cx="${x(p)}" cy="${y(v)}" r="3" fill="var(--warn)"/>`).join('')}
      ${[0, 25, 50, 75, 100].map((v, i) => `<text x="${P + i * (W - P - 10) / 4}" y="${H - 14}" text-anchor="${i === 4 ? 'end' : i === 0 ? 'start' : 'middle'}" font-size="11" fill="var(--faint)">${v}%</text>`).join('')}</svg></div>`;
  }

  /* =====================================================================
     5. EVALUATE + PLAYGROUND
     ===================================================================== */
  function rEvaluate() {
    if (!unlocked('evaluate')) { $('#v-evaluate').innerHTML = lockView('evaluate', 'Finish a fine-tuning job first. Each finished job is registered as a model version you can evaluate here.', 'train', 'Go to fine-tuning'); return; }
    const mv = st.models.find(x => x.id === st.evalSel) || st.models[0]; st.evalSel = mv.id;
    const j = st.jobs.find(x => x.id === mv.jobId), M = mv.metrics, base = mdById(mv.base);
    const f = j && fitFor(j);
    if (!st.evaluated) { st.evaluated = true; save(); sesMark('evaluate', 'done'); steps('evaluate'); }
    const delta = (a, b, pct) => { const d = a - b; return `<span class="dl ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : '−'}${pct ? fmt(Math.abs(d) * 100, 1) + ' pts' : fmt(Math.abs(d), 2)}</span>`; };
    const kpis = !M ? '' : M.kind === 'cls'
      ? `<div class="k"><div class="l">Accuracy</div><div class="v num">${pctf(M.acc)}</div><div class="d">${delta(M.acc, M.baseAcc, 1)} <span class="muted">vs. always guessing "${esc(Object.entries(M.per).sort((a, b) => b[1].n - a[1].n)[0][1].label)}"</span></div></div>
         <div class="k"><div class="l">Macro F1</div><div class="v num">${fmt(M.f1, 3)}</div><div class="d muted">average over ${M.labels.length} labels</div></div>
         ${M.auc != null ? `<div class="k"><div class="l">ROC AUC</div><div class="v num">${fmt(M.auc, 3)}</div><div class="d muted">0.5 = random, 1 = perfect</div></div>` : `<div class="k"><div class="l">Weakest label</div><div class="v num sm2">${esc([...M.per].filter(x => x.n).sort((a, b) => a.f1 - b.f1)[0]?.label || '–')}</div><div class="d muted">F1 ${fmt([...M.per].filter(x => x.n).sort((a, b) => a.f1 - b.f1)[0]?.f1 || 0, 2)}</div></div>`}
         <div class="k"><div class="l">Validation examples</div><div class="v num">${fmt(M.nVal)}</div><div class="d muted">never seen in training</div></div>`
      : `<div class="k"><div class="l">Answer overlap (token F1)</div><div class="v num">${fmt(M.f1, 2)}</div><div class="d">${delta(M.f1, M.baseF1)} <span class="muted">vs. base model ${fmt(M.baseF1, 2)}</span></div></div>
         <div class="k"><div class="l">Close to the reference</div><div class="v num">${pctf(M.exact)}</div><div class="d muted">answers with F1 above 0.8</div></div>
         ${M.pref != null ? `<div class="k"><div class="l">Preference accuracy</div><div class="v num">${pctf(M.pref)}</div><div class="d muted">closer to chosen than rejected</div></div>` : `<div class="k"><div class="l">Base model</div><div class="v num sm2">${esc(base.name)}</div><div class="d muted">${esc(j?.method || '')}</div></div>`}
         <div class="k"><div class="l">Validation examples</div><div class="v num">${fmt(M.nVal)}</div><div class="d muted">never seen in training</div></div>`;
    $('#v-evaluate').innerHTML = head('Evaluate and try the model', 'Measured on the validation split you held back, so the numbers show how the model does on new data.',
      `<label class="fld inl">Model version<select id="evsel">${st.models.map(x => `<option value="${x.id}" ${x.id === mv.id ? 'selected' : ''}>${esc(x.name)} · v${x.ver}</option>`).join('')}</select></label><button class="btn p" data-act="todeploy">${ic('bolt')}Deploy this version</button>`) + `
    <div class="jk">${kpis}</div>
    <div class="jm"><div class="main2">${!M ? '<div class="card pad muted">No metrics for this version.</div>' : M.kind === 'cls' ? clsDetail(M) : genDetail(M)}</div>
      <aside class="side sticky"><div class="card" id="play">${f ? playground(mv, f) : `<div class="pad"><h2 class="h2s">Playground</h2><p class="muted sm">The dataset rows for this version are no longer in this browser. Upload the dataset again to try the model.</p></div>`}</div>
        <div class="note">${ic('info')} <span><b>How this MVP measures:</b> a lightweight model trained in your browser on your own dataset stands in for the fine-tuned ${esc(base.name)}: naive Bayes for text classification, logistic regression for tables, and nearest-example retrieval for chat. Scores are real for that stand-in, computed on your validation split. The full service runs the real fine-tuned model on Ascend.</span></div></aside></div>`;
    $('#evsel').addEventListener('change', e => { st.evalSel = e.target.value; save(); rEvaluate(); });
    if (f) bindPlay(mv, f);
  }
  function clsDetail(M) {
    const L = M.labels.slice(0, 10), mx = Math.max(1, ...M.M.flat());
    const cm = `<div class="cm" style="grid-template-columns:minmax(90px,140px) repeat(${L.length},minmax(30px,1fr))"><span class="cmh xs muted">actual ↓ predicted →</span>${L.map(l => `<span class="cmh xs" title="${esc(l)}">${esc(l.length > 10 ? l.slice(0, 9) + '…' : l)}</span>`).join('')}
      ${L.map((a, i) => `<span class="cml xs" title="${esc(a)}">${esc(a)}</span>${L.map((b, k) => { const v = M.M[i][k]; return `<span class="cmc ${i === k ? 'd' : v ? 'x' : ''}" style="--a:${v / mx}" title="${esc(a)} → ${esc(b)}: ${v}">${v || ''}</span>`; }).join('')}`).join('')}</div>`;
    const w = M.weights ? M.weights.filter(([n]) => n !== '(bias)').sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8) : null, wm = w ? Math.max(...w.map(x => Math.abs(x[1]))) : 1;
    return `<div class="card"><div class="ch"><h2>Confusion matrix</h2><span class="sp"></span><span class="xs muted">diagonal = correct</span></div><div class="pad">${cm}${M.labels.length > 10 ? '<p class="xs muted">Showing the first 10 labels.</p>' : ''}</div></div>
      <div class="card mt"><div class="ch"><h2>Per label</h2></div><div class="tw"><table class="t"><thead><tr><th>Label</th><th class="r">Precision</th><th class="r">Recall</th><th class="r">F1</th><th class="r">Examples</th></tr></thead><tbody>${M.per.filter(x => x.n).map(x => `<tr><td>${esc(x.label)}</td><td class="r num">${fmt(x.p, 2)}</td><td class="r num">${fmt(x.r, 2)}</td><td class="r num"><b>${fmt(x.f1, 2)}</b></td><td class="r num">${x.n}</td></tr>`).join('')}</tbody></table></div></div>
      ${w ? `<div class="card mt"><div class="ch"><h2>What drives the prediction</h2><span class="sp"></span><span class="xs muted">toward "${esc(M.pos)}" · standardized weights</span></div><div class="pad wbars">${w.map(([n, v]) => `<div><span title="${esc(n)}">${esc(n)}</span><i><b class="${v > 0 ? 'pos' : 'neg'}" style="width:${Math.abs(v) / wm * 50}%;${v > 0 ? 'left:50%' : `right:50%`}"></b></i><em class="num">${v > 0 ? '+' : '−'}${fmt(Math.abs(v), 2)}</em></div>`).join('')}</div></div>` : ''}
      <div class="card mt"><div class="ch"><h2>Sample predictions</h2><span class="sp"></span><span class="xs muted">from the validation split</span></div><div class="tw"><table class="t wrap"><thead><tr><th>Input</th><th>Actual</th><th>Predicted</th></tr></thead><tbody>${M.samples.map(s => `<tr><td>${esc(String(s.in).slice(0, 140))}</td><td>${esc(s.y)}</td><td><span class="pill ${s.y === s.p ? 'p-ok' : 'p-err'}">${esc(s.p)}</span></td></tr>`).join('')}</tbody></table></div></div>`;
  }
  function genDetail(M) {
    return `<div class="card"><div class="ch"><h2>Side by side on validation questions</h2><span class="sp"></span><span class="xs muted">${M.samples.length} examples</span></div>
      ${M.samples.map(s => `<div class="cmp3"><div class="qq">${ic('chat')}<b>${esc(s.in)}</b></div><div class="g3"><div><span class="xs muted">Reference answer</span><p>${esc(s.y)}</p></div><div><span class="xs muted">Base model</span><p class="muted">${esc(A.GENERIC)}</p></div><div><span class="xs muted">Fine-tuned · F1 ${fmt(s.f1, 2)}</span><p>${esc(s.p)}</p></div></div></div>`).join('')}</div>`;
  }
  function playground(mv, f) {
    const fmt0 = mv.fmt, task = A.taskOf(fmt0);
    const head2 = `<div class="ch"><h2>Playground</h2><span class="sp"></span><span class="pill p-mut trunc" title="${esc(mv.name)} v${mv.ver}">v${mv.ver}</span></div>`;
    if (task === 'chat') return head2 + `<div class="chatbox" id="chat"><div class="msg sys xs muted">Ask something your dataset covers. Toggle the comparison to see what the base model would say.</div></div>
      <form id="pf" class="chatin"><input type="text" name="q" placeholder="Type a message" autocomplete="off" required><button class="btn p s">Send</button></form>
      <label class="sw sm pad2"><input type="checkbox" id="cmpb"><div><b>Compare with base model</b></div></label>`;
    if (task === 'textcls') { const ex = f.val[0]?.in || ''; return head2 + `<form id="pf" class="pad"><label class="fld">Text<textarea name="t" rows="4">${esc(ex)}</textarea></label><div class="rowb"><button class="btn p s">Predict</button><button type="button" class="btn s ghost" data-act="rnd">Random validation example</button></div></form><div id="pres" class="pad" style="padding-top:0"></div>`; }
    const d = dsById(mv.dsId), feats = d.map.features, rows = f.train;
    const field = k => { const vals = rows.map(r => r.x[k]).filter(v => v !== '' && v != null); const num = vals.length && vals.every(A.numeric); if (num) { const s = vals.map(Number).sort((a, b) => a - b); return `<label class="fld">${esc(k)}<input type="number" name="${esc(k)}" value="${s[s.length >> 1]}" step="any"></label>`; } const c = {}; vals.forEach(v => c[v] = (c[v] || 0) + 1); const opts = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 12); return `<label class="fld">${esc(k)}<select name="${esc(k)}">${opts.map(([v]) => `<option>${esc(v)}</option>`).join('')}</select></label>`; };
    return head2 + `<form id="pf" class="pad"><div class="two">${feats.map(field).join('')}</div><div class="rowb"><button class="btn p s">Predict</button><button type="button" class="btn s ghost" data-act="rnd">Random validation row</button></div></form><div id="pres" class="pad" style="padding-top:0"></div>`;
  }
  function probBars(pr, pos) { return `<div class="probs">${pr.slice(0, 5).map(([l, p], i) => `<div class="pb ${i ? '' : 'first'}"><span>${esc(l)}</span><i><b style="width:${p * 100}%;${pos && l === pos && p > .5 ? 'background:var(--err)' : ''}"></b></i><em class="num">${pctf(p)}</em></div>`).join('')}</div>`; }
  function bindPlay(mv, f) {
    const task = A.taskOf(mv.fmt), pf = $('#pf');
    const used = () => { st.usage.requests += 1; st.usage.hourly[new Date().getHours()] += 1; save(); };
    if (task === 'chat') {
      pf.addEventListener('submit', e => {
        e.preventDefault(); const q = pf.q.value.trim(); if (!q) return;
        const r = f.model.predict(q), low = r.sim < .35, cmp = $('#cmpb').checked;
        const ans = low ? 'I don\'t have enough examples about that in my training data. Try a question closer to the dataset, or add examples like it and fine-tune again.' : r.out;
        $('#chat').insertAdjacentHTML('beforeend', `<div class="msg u">${esc(q)}</div><div class="msg a">${esc(ans)}<span class="xs muted meta">${low ? 'low confidence' : `closest training example: similarity ${fmt(r.sim, 2)}`} · ${40 + Math.round(Math.random() * 60)} ms</span></div>${cmp ? `<div class="msg a base"><span class="xs muted">Base model</span>${esc(A.GENERIC)}</div>` : ''}`);
        const c = $('#chat'); c.scrollTop = c.scrollHeight; pf.q.value = ''; used();
      });
      return;
    }
    const run = () => {
      const fd = Object.fromEntries(new FormData(pf));
      const pr = task === 'textcls' ? f.model.predict(fd.t) : f.model.predict(fd);
      $('#pres').innerHTML = probBars(pr, f.metrics.pos) + `<p class="xs muted" style="margin:8px 0 0">${5 + Math.round(Math.random() * 20)} ms · the same call works through the API once deployed</p>`; used();
    };
    pf.addEventListener('submit', e => { e.preventDefault(); run(); });
    $('[data-act=rnd]', pf.parentElement)?.addEventListener('click', () => {
      const r = f.val[Math.floor(Math.random() * f.val.length)];
      if (task === 'textcls') pf.t.value = r.in; else Object.entries(r.x).forEach(([k, v]) => { const el = pf.elements[k]; if (el) el.value = v === '' ? el.value : v; });
      run(); $('#pres').insertAdjacentHTML('afterbegin', `<p class="xs" style="margin:0 0 8px">Actual value: <b>${esc(r.out)}</b></p>`);
    });
  }

  /* =====================================================================
     6. DEPLOY
     ===================================================================== */
  let codeTab = 'curl';
  function rDeploy() {
    if (!unlocked('deploy')) { $('#v-deploy').innerHTML = lockView('deploy', 'Finish a fine-tuning job first. Then deploy any version from the model registry.', 'train', 'Go to fine-tuning'); return; }
    const e = st.endpoint, mv = st.models.find(x => x.id === (e ? e.mvId : st.deploySel)) || st.models[0];
    const task = A.taskOf(mv.fmt), slugO = slug(st.org.name || 'org');
    const url = e ? e.url : `https://${slugO}.infer.ascend-ai-cloud.example/v1/${slug(mv.name)}`;
    const lat = { chat: [380, 920], textcls: [12, 28], tabular: [6, 14] }[task];
    if (!e) {
      $('#v-deploy').innerHTML = head('Deploy a model version', 'Turn a fine-tuned version into a secure HTTPS endpoint your applications can call.') + `
      <div class="two-col"><div class="card">
        <div class="sec"><div class="two"><label class="fld">Model version<select id="dsel">${st.models.map(x => `<option value="${x.id}" ${x.id === mv.id ? 'selected' : ''}>${esc(x.name)} · v${x.ver} · ${x.metrics ? primary(x.metrics) : ''}</option>`).join('')}</select></label>
          <label class="fld">Endpoint name<input type="text" id="dname" value="${esc(slug(mv.name))}" spellcheck="false"></label></div></div>
        <div class="sec"><h3>Instance</h3><div class="size three">${[[1, 'Light', task === 'chat' ? 'Low traffic, testing' : 'Most classifiers'], [2, 'Standard', 'Production traffic'], [4, 'High throughput', 'Peaks and batch jobs']].map(([n, l, s], i) => `<button class="sz ${i === (st.dInst ?? (task === 'chat' ? 1 : 0)) ? 'on' : ''}" data-inst="${i}"><span class="nm">${l}</span><span class="big num">${n}<small>card${n > 1 ? 's' : ''} per replica</small></span><span class="fit">${s}</span></button>`).join('')}</div></div>
        <div class="sec" style="display:grid;gap:14px"><h3 style="margin:0">Scaling and safety</h3>
          <label class="sw"><input type="checkbox" id="as" checked><div><b>Auto-scale</b><span>Add or remove replicas as traffic changes</span></div></label>
          <div class="two"><div class="fld">Minimum replicas<div class="seg" id="rmin">${[0, 1, 2].map(n => `<button data-rmin="${n}" class="${n === 1 ? 'on' : ''}">${n}${n === 0 ? ' (scale to zero)' : ''}</button>`).join('')}</div></div>
          <div class="fld">Maximum replicas<div class="seg" id="rmax">${[4, 8, 16].map(n => `<button data-rmax="${n}" class="${n === 8 ? 'on' : ''}">${n}</button>`).join('')}</div></div></div>
          ${task === 'chat' ? '<label class="sw"><input type="checkbox" id="safe" checked><div><b>Content safety filter</b><span>Block unsafe prompts and answers before they reach users</span></div></label>' : ''}
          <label class="sw"><input type="checkbox" id="logq"><div><b>Keep request logs for 30 days</b><span>Useful for audits and for building the next training set</span></div></label></div>
        <div class="sec foot"><span class="xs muted">A short load test runs before the endpoint goes live.</span><button class="btn p" data-act="publish">${ic('bolt')}Deploy</button></div></div>
        <aside class="card pad sum"><h2 class="h2s">Expected performance</h2><dl class="kv"><dt>p50 latency</dt><dd class="num">${lat[0]} ms</dd><dt>p95 latency</dt><dd class="num">${lat[1]} ms</dd><dt>Price</dt><dd class="num">CNY ${fmt(PRICE.per1kReq, 2)} / 1,000 requests</dd><dt>Region</dt><dd>${esc(st.org.region)}</dd></dl><div class="note">Simulated figures. ${task === 'chat' ? 'Chat latency is time to the full answer of about 120 tokens.' : 'Classifier latency is per request.'}</div></aside></div>`;
      $('#dsel').addEventListener('change', x => { st.deploySel = x.target.value; save(); rDeploy(); });
      return;
    }
    const keys = st.keys.filter(k => !k.revoked);
    const newer = st.models.find(x => x.at > mv.at);
    const body = task === 'chat' ? `{"model": "${slug(mv.name)}", "messages": [{"role": "user", "content": "How do I reset my password?"}]}` : task === 'textcls' ? `{"inputs": "my bill went up this month"}` : (() => { const fj = st.jobs.find(x => x.id === mv.jobId), x0 = fj && fitFor(fj)?.val[0]?.x; return JSON.stringify({ inputs: x0 ? Object.fromEntries(Object.entries(x0).map(([k, v]) => [k, A.numeric(v) ? Number(v) : v])) : {} }); })();
    const path = task === 'chat' ? '/chat/completions' : '/predict';
    const code = { curl: `curl ${url}${path} \\\n  -H "Authorization: Bearer $ASCEND_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${body}'`,
      python: task === 'chat' ? `from openai import OpenAI  # the endpoint is OpenAI-compatible\n\nclient = OpenAI(base_url="${url}", api_key=os.environ["ASCEND_API_KEY"])\nr = client.chat.completions.create(\n    model="${slug(mv.name)}",\n    messages=[{"role": "user", "content": "How do I reset my password?"}],\n)\nprint(r.choices[0].message.content)` : `import os, requests\n\nr = requests.post(\n    "${url}${path}",\n    headers={"Authorization": f"Bearer {os.environ['ASCEND_API_KEY']}"},\n    json=${body},\n)\nprint(r.json())`,
      js: `const r = await fetch("${url}${path}", {\n  method: "POST",\n  headers: { Authorization: \`Bearer \${process.env.ASCEND_API_KEY}\`, "Content-Type": "application/json" },\n  body: JSON.stringify(${body}),\n});\nconsole.log(await r.json());` };
    $('#v-deploy').innerHTML = head(esc(e.name), `${esc(mv.name)} · v${mv.ver} · ${e.inst} card${e.inst > 1 ? 's' : ''} per replica · ${e.auto ? `${e.min}–${e.max} replicas` : `${e.min} replicas`}`, '<span class="status run"><i></i>Live</span>') + `
    ${newer ? `<div class="ctx card">${ic('info')}<span>A newer version is ready: <b>${esc(newer.name)} v${newer.ver}</b> (${newer.metrics ? primary(newer.metrics) : ''}).</span><button class="btn s p" data-act="roll" data-mv="${newer.id}">Switch traffic to it</button></div>` : ''}
    <div class="two-col"><div>
      <div class="card"><div class="sec"><h3>Endpoint</h3><div class="end"><span class="ok-dot"></span><span class="mono" id="url">${esc(url)}</span><span style="margin-inline-start:auto"></span><button class="btn s" data-act="copy">Copy</button></div></div>
        <div class="sec"><div class="h3row"><h3>API keys</h3><button class="btn s" data-act="newkey">${ic('plus')}Create key</button></div>
          ${keys.length ? `<div class="tw"><table class="t"><thead><tr><th>Name</th><th>Key</th><th>Created</th><th></th></tr></thead><tbody>${keys.map(k => `<tr><td>${esc(k.name)}</td><td class="mono">${k.key.slice(0, 11)}…${k.key.slice(-4)}</td><td class="muted">${new Date(k.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</td><td class="r"><button class="btn s ghost" data-revoke="${k.id}">Revoke</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted sm" style="margin:0">No active keys. Create one to call the endpoint.</p>'}</div>
        <div class="sec"><div class="h3row"><h3>Call it from your code</h3><div class="seg sm" id="ctab">${[['curl', 'cURL'], ['python', 'Python'], ['js', 'JavaScript']].map(([k, l]) => `<button data-ctab="${k}" class="${codeTab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div><pre class="cmd">${esc(code[codeTab])}</pre></div>
        <div class="sec foot"><span class="xs muted">Deployed ${new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${e.safe ? ' · safety filter on' : ''}${e.logs ? ' · request logs kept 30 days' : ''}</span><button class="btn s ghost danger" data-act="undeploy">Delete endpoint</button></div></div>
    </div>
    <aside class="side"><div class="card pad"><h2 class="h2s">Traffic</h2><dl class="kv tight"><dt>Requests so far</dt><dd class="num">${fmt(st.usage.requests)}</dd><dt>Replicas now</dt><dd class="num">${Math.min(e.max, Math.max(e.min, Math.ceil(st.usage.requests / 40000)))}</dd><dt>p95 latency</dt><dd class="num">${lat[1]} ms</dd></dl>
      <div class="rowb"><button class="btn s" data-act="traffic" data-n="1000">Simulate 1,000 requests</button><button class="btn s" data-act="traffic" data-n="25000">Simulate 25,000</button></div></div>
      <div class="card"><div class="ch"><h2>Send a test request</h2><span class="sp"></span><span class="xs muted mono">POST ${path}</span></div><form class="pad" id="tf"><label class="fld">Request body (JSON)<textarea name="body" rows="5" class="mono" spellcheck="false">${esc(body)}</textarea></label>
        <label class="fld" style="margin-top:10px">API key<select name="key">${keys.map(k => `<option value="${k.id}">${esc(k.name)} (${k.key.slice(0, 11)}…)</option>`).join('')}<option value="">No key</option></select></label>
        <div class="rowb"><button class="btn p s">Send</button><a class="btn s ghost" href="#evaluate">Open the playground</a></div></form><div id="tres" class="pad" style="padding-top:0"></div></div></aside></div>`;
    $('#tf').addEventListener('submit', ev2 => {
      ev2.preventDefault();
      const fd = Object.fromEntries(new FormData(ev2.target)), out = (code, obj, ms) => { $('#tres').innerHTML = `<div class="h3row" style="margin:0 0 6px"><span class="pill ${code === 200 ? 'p-ok' : 'p-err'}">${code} ${code === 200 ? 'OK' : code === 401 ? 'Unauthorized' : 'Bad request'}</span><span class="xs muted num">${ms} ms</span></div><pre class="cmd">${esc(JSON.stringify(obj, null, 2))}</pre>`; };
      if (!fd.key) return out(401, { error: { code: 'invalid_api_key', message: 'Missing or revoked API key. Create a key above.' } }, 3);
      let q; try { q = JSON.parse(fd.body); } catch { return out(400, { error: { code: 'invalid_json', message: 'The request body is not valid JSON.' } }, 2); }
      const j = st.jobs.find(x => x.id === mv.jobId), f = j && fitFor(j);
      if (!f) return out(400, { error: { code: 'model_unavailable', message: 'Upload the dataset again to serve this version in the MVP.' } }, 2);
      st.usage.requests += 1; st.usage.hourly[new Date().getHours()] += 1; save();
      if (task === 'chat') {
        const msg = Array.isArray(q.messages) ? String(q.messages.filter(m => m.role === 'user').at(-1)?.content || '') : '';
        if (!msg) return out(400, { error: { code: 'invalid_request', message: 'Send "messages" with at least one user message.' } }, 2);
        const r = f.model.predict(msg), low = r.sim < .35;
        return out(200, { id: 'chatcmpl-' + uid(), object: 'chat.completion', model: slug(mv.name), choices: [{ index: 0, message: { role: 'assistant', content: low ? 'I don\'t have enough examples about that in my training data.' : r.out }, finish_reason: 'stop' }], usage: { prompt_tokens: A.ntok(msg), completion_tokens: A.ntok(r.out) } }, lat[0] + Math.round(Math.random() * 200));
      }
      if (task === 'textcls' && typeof q.inputs !== 'string') return out(400, { error: { code: 'invalid_request', message: '"inputs" must be a string of text.' } }, 2);
      if (task === 'tabular' && (typeof q.inputs !== 'object' || !q.inputs)) return out(400, { error: { code: 'invalid_request', message: '"inputs" must be an object of feature values.' } }, 2);
      const pr = f.model.predict(q.inputs);
      out(200, { model: slug(mv.name), version: mv.ver, prediction: pr[0][0], scores: Object.fromEntries(pr.slice(0, 5).map(([l, v]) => [l, +v.toFixed(4)])) }, lat[0] + Math.round(Math.random() * 8));
    });
  }

  /* =====================================================================
     7. MONITOR
     ===================================================================== */
  function rMonitor() {
    if (!unlocked('monitor')) { $('#v-monitor').innerHTML = lockView('monitor', 'No usage yet. Start a fine-tuning job first.', 'train', 'Go to fine-tuning'); return; }
    const c = cost(), b = st.budget, pct = Math.min(100, c.total / b * 100), e = st.endpoint;
    const alerts = [...st.usage.log, ...st.jobs.flatMap(j => j.events.filter(x => x.kind !== 'ok' || /finished|Registered/.test(x.title)).slice(0, 3))].slice(0, 9);
    const parts = [['Training', c.train, 'var(--ind)'], ['Storage', c.storage, 'color-mix(in srgb,var(--ind) 45%,var(--surface))'], ['Inference', c.infer, 'var(--ok)']];
    const W = 720, H = 56; let xx = 0;
    const hr = st.usage.hourly, hm = Math.max(1, ...hr), now = new Date().getHours();
    $('#v-monitor').innerHTML = head('Usage and billing', 'Training, storage and inference costs in one place, updated live.', '<button class="btn s" data-act="reset">Restart demo</button>') + `
    <div class="jk"><div class="k bill"><div class="l">Current bill</div><div class="v num">${money(c.total)}</div><div class="d muted">of a ${money(b)} monthly budget <button class="lnk" data-act="budget">change</button></div><div class="meter" style="margin-top:8px"><span style="width:${pct}%;${pct >= 80 ? 'background:var(--warn)' : ''}"></span></div></div>
      <div class="k"><div class="l">Card-hours used</div><div class="v num">${fmt(st.usage.cardHours, st.usage.cardHours < 10 ? 1 : 0)}</div><div class="d muted">${st.jobs.length} job${st.jobs.length === 1 ? '' : 's'}, ${doneJobs().length} finished</div></div>
      <div class="k"><div class="l">API requests</div><div class="v num">${fmt(st.usage.requests)}</div><div class="d muted">${e ? 'endpoint live' : 'no endpoint yet'}</div></div>
      <div class="k"><div class="l">Error rate</div><div class="v num">${st.usage.requests ? '0.02%' : '–'}</div><div class="d muted">${e ? 'all replicas healthy' : '–'}</div></div></div>
    <div class="jm"><div class="main2"><div class="card"><div class="ch"><h2>Cost breakdown</h2><span class="sp"></span><span class="xs muted">this month</span></div>
      <div style="padding:16px 18px"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cost breakdown">${c.total ? parts.map(([, v, col]) => { const w = v / c.total * W; const r = `<rect x="${xx}" y="6" width="${Math.max(0, w - 2)}" height="44" rx="4" fill="${col}"/>`; xx += w; return r; }).join('') : `<rect x="0" y="6" width="${W}" height="44" rx="4" fill="var(--canvas)"/>`}</svg>
      <div class="legrow">${parts.map(([l, v, col]) => `<div><i style="background:${col}"></i><span class="muted">${l}</span><b class="num">${money(v)}</b></div>`).join('')}</div></div>
      <div class="tw"><table class="t"><thead><tr><th>Job</th><th class="r">Cards</th><th class="r">Card-hours</th><th class="r">Cost</th></tr></thead><tbody>${st.jobs.map(j => `<tr data-job="${j.id}" class="click"><td>${esc(j.name)}</td><td class="r num">${j.cards}</td><td class="r num">${fmt(j.billed, j.billed < 10 ? 2 : 0)}</td><td class="r num">${money(j.billed * PRICE.cardHour * (1 + PRICE.storageRate))}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card mt"><div class="ch"><h2>API requests by hour</h2><span class="sp"></span><span class="xs muted">today</span></div><div class="hbars">${hr.map((v, i) => `<i class="${i === now ? 'now' : ''}" style="height:${Math.max(2, v / hm * 100)}%" title="${String(i).padStart(2, '0')}:00 · ${fmt(v)} requests"></i>`).join('')}</div><div class="hax xs muted"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div></div></div>
      <div class="side"><div class="card"><div class="ch"><h2>Alerts and events</h2></div><div class="evs">${alerts.length ? alerts.map(a => `<div class="ev"><time>${a.t}</time><div><b><span class="dot" style="background:${{ ok: 'var(--ok)', warn: 'var(--warn)', err: 'var(--err)' }[a.kind]}"></span>${esc(a.title)}</b><div class="muted xs" style="margin-top:2px">${esc(a.sub)}</div></div></div>`).join('') : '<p class="muted sm" style="padding:14px 18px;margin:0">No alerts yet.</p>'}</div></div>
      <div class="card pad"><h2 class="h2s">Rates (example)</h2><dl class="kv tight"><dt>Ascend card-hour</dt><dd class="num">CNY ${fmt(PRICE.cardHour, 1)}</dd><dt>Storage and transfer</dt><dd class="num">${PRICE.storageRate * 100}% of training</dd><dt>Inference</dt><dd class="num">CNY ${fmt(PRICE.per1kReq, 2)} / 1,000 requests</dd></dl></div>
      ${V.active() ? `<button class="btn p w" data-act="endses">End validation session</button>` : ''}</div></div>`;
  }

  /* =====================================================================
     shell
     ===================================================================== */
  const R = { signup: rSignup, data: rData, model: rModel, train: rTrain, evaluate: rEvaluate, deploy: rDeploy, monitor: rMonitor };
  const cur = () => R[location.hash.slice(1)] ? location.hash.slice(1) : (verified() ? 'data' : 'signup');
  function steps(v) {
    const i = ST.findIndex(s => s[0] === v);
    $('#steps').innerHTML = ST.map(([id, n, s], k) => { const d = doneStep(id), lk = !unlocked(id); return `<a href="#${id}" class="${d ? 'done' : ''} ${k === i ? 'on' : ''} ${lk ? 'lk' : ''}"><span class="n">${d ? ic('check') : k + 1}</span><span>${n}<span class="s">${s}</span></span></a>`; }).join('');
    $$('.rail a.n[data-v]').forEach(a => a.classList.toggle('lk', !unlocked(a.dataset.v)));
  }
  function chrome() {
    const n = st.org.name.trim(), ini = n ? n.replace(/^(pt|cv)\s+/i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() : '?';
    $('#av').textContent = ini; $('#wsav').textContent = ini;
    $('#wsn').textContent = n || 'No organization yet'; $('#wsr').textContent = n ? (verified() ? 'Verified · ' : 'Not verified · ') + st.org.region : 'Sign up to start';
    const bd = $('#b-data'); bd.textContent = st.datasets.length; bd.classList.toggle('hide', !st.datasets.length);
    const r = runningJob(), bt = $('#b-train'); bt.textContent = r ? Math.round(r.progress * 100) + '%' : doneJobs().length; bt.classList.toggle('hide', !st.jobs.length); bt.classList.toggle('live', !!r);
    const be = $('#b-dep'); be.textContent = 'Live'; be.classList.toggle('hide', !st.endpoint); be.classList.add('ok');
    steps(cur());
  }
  function show() {
    const v = cur();
    if (v !== 'data') draft = draft && location.hash === '#data' ? draft : null;
    $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
    $$('.rail a.n,.mnav a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
    const i = ST.findIndex(s => s[0] === v);
    $('#crumb').innerHTML = `${esc(st.org.name || 'Ascend AI Cloud')} / <b>${TITLE[v]}</b> <span class="stepno">step ${i + 1} of ${ST.length}</span>`;
    R[v](); chrome(); rSes(); window.scrollTo(0, 0);
    if (unlocked(v)) sesMark(v, 'enter');
    if (v === 'monitor' && unlocked(v)) sesMark('monitor', 'done');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act],[data-go],[data-use],[data-dsview],[data-dsdel],[data-sample],[data-sdl],[data-feat],[data-ht],[data-mdet],[data-msel],[data-meth],[data-size],[data-spd],[data-jt],[data-job],[data-inst],[data-rmin],[data-rmax],[data-ctab],[data-revoke]');
    if (!b || b.disabled || b.closest('dialog') && !b.dataset.act) return;
    const D = b.dataset, a = D.act;
    if (D.go) { location.hash = D.go; return; }
    if (D.use) { st.dsSel = D.use; st.cfg = null; if (!fits(curMd(), curDs())) st.modelSel = null; save(); sesMark('data', 'done'); toast(`${curDs().name} selected for training`); rData(); chrome(); }
    if (D.dsview) dsDetails(D.dsview);
    if (D.dsdel) { const d = dsById(D.dsdel); dlg(`<h2>Delete ${esc(d.name)}?</h2><p class="sm muted">The dataset is removed from this workspace. Jobs and model versions trained on it keep their results, but you won't be able to try them in the playground.</p><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Keep it</button><button class="btn p danger" value="ok">Delete</button></div>`, () => { st.datasets = st.datasets.filter(x => x.id !== d.id); dropRows(d.id); if (st.dsSel === d.id) st.dsSel = null; save(); toast('Dataset deleted'); rData(); chrome(); }); }
    if (D.sample) { const s = A.SAMPLES.find(x => x.id === D.sample), txt = s.make(); const p = A.parseText(txt, s.file, txt.length); openDraft(p, 'sample'); }
    if (D.sdl) { const s = A.SAMPLES.find(x => x.id === D.sdl); download(s.file, s.make(), s.file.endsWith('.csv') ? 'text/csv' : 'application/jsonl'); toast(`${s.file} downloaded. Now drop it into the upload area`); }
    if (D.feat) { const f = D.feat, m = draft.map; m.features = m.features.includes(f) ? m.features.filter(x => x !== f) : [...m.features, f]; rebuildDraft(); rDraft(); }
    if (D.ht) { hubTask = D.ht; rModel(); }
    if (D.mdet) modelDetails(D.mdet);
    if (D.msel) selModel(D.msel);
    if (D.meth) { const c = cfgNow(), m = curMd(); c.method = D.meth; c.lr = D.meth === 'LoRA' ? '1e-4' : D.meth === 'DPO' ? '5e-6' : m.task === 'chat' ? '1e-5' : '3e-5'; c.size = Math.max(c.size, A.recSize(m, D.meth)); save(); rTrain(); }
    if (D.size && cur() === 'train') { cfgNow().size = +D.size; save(); rTrain(); }
    if (D.spd) { speed = +D.spd; $$('#spd button').forEach(x => x.classList.toggle('on', x === b)); }
    if (D.jt) { jobTab = D.jt; const j = st.jobs.find(x => x.id === st.jobOpen); if (j) rJobLive(j); }
    if (D.job) { st.jobOpen = D.job; save(); if (cur() !== 'train') location.hash = 'train'; else rTrain(); }
    if (D.inst) { st.dInst = +D.inst; $$('[data-inst]').forEach(x => x.classList.toggle('on', x === b)); }
    if (D.rmin || D.rmax) { b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
    if (D.ctab) { codeTab = D.ctab; rDeploy(); }
    if (D.revoke) { const k = st.keys.find(x => x.id === D.revoke); k.revoked = Date.now(); save(); toast(`Key "${k.name}" revoked. Calls with it now fail`); rDeploy(); }
    if (!a) return;
    if (a === 'vemail') {
      const em = st.org.email, ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em);
      if (!st.org.name || !ok) { const p = $('#o-err'); p.textContent = !st.org.name ? 'Enter the organization name first.' : 'Enter a valid work email first.'; p.classList.remove('hide'); return; }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      dlg(`<h2>Enter the verification code</h2><p class="sm muted">In the real service the code goes to <b>${esc(em)}</b>. In this MVP the code is <b class="mono">${code}</b></p><label class="fld">6-digit code<input type="text" name="code" inputmode="numeric" maxlength="6" required autocomplete="one-time-code"></label><p class="xs err hide" id="cerr">That code does not match.</p><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Verify</button></div>`,
        d => { if (d.code.trim() !== code) { $('#cerr').classList.remove('hide'); return false; } st.ver.email = true; save(); toast('Email verified'); afterVerify(); rSignup(); chrome(); });
    }
    if (a === 'venduse') dlg(`<h2>End-use statement</h2><div class="note" style="margin-bottom:12px">Our organization declares that the clusters and resulting models will not be used for weapons development, unlawful mass surveillance, or any other purpose prohibited by export regulations or local law. We agree to be audited on request.</div><label class="fld">Name of the responsible officer<input type="text" name="who" required></label><label class="sw" style="margin-top:12px"><input type="checkbox" name="agree" required><div><b>I agree</b><span>on behalf of the organization</span></div></label><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Sign</button></div>`,
      d => { st.ver.enduse = true; st.ver.enduseBy = d.who; save(); toast('Statement signed'); afterVerify(); rSignup(); chrome(); });
    if (a === 'vpay') dlg(`<h2>Payment method</h2><fieldset class="rate col"><legend>Choose a method</legend><label><input type="radio" name="pay" value="Prepaid credit, CNY 20,000" required><span>Prepaid credit</span></label><label><input type="radio" name="pay" value="Corporate contract, monthly invoice"><span>Corporate contract, monthly invoice</span></label></fieldset><p class="xs muted">No real payment is taken in this MVP.</p><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Save</button></div>`,
      d => { st.ver.pay = d.pay; save(); toast('Payment method saved'); afterVerify(); rSignup(); chrome(); });
    if (a === 'dcancel') { draft = null; rData(); }
    if (a === 'mask') { draft.masked = true; rebuildDraft(); rDraft(); toast('Personal data masked in this dataset'); }
    if (a === 'dsave') saveDraft();
    if (a === 'cfgreset') { st.cfg = null; save(); rTrain(); toast('Recommended settings restored'); }
    if (a === 'start') startJob();
    if (a === 'jobsback') { st.jobOpen = null; save(); rTrain(); }
    if (a === 'fault') { const j = runningJob(); if (!j || j.status !== 'running') return; j.status = 'recovering'; j.rec = 0; j.recovered++; j.faults.push(j.progress); ev(j, 'warn', 'A node stopped responding', 'replaced from spare capacity'); lg(j, `ERROR node-${3 + j.recovered} heartbeat lost; replacing node and restoring checkpoint ${Math.round(j.ckpt * 100)}%`); save(); rJobLive(j); }
    if (a === 'stop') { const j = runningJob(); if (!j) return; dlg(`<h2>Stop this job?</h2><p class="sm muted">The latest checkpoint (${Math.round(j.ckpt * 100)}%) is kept, but the model is not registered. Billing stops right away.</p><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Keep training</button><button class="btn p" value="ok">Stop job</button></div>`, () => { j.status = 'stopped'; ev(j, 'warn', 'Stopped by user', `checkpoint at ${Math.round(j.ckpt * 100)}% kept`); lg(j, 'job stopped by user'); save(); stopLoop(); rTrain(); chrome(); }); }
    if (a === 'todeploy') { st.deploySel = st.evalSel; save(); location.hash = 'deploy'; }
    if (a === 'publish') {
      const mv = st.models.find(x => x.id === ($('#dsel')?.value || st.deploySel)) || st.models[0];
      const inst = [1, 2, 4][st.dInst ?? (A.taskOf(mv.fmt) === 'chat' ? 1 : 0)];
      st.endpoint = { name: $('#dname').value.trim() || slug(mv.name), mvId: mv.id, url: `https://${slug(st.org.name || 'org')}.infer.ascend-ai-cloud.example/v1/${slug($('#dname').value || mv.name)}`, inst, min: +($('#rmin .on')?.dataset.rmin ?? 1), max: +($('#rmax .on')?.dataset.rmax || 8), auto: $('#as').checked, safe: !!$('#safe')?.checked, logs: $('#logq').checked, at: Date.now() };
      if (!st.keys.some(k => !k.revoked)) st.keys.push({ id: uid('k-'), name: 'default', key: 'aac-live-' + uid() + uid() + uid(), at: Date.now() });
      st.usage.log.unshift({ t: clock(), kind: 'ok', title: 'Endpoint deployed', sub: `${mv.name} v${mv.ver}` });
      save(); sesMark('deploy', 'done'); toast('Endpoint is live. A default API key was created'); rDeploy(); chrome();
    }
    if (a === 'roll') { const mv = st.models.find(x => x.id === D.mv); st.endpoint.mvId = mv.id; st.usage.log.unshift({ t: clock(), kind: 'ok', title: 'Traffic switched', sub: `${mv.name} v${mv.ver}, no downtime` }); save(); toast(`Now serving v${mv.ver}`); rDeploy(); }
    if (a === 'newkey') dlg(`<h2>Create an API key</h2><label class="fld">Key name<input type="text" name="name" required placeholder="e.g. production-backend"></label><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Create</button></div>`, d => {
      const k = { id: uid('k-'), name: d.name.trim(), key: 'aac-live-' + uid() + uid() + uid(), at: Date.now() }; st.keys.push(k); save(); rDeploy();
      setTimeout(() => dlg(`<h2>Copy your new key</h2><p class="sm muted">This is the only time the full key is shown. Store it in your secret manager.</p><div class="end"><span class="mono" id="nk">${k.key}</span><span style="margin-inline-start:auto"></span><button type="button" class="btn s" data-act="copykey">Copy</button></div><div class="dlgb"><button class="btn p" value="ok">Done</button></div>`), 50);
    });
    if (a === 'copykey') navigator.clipboard?.writeText($('#nk').textContent).then(() => toast('Key copied'), () => toast('Select the key and copy it manually'));
    if (a === 'copy') navigator.clipboard?.writeText($('#url').textContent).then(() => toast('Endpoint copied'), () => toast('Copy it manually from the endpoint box'));
    if (a === 'undeploy') dlg(`<h2>Delete this endpoint?</h2><p class="sm muted">Applications calling it will get errors. The model version stays in the registry, so you can deploy it again.</p><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Keep it</button><button class="btn p danger" value="ok">Delete endpoint</button></div>`, () => { st.endpoint = null; st.usage.log.unshift({ t: clock(), kind: 'warn', title: 'Endpoint deleted', sub: 'billing for inference stopped' }); save(); rDeploy(); chrome(); });
    if (a === 'traffic') { const n = +D.n, h = new Date().getHours(); st.usage.requests += n; for (let i = 0; i < 6; i++) st.usage.hourly[(h - i + 24) % 24] += Math.round(n * [.35, .22, .16, .12, .09, .06][i]); budgetAlert(); save(); toast(`${fmt(n)} requests added`); rDeploy(); }
    if (a === 'budget') dlg(`<h2>Monthly budget</h2><label class="fld">Limit (CNY)<input type="number" name="b" min="1000" step="1000" value="${st.budget}" required></label><p class="xs muted">You get alerts at 50%, 80% and 100%. Jobs that would go over the limit can't start.</p><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Save</button></div>`, d => { st.budget = Math.max(1000, +d.b || 20000); st.usage.log = st.usage.log.filter(x => !/budget/i.test(x.title)); budgetAlert(); save(); rMonitor(); });
    if (a === 'reset') dlg(`<h2>Restart the demo?</h2><p class="sm muted">Clears datasets, jobs, models and the endpoint in this browser. Validation sessions are kept.</p><div class="dlgb"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn p" value="ok">Restart</button></div>`, () => { stopLoop(); resetAll(); toast('Demo restarted'); location.hash = 'signup'; show(); });
    if (a === 'endses') endSession();
  });
  document.addEventListener('change', e => {
    const k = e.target.dataset?.cfg; if (!k || !st.cfg) return;
    const t = e.target; st.cfg[k] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? Math.max(+t.min || 0, Math.min(+t.max || 1e9, +t.value || 0)) : t.value.trim();
    save(); if (k !== 'name') rTrain();
  });
  $('#ws').addEventListener('click', () => location.hash = 'signup');
  $('#sesbar').addEventListener('click', e => { if (e.target.closest('#fbBtn')) feedback(); });
  $('#sesBtn').addEventListener('click', () => V.active() ? endSession() : startSession());
  $('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });

  window.addEventListener('hashchange', show);
  show();
  if (runningJob()) loop();
})();
