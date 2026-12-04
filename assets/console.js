/* Ascend AI Cloud MVP console: five-step customer journey with a simulated cluster.
   Training, recovery, inference and billing are simulated in the browser. */
(function () {
  const { $, $$, fmt, esc, uid, PRICE, SIZES, TEMPLATES, S, V, toast, logo } = window.AAC;
  $$('.logo').forEach(e => e.innerHTML = logo());

  let st = S.get();
  const save = () => S.save(st);
  const ST = [
    ['signup', 'Sign up', 'enterprise account'],
    ['cluster', 'Choose cluster', 'size and framework'],
    ['train', 'Train model', 'training or fine-tuning'],
    ['deploy', 'Deploy', 'model as an API'],
    ['monitor', 'Monitor', 'cost and performance']
  ];
  const tpl = () => TEMPLATES.find(t => t.id === st.cluster.template) || TEMPLATES[0];
  const size = () => SIZES[st.cluster.size];
  const verified = () => st.org.name && st.org.email && st.ver.email && st.ver.docs && st.ver.enduse && st.ver.pay;
  const unlocked = v => ({ signup: true, cluster: !!verified(), train: !!st.job, deploy: st.job?.status === 'done', monitor: !!st.job }[v]);
  const doneStep = v => ({ signup: !!verified(), cluster: !!st.job, train: st.job?.status === 'done', deploy: !!st.endpoint, monitor: false }[v]);
  const cost = () => {
    const train = st.usage.cardHours * PRICE.cardHour;
    const storage = train * PRICE.storageRate;
    const infer = st.usage.requests / 1000 * PRICE.per1kReq;
    return { train, storage, infer, total: train + storage + infer };
  };
  const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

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
    bar.innerHTML = `<span class="rec"></span><b>Validation session: ${esc(s.participant)}</b><span class="muted">${esc(s.company)}${s.role ? ', ' + esc(s.role) : ''}</span><span class="muted num">${min} min · ${n}/5 steps done</span><span class="sp"></span><button class="btn s" id="fbBtn">Log feedback for this step</button>`;
  }
  setInterval(() => { if (V.active()) rSes(); }, 15000);

  function dlg(html, onsubmit) {
    const d = $('#dlg');
    d.innerHTML = `<form method="dialog" class="dlgf">${html}</form>`;
    d.showModal();
    const f = $('form', d);
    f.addEventListener('submit', e => {
      if (e.submitter?.value === 'batal') return;
      const data = Object.fromEntries(new FormData(f));
      if (onsubmit(data) === false) e.preventDefault();
    });
  }
  function startSession() {
    dlg(`<h2>Start a validation session</h2>
      <p class="sm muted">One session per prospective customer (target: 10 sessions of 45 minutes). Time on each step is recorded automatically. Use a pseudonym, not personal data.</p>
      <label class="fld">Participant pseudonym<input type="text" name="participant" required placeholder="e.g. Participant 01"></label>
      <div class="two"><label class="fld">Organization type<input type="text" name="company" required placeholder="e.g. Mid-size bank"></label>
      <label class="fld">Role<input type="text" name="role" placeholder="e.g. Head of data"></label></div>
      <label class="fld">Segment<select name="segment"><option>Mid-size enterprise</option><option>Research lab or university</option><option>AI startup</option><option>Large enterprise</option></select></label>
      <div class="dlgb"><button class="btn" value="batal" formnovalidate>Cancel</button><button class="btn p" value="ok">Start session</button></div>`,
      d => { V.start(d); S.reset(); st = S.get(); toast('Session started. The console has been cleared for the participant'); location.hash = 'signup'; show(); });
  }
  function feedback() {
    const v = cur(), s = V.active(); if (!s) return;
    const k = s.steps[v] || {};
    dlg(`<h2>Feedback: ${ST.find(x => x[0] === v)[1]}</h2>
      <fieldset class="rate"><legend>How clear was this step for the participant?</legend>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="clarity" value="${n}" ${k.clarity == n ? 'checked' : ''} required><span>${n}</span></label>`).join('')}<span class="xs muted">1 = confusing, 5 = very clear</span></fieldset>
      <fieldset class="rate"><legend>Completed without help from the interviewer?</legend><label><input type="radio" name="unaided" value="yes" ${k.unaided === 'yes' ? 'checked' : ''} required><span>Yes</span></label><label><input type="radio" name="unaided" value="no" ${k.unaided === 'no' ? 'checked' : ''}><span>No</span></label></fieldset>
      <label class="fld">Notes (participant quotes, confusion, ideas)<textarea name="note" rows="3">${esc(k.note || '')}</textarea></label>
      <div class="dlgb"><button class="btn" value="batal" formnovalidate>Cancel</button><button class="btn p" value="ok">Save</button></div>`,
      d => { V.update(x => { const y = x.steps[v] || (x.steps[v] = { enter: Date.now(), done: null }); y.clarity = +d.clarity; y.unaided = d.unaided; y.note = d.note; }); toast('Feedback saved'); rSes(); });
  }
  function endSession() {
    const s = V.active(); if (!s) return;
    dlg(`<h2>End session: ${esc(s.participant)}</h2>
      <fieldset class="rate"><legend>Would the participant's organization pay per card-hour?</legend>${['Yes', 'Maybe', 'No'].map(o => `<label><input type="radio" name="wtp" value="${o}" required><span>${o}</span></label>`).join('')}</fieldset>
      <label class="fld">Fair price according to the participant (CNY per card-hour)<input type="number" name="price" min="0" step="0.1" placeholder="example price: ${fmt(PRICE.cardHour, 1)}"></label>
      <fieldset class="rate"><legend>Join the functional MVP pilot (March 2027)?</legend><label><input type="radio" name="pilot" value="yes" required><span>Yes</span></label><label><input type="radio" name="pilot" value="no"><span>No</span></label></fieldset>
      <label class="fld">Final notes<textarea name="notes" rows="3" placeholder="reasons, objections, requested features"></textarea></label>
      <div class="dlgb"><button class="btn" value="batal" formnovalidate>Cancel</button><button class="btn p" value="ok">Save and end</button></div>`,
      d => { V.update(x => { x.wtp = d.wtp; x.price = d.price; x.pilot = d.pilot; x.notes = d.notes; x.finished = Date.now(); }); V.stop(); rSes(); toast('Session saved to the validation dashboard'); setTimeout(() => location.href = 'validation.html', 900); });
  }

  /* ---------- views ---------- */
  const lockView = (v, need) => `<div class="empty card pad"><svg class="i"><use href="#i-lock"/></svg><h2>${ST.find(x => x[0] === v)[1]} is locked</h2><p class="muted">${need}</p><a class="btn p" href="#${{ cluster: 'signup', train: 'cluster', deploy: 'train', monitor: 'cluster' }[v]}">Go to the previous step</a></div>`;
  const head = (t, l, extra = '') => `<div class="hrow"><div><h1 class="t">${t}</h1><p class="lead">${l}</p></div><span class="sp"></span>${extra}</div>`;

  function rDaftar() {
    const o = st.org, w = st.ver;
    const chk = (k, b, s, act) => `<div class="chk"><span class="tick ${w[k] ? '' : 'w'}">${w[k] ? '<svg class="i"><use href="#i-check"/></svg>' : ''}</span><div><b>${b}</b><span>${s}</span></div>${act}</div>`;
    $('#v-signup').innerHTML = head('Sign up your organization', 'Your enterprise account is verified once, then your team can order clusters right away without waiting for sales.') + `
    <div class="two-col"><div class="card">
      <div class="sec"><h3>Organization details</h3>
        <div class="two"><label class="fld">Organization name<input type="text" id="o-name" value="${esc(o.name)}" placeholder="e.g. Sinar Data Ltd." autocomplete="organization"></label>
        <label class="fld">Industry<select id="o-ind">${['', 'Financial services', 'Manufacturing', 'Telecommunications', 'Healthcare', 'Education and research', 'Government', 'Retail and e-commerce', 'Other'].map(x => `<option ${x === o.industry ? 'selected' : ''} value="${x}">${x || 'Choose an industry'}</option>`).join('')}</select></label></div>
        <div class="two" style="margin-top:14px"><label class="fld">Work email<input type="email" id="o-email" value="${esc(o.email)}" placeholder="ai-team@company.com" autocomplete="email"></label>
        <label class="fld">Data region<select id="o-reg">${['China, Guiyang', 'China, Ulanqab', 'Southeast Asia (planned)'].map(x => `<option ${x === o.region ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <p class="xs err hide" id="o-err" style="margin:10px 0 0"></p></div>
      <div class="sec"><h3>Verification</h3>
        ${chk('email', 'Work email', w.email ? esc(o.email) : 'Send a verification code to your work email', w.email ? '<span class="pill p-ok">Done</span>' : '<button class="btn s" data-act="vemail">Send code</button>')}
        ${chk('docs', 'Company documents', w.docs ? esc(w.docsName || 'Document uploaded') : 'Articles of association or business license (PDF/JPG, never sent anywhere)', w.docs ? '<span class="pill p-ok">Done</span>' : '<label class="btn s">Upload<input type="file" id="docf" accept=".pdf,image/*" class="hide"></label>')}
        ${chk('enduse', 'End-use statement', 'Models will not be used for purposes prohibited by export rules or local law', w.enduse ? '<span class="pill p-ok">Done</span>' : '<button class="btn s" data-act="venduse">Read and sign</button>')}
        ${chk('pay', 'Payment method', w.pay || 'Corporate contract or prepaid credit', w.pay ? '<span class="pill p-ok">Done</span>' : '<button class="btn s" data-act="vpay">Set up</button>')}
      </div>
      <div class="sec foot"><span class="xs muted">${verified() ? 'Your account is ready.' : 'Complete the details and all four checks to continue.'}</span><button class="btn p" data-act="next1" ${verified() ? '' : 'disabled'}>Continue to choose a cluster</button></div></div>
      <aside class="card pad"><h2 class="h2s">What this step tests</h2><p class="sm muted">Will prospective enterprise customers complete verification and the end-use statement on their own, without help from sales?</p><div class="note">Assumption: self-service sign-up is enough to start a cluster trial. Metrics: share of participants who finish unaided, and time to finish.</div></aside>
    </div>`;
    ['o-name', 'o-ind', 'o-email', 'o-reg'].forEach(id => $('#' + id).addEventListener('change', e => {
      const k = { 'o-name': 'name', 'o-ind': 'industry', 'o-email': 'email', 'o-reg': 'region' }[id];
      st.org[k] = e.target.value.trim(); if (k === 'email') st.ver.email = false; save(); av(); rDaftar();
    }));
    $('#docf')?.addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; st.ver.docs = true; st.ver.docsName = f.name + ', checked ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); save(); toast('Document received (only the file name is kept)'); rDaftar(); });
  }

  function rKlaster() {
    if (!unlocked('cluster')) { $('#v-cluster').innerHTML = lockView('cluster', 'Finish signing up and verifying your organization first.'); return; }
    const c = st.cluster, z = size(), t = tpl();
    const hours = t.cardHours / z.cards, perDay = z.cards * 24 * PRICE.cardHour;
    const est = t.cardHours * PRICE.cardHour * (1 + PRICE.storageRate);
    const over = est > c.budget;
    const busy = !!st.job;
    $('#v-cluster').innerHTML = head('Choose a cluster size', 'Ready-to-use Ascend clusters with CANN, MindSpore and PyTorch support. Pay per card-hour.') + `
    <div class="two-col"><div class="card">
      <div class="sec"><h3>Workload to run</h3><div class="size two-s">${TEMPLATES.map(x => `<button class="sz ${x.id === c.template ? 'on' : ''}" data-tpl="${x.id}" ${busy ? 'disabled' : ''}><span class="nm">${x.name}</span><span class="fit">${x.kind}</span><span class="px num">~${fmt(x.cardHours)} card-hours</span></button>`).join('')}</div></div>
      <div class="sec"><h3>Cluster size</h3><div class="size">${SIZES.map((s, i) => `<button class="sz ${i === c.size ? 'on' : ''}" data-size="${i}" ${busy ? 'disabled' : ''}><span class="nm">${s.name}</span><span class="big num">${s.cards}<small>cards</small></span><span class="dots">${Array.from({ length: 32 }, (_, j) => `<i style="${j < Math.min(32, Math.ceil(s.cards / 12)) ? '' : 'opacity:.35'}"></i>`).join('')}</span><span class="fit">${s.fit}</span><span class="px num">CNY ${fmt(s.cards * 24 * PRICE.cardHour)} / day</span></button>`).join('')}</div></div>
      <div class="sec"><h3>Framework</h3><div class="seg" id="fw">${['MindSpore', 'PyTorch + torch_npu', 'Pangu fine-tune'].map(f => `<button class="${f === c.fw ? 'on' : ''}" data-fw="${f}" ${busy ? 'disabled' : ''}>${f}</button>`).join('')}</div></div>
      <div class="sec"><div class="two"><label class="fld">Dataset location<input type="text" id="c-ds" value="${esc(c.dataset)}" spellcheck="false" ${busy ? 'disabled' : ''}></label>
        <label class="fld">Monthly budget limit (CNY)<input type="number" id="c-bud" value="${c.budget}" min="1000" step="1000"></label></div></div>
    </div>
    <aside class="card pad sum"><h2 class="h2s">Cost estimate</h2>
      <div class="row"><span class="muted">${z.name} cluster, ${z.cards} cards</span><span class="num">CNY ${fmt(perDay)} / day</span></div>
      <div class="row"><span class="muted">${esc(t.name)}</span><span class="num">~${fmt(hours, 1)} hours</span></div>
      <div class="row"><span class="muted">Storage and transfer</span><span class="num">${PRICE.storageRate * 100}%</span></div>
      <div class="row tot"><span>Estimated job total</span><span class="num">CNY ${fmt(est)}</span></div>
      ${over ? `<div class="cmp warnb">Over the CNY ${fmt(c.budget)} budget limit. Raise the limit or pick a smaller job.</div>` : `<div class="cmp">Within the CNY ${fmt(c.budget)} budget limit</div>`}
      <dl class="kv"><dt>Ready in</dt><dd>about 10 minutes</dd><dt>Automatic recovery</dt><dd>On</dd><dt>Data location</dt><dd>${esc(st.org.region)}</dd></dl>
      ${busy ? `<a class="btn p w" href="#train">View the running job</a>` : `<button class="btn p w" data-act="create" ${over ? 'disabled' : ''}>Create cluster and start training</button>`}
      <p class="xs muted" style="margin:10px 0 0">Example price of CNY ${fmt(PRICE.cardHour, 1)} per card-hour for customer interviews, not an official price list.</p>
    </aside></div>`;
    $('#c-ds')?.addEventListener('change', e => { st.cluster.dataset = e.target.value.trim(); save(); });
    $('#c-bud').addEventListener('change', e => { st.cluster.budget = Math.max(1000, +e.target.value || 0); save(); rKlaster(); });
  }

  /* ---------- training simulation ---------- */
  let speed = 1, tickH = null;
  function lossAt(p, seed) { const r = Math.sin(seed * 9301 + p * 4000) * 0.5; return 2.1 * Math.exp(-p * 4.6) + 0.55 + r * 0.06 * (1 - p); }
  function ev(kind, title, sub) { st.job.events.unshift({ t: clock(), kind, title, sub }); }
  function createJob() {
    const z = size(), t = tpl();
    st.job = { id: 'train-' + uid(), template: t.id, cards: z.cards, fw: st.cluster.fw, cardHours: t.cardHours, hours: t.cardHours / z.cards, progress: 0, ckpt: 0, loss: [], status: 'provisioning', prov: 0, recovered: 0, events: [], started: Date.now() };
    ev('ok', 'Cluster ordered', `${z.cards} Ascend cards, ${st.cluster.fw}`);
    save(); sesMark('cluster', 'done'); location.hash = 'train'; loop();
  }
  function tick() {
    const j = st.job; if (!j || j.status === 'done' || j.status === 'stopped') { stopLoop(); return; }
    if (j.status === 'provisioning') {
      j.prov += 0.25 * speed;
      const msgs = [[1, 'Cards allocated', `${j.cards} cards in one cluster`], [2, 'Image verified', `${j.fw}, CANN installed`], [3, 'Dataset connected', st.cluster.dataset]];
      msgs.forEach(([at, a, b]) => { if (j.prov >= at && !j.events.some(e => e.title === a)) ev('ok', a, b); });
      if (j.prov >= 4) { j.status = 'running'; ev('ok', 'Training started', 'automatic checkpoint every 10%'); }
    } else if (j.status === 'recovering') {
      j.rec += 0.25 * speed;
      if (j.rec >= 3) { j.status = 'running'; j.progress = j.ckpt; j.loss = j.loss.filter(([p]) => p <= j.ckpt); ev('ok', 'Resumed from checkpoint', `back to ${Math.round(j.ckpt * 100)}%, no user action needed`); }
    } else if (j.status === 'running') {
      const dp = 0.25 * speed / 50;
      const np = Math.min(1, j.progress + dp);
      st.usage.cardHours += (np - j.progress) * j.cardHours;
      j.progress = np;
      j.loss.push([np, lossAt(np, j.cards)]);
      const ck = Math.floor(np * 10) / 10;
      if (ck > j.ckpt && ck < 1) { j.ckpt = ck; ev('ok', 'Checkpoint saved', `${Math.round(ck * 100)}% complete`); }
      if (np >= 1) { j.status = 'done'; j.finished = Date.now(); ev('ok', 'Training finished', `${fmt(j.hours, 1)} hours on ${j.cards} cards, ${j.recovered} automatic ${j.recovered === 1 ? 'recovery' : 'recoveries'}`); toast('Training finished. The model is ready to deploy'); sesMark('train', 'done'); budgetAlert(); }
      budgetAlert();
    }
    save();
    if (cur() === 'train') rLatihLive(); else if (cur() === 'monitor') rMonitor();
    steps(cur());
  }
  function budgetAlert() {
    const c = cost().total, b = st.cluster.budget, a = st.usage.log;
    [[0.5, '50% of budget used'], [0.8, '80% of budget used'], [1, 'Budget exceeded']].forEach(([r, m]) => { if (c >= b * r && !a.some(x => x.title === m)) a.unshift({ t: clock(), kind: r >= 1 ? 'err' : 'warn', title: m, sub: `CNY ${fmt(c)} of CNY ${fmt(b)}` }); });
  }
  const loop = () => { if (!tickH) tickH = setInterval(tick, 250); };
  const stopLoop = () => { clearInterval(tickH); tickH = null; };

  function rLatih() {
    if (!unlocked('train')) { $('#v-train').innerHTML = lockView('train', 'Create a cluster in step 2 to start training.'); return; }
    const j = st.job, t = TEMPLATES.find(x => x.id === j.template);
    $('#v-train').innerHTML = head(esc(t.name), `<span class="mono">${j.id}</span>, ${j.cards} Ascend cards, ${esc(j.fw)}`, `<span id="jst"></span>`) + `
    <div class="jk"><div class="k"><div class="l">Training progress</div><div class="v num" id="k-p"></div><div class="meter" style="margin-top:8px"><span id="k-pb"></span></div></div>
      <div class="k"><div class="l">Time remaining</div><div class="v num" id="k-r"></div><div class="d muted" id="k-r2"></div></div>
      <div class="k"><div class="l">Loss</div><div class="v num" id="k-l"></div><div class="d" id="k-l2"></div></div>
      <div class="k"><div class="l">Automatic recoveries</div><div class="v num" id="k-rc"></div><div class="d muted">resumed from checkpoint</div></div></div>
    <div class="ctl card"><div class="seg" id="spd"><button data-spd="1" class="${speed === 1 ? 'on' : ''}">Simulation speed 1×</button><button data-spd="4" class="${speed === 4 ? 'on' : ''}">4×</button></div>
      <span class="sp"></span><button class="btn s" data-act="fault" id="b-fault">Simulate a node failure</button><button class="btn s" data-act="stop" id="b-stop">Stop</button><a class="btn s p hide" id="b-dep" href="#deploy">Deploy the model</a><button class="btn s p hide" data-act="retrain" id="b-re">Start a new job</button></div>
    <div class="jm"><div class="card chart"><div class="ch"><h2>Training loss</h2><span class="sp"></span><span class="xs muted">1 simulated second ≈ ${fmt(j.hours / 50 * 60 * 4, 0)} real minutes</span></div><div style="padding:8px 14px 12px" id="loss"></div></div>
      <div class="card"><div class="ch"><h2>Events</h2></div><div id="ev" class="evs"></div></div></div>`;
    rLatihLive(); if (j.status !== 'done' && j.status !== 'stopped') loop();
  }
  function rLatihLive() {
    const j = st.job; if (!j || !$('#k-p')) return;
    const S2 = { provisioning: ['mig', 'Provisioning'], running: ['run', 'Running'], recovering: ['mig', 'Recovering'], done: ['run', 'Finished'], stopped: ['err2', 'Stopped'] }[j.status];
    $('#jst').innerHTML = `<span class="status ${S2[0]}"><i></i>${S2[1]}</span>`;
    $('#k-p').textContent = Math.round(j.progress * 100) + '%'; $('#k-pb').style.width = j.progress * 100 + '%';
    const rem = (1 - j.progress) * j.hours;
    $('#k-r').innerHTML = j.status === 'done' ? '0<small>h</small>' : `${fmt(rem, 1)}<small>h</small>`;
    $('#k-r2').textContent = j.status === 'done' ? 'job complete' : j.status === 'provisioning' ? 'cluster ready in about 10 minutes' : 'real time, not simulation time';
    const last = j.loss.at(-1);
    $('#k-l').textContent = last ? fmt(last[1], 2) : '–';
    $('#k-l2').innerHTML = last ? '<span style="color:var(--ok)">decreasing steadily</span>' : '<span class="muted">waiting for the first step</span>';
    $('#k-rc').innerHTML = `${j.recovered}<small>${j.recovered === 1 ? 'time' : 'times'}</small>`;
    const live = j.status === 'running' || j.status === 'provisioning' || j.status === 'recovering';
    $('#b-fault').disabled = j.status !== 'running'; $('#b-stop').classList.toggle('hide', !live); $('#b-dep').classList.toggle('hide', j.status !== 'done'); $('#b-re').classList.toggle('hide', j.status !== 'stopped');
    const W = 720, H = 230, P = 34, x = p => P + p * (W - P - 8), y = v => 8 + (2.9 - v) / (2.9 - .4) * (H - P - 8);
    const pts = j.loss;
    $('#loss').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Training loss curve">${[.5, 1, 1.5, 2, 2.5].map(v => `<line x1="${P}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${P - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--faint)">${String(v)}</text>`).join('')}
      ${(j.faults || []).map(p => `<rect x="${x(p) - 3}" y="8" width="6" height="${H - P - 8}" fill="var(--warnw)"/><text x="${x(p)}" y="22" text-anchor="middle" font-size="11" fill="var(--warn)" font-weight="600">recovered</text>`).join('')}
      ${pts.length > 1 ? `<path d="${pts.map(([p, v], i) => (i ? 'L' : 'M') + x(p).toFixed(1) + ' ' + y(v).toFixed(1)).join('')}" fill="none" stroke="var(--ind)" stroke-width="2"/><circle cx="${x(pts.at(-1)[0])}" cy="${y(pts.at(-1)[1])}" r="4" fill="var(--ind)" stroke="var(--surface)" stroke-width="2"/>` : `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="var(--faint)">The curve appears once training starts</text>`}
      ${[0, 25, 50, 75, 100].map((v, i) => `<text x="${P + i * (W - P - 8) / 4}" y="${H - 12}" text-anchor="${i === 4 ? 'end' : i === 0 ? 'start' : 'middle'}" font-size="11" fill="var(--faint)">${v}%</text>`).join('')}</svg>`;
    const C = { ok: 'var(--ok)', warn: 'var(--warn)', err: 'var(--err)' };
    $('#ev').innerHTML = j.events.slice(0, 9).map(e => `<div class="ev"><time>${e.t}</time><div><b><span class="dot" style="background:${C[e.kind]}"></span>${esc(e.title)}</b><div class="muted xs" style="margin-top:2px">${esc(e.sub)}</div></div></div>`).join('');
  }

  /* ---------- deploy and inference ---------- */
  function rDeploy() {
    if (!unlocked('deploy')) { $('#v-deploy').innerHTML = lockView('deploy', 'Wait for training in step 3 to finish, then the model can be deployed.'); return; }
    const e = st.endpoint, t = TEMPLATES.find(x => x.id === st.job.template);
    const slug = (st.org.name || 'organization').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'organization';
    const url = e ? e.url : `https://api.ascend-ai-cloud.example/v1/${slug}/${t.id}`;
    const r = e || { min: 2, max: 8, auto: true };
    const body = t.id === 'credit' ? `{"monthly_income": 18000, "term_months": 24, "debt_to_income": 35, "late_payments": 0}` : `{"text": "My bill went up this month even though I did not change plans"}`;
    $('#v-deploy').innerHTML = head('Deploy the model as an API', 'Your applications call the trained model through a secure, scalable endpoint.', e ? '<span class="status run"><i></i>Live</span>' : '') + `
    <div class="two-col"><div class="card">
      <div class="sec"><h3>Endpoint</h3><div class="end"><span class="ok-dot" style="${e ? '' : 'background:var(--line2)'}"></span><span class="mono" id="url">${esc(url)}</span><span class="sp" style="margin-inline-start:auto"></span><button class="btn s" data-act="copy">Copy</button></div>
        ${e ? `<div class="end" style="margin-top:8px"><span class="muted xs">Token</span><span class="mono" id="tok">${e.token.slice(0, 12)}••••••••</span><span class="sp" style="margin-inline-start:auto"></span><button class="btn s" data-act="reveal">Show</button></div>` : ''}</div>
      <div class="sec" style="display:grid;gap:14px"><h3 style="margin:0">Scaling</h3>
        <label class="sw"><input type="checkbox" id="as" ${r.auto ? 'checked' : ''} ${e ? 'disabled' : ''}><div><b>Auto-scale</b><span>Add or remove replicas as request volume changes.</span></div></label>
        <div class="two"><div class="fld">Minimum replicas<div class="seg" id="rmin">${[1, 2, 4].map(n => `<button data-rmin="${n}" class="${n === r.min ? 'on' : ''}" ${e ? 'disabled' : ''}>${n}</button>`).join('')}</div></div>
        <div class="fld">Maximum replicas<div class="seg" id="rmax">${[4, 8, 16].map(n => `<button data-rmax="${n}" class="${n === r.max ? 'on' : ''}" ${e ? 'disabled' : ''}>${n}</button>`).join('')}</div></div></div></div>
      <div class="sec"><h3>Example call</h3><div class="cmd"><span class="c"># ${t.id === 'credit' ? 'risk score for one loan application' : 'intent of one customer message'}</span>
curl -X POST ${esc(url)} \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '${esc(body)}'</div></div>
      <div class="sec foot"><span class="xs muted">${e ? 'The endpoint is live. Try a call in the panel on the right.' : 'An automatic load test runs before the endpoint opens.'}</span>${e ? '<a class="btn p" href="#monitor">View usage</a>' : '<button class="btn p" data-act="publish">Publish</button>'}</div></div>
      <aside class="card pad" id="play">${e ? playground(t) : `<h2 class="h2s">Load test before publishing</h2><dl class="kv"><dt>p95 latency</dt><dd class="num">84 ms</dd><dt>Throughput</dt><dd class="num">1,250 requests/s</dd><dt>Cost per 1,000 requests</dt><dd class="num">CNY ${fmt(PRICE.per1kReq, 2)}</dd></dl><div class="note">Simulated load-test results. Once published, you can call the model straight from this panel.</div>`}</aside>
    </div>`;
    if (e) bindPlay(t);
  }
  function playground(t) {
    const f = t.id === 'credit'
      ? `<div class="two"><label class="fld">Monthly income (CNY)<input type="number" name="inc" value="18000" min="0" step="1000"></label><label class="fld">Term (months)<input type="number" name="ten" value="24" min="3" max="120"></label></div>
         <div class="two" style="margin-top:10px"><label class="fld">Debt-to-income (%)<input type="number" name="dti" value="35" min="0" max="100"></label><label class="fld">Late payments<input type="number" name="late" value="0" min="0" max="20"></label></div>`
      : `<label class="fld">Customer message<textarea name="txt" rows="3">My bill went up this month even though I did not change plans</textarea></label>`;
    return `<h2 class="h2s">Try the model</h2><form id="pf" class="pf">${f}<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn p">Send request</button><button class="btn" type="button" data-act="traffic">Simulate 10,000 requests</button></div></form><div id="pres"></div><p class="xs muted" style="margin:12px 0 0">The model in this MVP is a simple rule for demonstration, not a genuinely trained model.</p>`;
  }
  function infer(t, d) {
    if (t.id === 'credit') {
      const z = -2.2 + (d.dti - 30) * 0.06 + d.late * 0.55 + (d.ten - 24) * 0.012 - Math.log10(Math.max(1000, d.inc) / 15000) * 1.1;
      const p = 1 / (1 + Math.exp(-z));
      return { label: p < .15 ? 'Low risk' : p < .35 ? 'Medium risk' : 'High risk', score: p, json: { default_probability: +p.toFixed(3), risk_band: p < .15 ? 'low' : p < .35 ? 'medium' : 'high' } };
    }
    const s = d.txt.toLowerCase();
    const R = [['Billing', /bill|charge|pay|cost|price|expensive|went up|refund/], ['Service outage', /outage|slow|down|error|cannot|can't|not working|disconnect/], ['Plan change', /plan|upgrade|downgrade|switch|change/], ['Cancellation', /cancel|close|terminate|quit|leave/]];
    const hits = R.map(([l, re]) => [l, (s.match(new RegExp(re.source, 'g')) || []).length]).sort((a, b) => b[1] - a[1]);
    const top = hits[0][1] ? hits[0][0] : 'Other', conf = hits[0][1] ? Math.min(.97, .62 + hits[0][1] * .12) : .41;
    return { label: top, score: conf, json: { intent: top, confidence: +conf.toFixed(2) } };
  }
  function bindPlay(t) {
    $('#pf').addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target)); ['inc', 'ten', 'dti', 'late'].forEach(k => { if (k in d) d[k] = +d[k]; });
      const r = infer(t, d), ms = 58 + Math.round(Math.random() * 40);
      st.usage.requests += 1; save();
      $('#pres').innerHTML = `<div class="res"><div class="rl"><b>${esc(r.label)}</b><span class="muted xs num">${ms} ms · 200 OK</span></div><div class="meter"><span style="width:${(r.score * 100).toFixed(0)}%;${t.id === 'credit' && r.score > .35 ? 'background:var(--err)' : ''}"></span></div><pre class="cmd" style="margin:10px 0 0">${esc(JSON.stringify(r.json, null, 2))}</pre></div>`;
      sesMark('deploy', 'done');
    });
  }

  /* ---------- monitor ---------- */
  function rMonitor() {
    if (!unlocked('monitor')) { $('#v-monitor').innerHTML = lockView('monitor', 'No usage yet. Create a cluster in step 2 first.'); return; }
    const c = cost(), b = st.cluster.budget, pct = Math.min(100, c.total / b * 100), j = st.job, e = st.endpoint;
    const alerts = [...st.usage.log, ...(j?.events || []).filter(x => x.kind !== 'ok' || /finished|published/i.test(x.title)).slice(0, 4)];
    const parts = [['Training', c.train, 'var(--ind)'], ['Storage', c.storage, 'color-mix(in srgb,var(--ind) 55%,var(--surface))'], ['Inference', c.infer, 'var(--ok)']];
    const W = 720, H = 64;
    let xx = 0;
    $('#v-monitor').innerHTML = head('Usage and billing', 'Cost and performance in one place, updated live from your jobs.', '<button class="btn s" data-act="reset">Restart demo</button>') + `
    <div class="jk"><div class="k bill"><div class="l">Current bill</div><div class="v num">CNY ${fmt(c.total)}</div><div class="d muted">of a CNY ${fmt(b)} limit</div><div class="meter" style="margin-top:8px"><span style="width:${pct}%;${pct >= 80 ? 'background:var(--warn)' : ''}"></span></div></div>
      <div class="k"><div class="l">Card-hours used</div><div class="v num">${fmt(st.usage.cardHours)}</div><div class="d muted">${j ? j.cards + ' cards, training ' + Math.round(j.progress * 100) + '% done' : '–'}</div></div>
      <div class="k"><div class="l">Automatic recoveries</div><div class="v num">${j?.recovered || 0}</div><div class="d muted">no user action needed</div></div>
      <div class="k"><div class="l">API requests</div><div class="v num">${fmt(st.usage.requests)}</div><div class="d muted">${e ? 'endpoint live, ' + e.min + '–' + e.max + ' replicas' : 'endpoint not published yet'}</div></div></div>
    <div class="jm"><div class="card"><div class="ch"><h2>Cost breakdown</h2><span class="sp"></span><span class="xs muted">CNY</span></div>
      <div style="padding:16px 18px"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cost breakdown">${parts.map(([l, v, col]) => { const w = c.total ? v / c.total * W : 0; const r = `<rect x="${xx}" y="10" width="${Math.max(0, w - 2)}" height="44" rx="4" fill="${col}"/>`; xx += w; return r; }).join('')}${c.total ? '' : `<rect x="0" y="10" width="${W}" height="44" rx="4" fill="var(--canvas)"/>`}</svg>
      <div class="legrow">${parts.map(([l, v, col]) => `<div><i style="background:${col}"></i><span class="muted">${l}</span><b class="num">CNY ${fmt(v)}</b></div>`).join('')}</div></div>
      <div class="sec" style="border-top:1px solid var(--line)"><h3>Rates (example)</h3><dl class="kv" style="margin:0"><dt>Ascend card-hour</dt><dd class="num">CNY ${fmt(PRICE.cardHour, 1)}</dd><dt>Storage and transfer</dt><dd class="num">${PRICE.storageRate * 100}% of training cost</dd><dt>Inference</dt><dd class="num">CNY ${fmt(PRICE.per1kReq, 2)} per 1,000 requests</dd></dl></div></div>
      <div class="card"><div class="ch"><h2>Alerts and events</h2></div><div class="evs">${alerts.length ? alerts.slice(0, 8).map(a => `<div class="ev"><time>${a.t}</time><div><b><span class="dot" style="background:${{ ok: 'var(--ok)', warn: 'var(--warn)', err: 'var(--err)' }[a.kind]}"></span>${esc(a.title)}</b><div class="muted xs" style="margin-top:2px">${esc(a.sub)}</div></div></div>`).join('') : '<p class="muted sm" style="padding:14px 18px;margin:0">No alerts yet.</p>'}</div>
      ${V.active() ? `<div class="sec"><button class="btn p w" data-act="endses">End validation session</button></div>` : ''}</div></div>`;
  }

  /* ---------- shell ---------- */
  const R = { signup: rDaftar, cluster: rKlaster, train: rLatih, deploy: rDeploy, monitor: rMonitor };
  const cur = () => R[location.hash.slice(1)] ? location.hash.slice(1) : 'signup';
  function steps(v) {
    const i = ST.findIndex(s => s[0] === v);
    $('#steps').innerHTML = ST.map(([id, n, s], k) => { const d = doneStep(id), lk = !unlocked(id); return `<a href="#${id}" class="${d ? 'done' : ''} ${k === i ? 'on' : ''} ${lk ? 'lk' : ''}"><span class="n">${d ? '<svg class="i" style="width:14px;height:14px;stroke-width:2.6"><use href="#i-check"/></svg>' : k + 1}</span><span>${n}<span class="s">${s}</span></span></a>`; }).join('');
    $$('.rail a.n[data-v]').forEach(a => a.classList.toggle('lk', !unlocked(a.dataset.v)));
  }
  function av() { const n = st.org.name.trim(); $('#av').textContent = n ? n.replace(/^(pt|cv)\s+/i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() : '?'; }
  function show() {
    const v = cur();
    $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
    $$('.rail a.n,.mnav a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
    const i = ST.findIndex(s => s[0] === v);
    $('#crumb').innerHTML = `Ascend AI Cloud / <b>${i + 1}. ${ST[i][1]}</b>`;
    R[v](); steps(v); av(); rSes(); window.scrollTo(0, 0);
    if (unlocked(v)) sesMark(v, 'enter');
    if (v === 'monitor' && unlocked(v)) sesMark('monitor', 'done');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act],[data-tpl],[data-size],[data-fw],[data-spd],[data-rmin],[data-rmax]'); if (!b || b.disabled) return;
    const a = b.dataset.act;
    if (b.dataset.tpl) { st.cluster.template = b.dataset.tpl; st.cluster.dataset = tpl().dataset; if (tpl().id === 'intent') st.cluster.fw = 'Pangu fine-tune'; save(); rKlaster(); }
    if (b.dataset.size) { st.cluster.size = +b.dataset.size; save(); rKlaster(); }
    if (b.dataset.fw) { st.cluster.fw = b.dataset.fw; save(); rKlaster(); }
    if (b.dataset.spd) { speed = +b.dataset.spd; $$('#spd button').forEach(x => x.classList.toggle('on', x === b)); }
    if (b.dataset.rmin || b.dataset.rmax) { b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
    if (a === 'vemail') {
      const em = st.org.email, ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em);
      if (!st.org.name || !ok) { const p = $('#o-err'); p.textContent = !st.org.name ? 'Enter the organization name first.' : 'Enter a valid work email first.'; p.classList.remove('hide'); return; }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      dlg(`<h2>Enter the verification code</h2><p class="sm muted">In the real service the code goes to <b>${esc(em)}</b>. In this MVP the code is <b class="mono">${code}</b></p><label class="fld">6-digit code<input type="text" name="code" inputmode="numeric" maxlength="6" required autocomplete="one-time-code"></label><p class="xs err hide" id="cerr">That code does not match.</p><div class="dlgb"><button class="btn" value="batal" formnovalidate>Cancel</button><button class="btn p" value="ok">Verify</button></div>`,
        d => { if (d.code.trim() !== code) { $('#cerr').classList.remove('hide'); return false; } st.ver.email = true; save(); toast('Email verified'); rDaftar(); });
    }
    if (a === 'venduse') dlg(`<h2>End-use statement</h2><div class="note" style="margin-bottom:12px">Our organization declares that the clusters and resulting models will not be used for weapons development, unlawful mass surveillance, or any other purpose prohibited by export regulations or local law. We agree to be audited on request.</div><label class="fld">Name of the responsible officer<input type="text" name="who" required></label><label class="sw" style="margin-top:12px"><input type="checkbox" name="agree" required><div><b>I agree</b><span>on behalf of the organization</span></div></label><div class="dlgb"><button class="btn" value="batal" formnovalidate>Cancel</button><button class="btn p" value="ok">Sign</button></div>`,
      d => { st.ver.enduse = true; st.ver.enduseBy = d.who; save(); toast('Statement signed'); rDaftar(); });
    if (a === 'vpay') dlg(`<h2>Payment method</h2><fieldset class="rate col"><legend>Choose a method</legend><label><input type="radio" name="pay" value="Prepaid credit, CNY 20,000" required><span>Prepaid credit</span></label><label><input type="radio" name="pay" value="Corporate contract, monthly invoice"><span>Corporate contract, monthly invoice</span></label></fieldset><p class="xs muted">No real payment is taken in this MVP.</p><div class="dlgb"><button class="btn" value="batal" formnovalidate>Cancel</button><button class="btn p" value="ok">Save</button></div>`,
      d => { st.ver.pay = d.pay; save(); toast('Payment method saved'); rDaftar(); if (verified()) sesMark('signup', 'done'); });
    if (a === 'next1') { sesMark('signup', 'done'); location.hash = 'cluster'; }
    if (a === 'create') createJob();
    if (a === 'fault') { const j = st.job; j.status = 'recovering'; j.rec = 0; j.recovered++; (j.faults = j.faults || []).push(j.progress); ev('warn', 'A node stopped responding', 'replaced automatically from spare capacity'); save(); rLatihLive(); }
    if (a === 'stop') { if (!confirmStop()) return; }
    if (a === 'publish') {
      const t = TEMPLATES.find(x => x.id === st.job.template);
      st.endpoint = { url: $('#url').textContent, token: 'aac_live_' + uid() + uid(), min: +($('#rmin .on')?.dataset.rmin || 2), max: +($('#rmax .on')?.dataset.rmax || 8), auto: $('#as').checked, at: Date.now() };
      st.job.events.unshift({ t: clock(), kind: 'ok', title: 'Model published', sub: `${t.name}, ${st.endpoint.min}–${st.endpoint.max} replicas` });
      save(); toast('Endpoint is live. Try calling the model'); rDeploy(); steps('deploy');
    }
    if (a === 'copy') { navigator.clipboard?.writeText($('#url').textContent).then(() => toast('Endpoint copied'), () => toast('Copy it manually from the endpoint box')); }
    if (a === 'reveal') { $('#tok').textContent = st.endpoint.token; b.remove(); }
    if (a === 'traffic') { st.usage.requests += 10000; save(); budgetAlert(); save(); toast('10,000 requests added to usage'); }
    if (a === 'reset') { stopLoop(); S.reset(); st = S.get(); toast('Demo restarted'); location.hash = 'signup'; show(); }
    if (a === 'endses') endSession();
    if (a === 'retrain') { st.job = null; save(); location.hash = 'cluster'; }
  });
  function confirmStop() {
    dlg(`<h2>Stop training?</h2><p class="sm muted">The last checkpoint (${Math.round(st.job.ckpt * 100)}%) is kept. Billing stops right now.</p><div class="dlgb"><button class="btn" value="batal" formnovalidate>Keep training</button><button class="btn p" value="ok">Stop</button></div>`,
      () => { st.job.status = 'stopped'; st.job.events.unshift({ t: clock(), kind: 'warn', title: 'Training stopped by user', sub: `checkpoint at ${Math.round(st.job.ckpt * 100)}% kept` }); save(); stopLoop(); rLatih(); });
    return false;
  }
  $('#sesbar').addEventListener('click', e => { if (e.target.closest('#fbBtn')) feedback(); });
  $('#sesBtn').addEventListener('click', () => V.active() ? endSession() : startSession());
  $('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });

  window.addEventListener('hashchange', show);
  show();
  if (st.job && ['provisioning', 'running', 'recovering'].includes(st.job.status)) loop();
})();
