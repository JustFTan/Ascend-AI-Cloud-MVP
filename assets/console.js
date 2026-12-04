/* Ascend AI Cloud MVP console: five-step customer journey with a simulated cluster.
   Training, recovery, inference and billing are simulated in the browser. */
(function () {
  const { $, $$, fmt, esc, uid, PRICE, SIZES, TEMPLATES, S, V, toast, logo } = window.AAC;
  $$('.logo').forEach(e => e.innerHTML = logo());

  let st = S.get();
  const save = () => S.save(st);
  const ST = [
    ['daftar', 'Daftar', 'akun enterprise'],
    ['klaster', 'Pilih klaster', 'ukuran dan framework'],
    ['latih', 'Latih model', 'training atau fine-tune'],
    ['deploy', 'Deploy', 'model jadi API'],
    ['monitor', 'Monitor', 'biaya dan kinerja']
  ];
  const tpl = () => TEMPLATES.find(t => t.id === st.cluster.template) || TEMPLATES[0];
  const size = () => SIZES[st.cluster.size];
  const verified = () => st.org.name && st.org.email && st.ver.email && st.ver.docs && st.ver.enduse && st.ver.pay;
  const unlocked = v => ({ daftar: true, klaster: !!verified(), latih: !!st.job, deploy: st.job?.status === 'done', monitor: !!st.job }[v]);
  const doneStep = v => ({ daftar: !!verified(), klaster: !!st.job, latih: st.job?.status === 'done', deploy: !!st.endpoint, monitor: false }[v]);
  const cost = () => {
    const train = st.usage.cardHours * PRICE.cardHour;
    const storage = train * PRICE.storageRate;
    const infer = st.usage.requests / 1000 * PRICE.per1kReq;
    return { train, storage, infer, total: train + storage + infer };
  };
  const clock = () => new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');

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
    $('#sesBtn span').textContent = s ? 'Akhiri sesi' : 'Mulai sesi validasi';
    if (!s) { bar.classList.add('hide'); return; }
    const n = ST.filter(([v]) => s.steps[v]?.done).length;
    const min = Math.floor((Date.now() - s.started) / 60000);
    bar.classList.remove('hide');
    bar.innerHTML = `<span class="rec"></span><b>Sesi validasi: ${esc(s.participant)}</b><span class="muted">${esc(s.company)}${s.role ? ', ' + esc(s.role) : ''}</span><span class="muted num">${min} menit · ${n}/5 langkah selesai</span><span class="sp"></span><button class="btn s" id="fbBtn">Catat umpan balik langkah ini</button>`;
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
    dlg(`<h2>Mulai sesi validasi</h2>
      <p class="sm muted">Satu sesi untuk satu calon pelanggan (target: 10 sesi, 45 menit). Waktu tiap langkah tercatat otomatis. Pakai nama samaran, jangan data pribadi.</p>
      <label class="fld">Nama samaran peserta<input type="text" name="participant" required placeholder="mis. Peserta 01"></label>
      <div class="two"><label class="fld">Jenis organisasi<input type="text" name="company" required placeholder="mis. Bank menengah"></label>
      <label class="fld">Peran<input type="text" name="role" placeholder="mis. Kepala tim data"></label></div>
      <label class="fld">Segmen<select name="segment"><option>Enterprise menengah</option><option>Lab riset atau kampus</option><option>Startup AI</option><option>Enterprise besar</option></select></label>
      <div class="dlgb"><button class="btn" value="batal" formnovalidate>Batal</button><button class="btn p" value="ok">Mulai sesi</button></div>`,
      d => { V.start(d); S.reset(); st = S.get(); toast('Sesi dimulai, konsol dikosongkan untuk peserta'); location.hash = 'daftar'; show(); });
  }
  function feedback() {
    const v = cur(), s = V.active(); if (!s) return;
    const k = s.steps[v] || {};
    dlg(`<h2>Umpan balik: ${ST.find(x => x[0] === v)[1]}</h2>
      <fieldset class="rate"><legend>Seberapa jelas langkah ini bagi peserta?</legend>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="clarity" value="${n}" ${k.clarity == n ? 'checked' : ''} required><span>${n}</span></label>`).join('')}<span class="xs muted">1 = membingungkan, 5 = sangat jelas</span></fieldset>
      <fieldset class="rate"><legend>Selesai tanpa bantuan pewawancara?</legend><label><input type="radio" name="unaided" value="ya" ${k.unaided === 'ya' ? 'checked' : ''} required><span>Ya</span></label><label><input type="radio" name="unaided" value="tidak" ${k.unaided === 'tidak' ? 'checked' : ''}><span>Tidak</span></label></fieldset>
      <label class="fld">Catatan (kutipan peserta, kebingungan, ide)<textarea name="note" rows="3">${esc(k.note || '')}</textarea></label>
      <div class="dlgb"><button class="btn" value="batal" formnovalidate>Batal</button><button class="btn p" value="ok">Simpan</button></div>`,
      d => { V.update(x => { const y = x.steps[v] || (x.steps[v] = { enter: Date.now(), done: null }); y.clarity = +d.clarity; y.unaided = d.unaided; y.note = d.note; }); toast('Umpan balik tersimpan'); rSes(); });
  }
  function endSession() {
    const s = V.active(); if (!s) return;
    dlg(`<h2>Akhiri sesi: ${esc(s.participant)}</h2>
      <fieldset class="rate"><legend>Apakah organisasi peserta bersedia membayar per jam komputasi?</legend>${['Ya', 'Mungkin', 'Tidak'].map(o => `<label><input type="radio" name="wtp" value="${o}" required><span>${o}</span></label>`).join('')}</fieldset>
      <label class="fld">Harga wajar menurut peserta (CNY per kartu-jam)<input type="number" name="price" min="0" step="0.1" placeholder="harga contoh: ${fmt(PRICE.cardHour, 1)}"></label>
      <fieldset class="rate"><legend>Mau ikut pilot functional MVP (Maret 2027)?</legend><label><input type="radio" name="pilot" value="ya" required><span>Ya</span></label><label><input type="radio" name="pilot" value="tidak"><span>Tidak</span></label></fieldset>
      <label class="fld">Catatan akhir<textarea name="notes" rows="3" placeholder="alasan, keberatan, fitur yang diminta"></textarea></label>
      <div class="dlgb"><button class="btn" value="batal" formnovalidate>Batal</button><button class="btn p" value="ok">Simpan dan akhiri</button></div>`,
      d => { V.update(x => { x.wtp = d.wtp; x.price = d.price; x.pilot = d.pilot; x.notes = d.notes; x.finished = Date.now(); }); V.stop(); rSes(); toast('Sesi tersimpan di dashboard validasi'); setTimeout(() => location.href = 'validasi.html', 900); });
  }

  /* ---------- views ---------- */
  const lockView = (v, need) => `<div class="empty card pad"><svg class="i"><use href="#i-lock"/></svg><h2>${ST.find(x => x[0] === v)[1]} belum terbuka</h2><p class="muted">${need}</p><a class="btn p" href="#${{ klaster: 'daftar', latih: 'klaster', deploy: 'latih', monitor: 'klaster' }[v]}">Ke langkah sebelumnya</a></div>`;
  const head = (t, l, extra = '') => `<div class="hrow"><div><h1 class="t">${t}</h1><p class="lead">${l}</p></div><span class="sp"></span>${extra}</div>`;

  function rDaftar() {
    const o = st.org, w = st.ver;
    const chk = (k, b, s, act) => `<div class="chk"><span class="tick ${w[k] ? '' : 'w'}">${w[k] ? '<svg class="i"><use href="#i-check"/></svg>' : ''}</span><div><b>${b}</b><span>${s}</span></div>${act}</div>`;
    $('#v-daftar').innerHTML = head('Daftarkan organisasi Anda', 'Akun enterprise diverifikasi sekali, lalu tim Anda bisa langsung memesan klaster tanpa menunggu sales.') + `
    <div class="two-col"><div class="card">
      <div class="sec"><h3>Data organisasi</h3>
        <div class="two"><label class="fld">Nama organisasi<input type="text" id="o-name" value="${esc(o.name)}" placeholder="mis. PT Sinar Data" autocomplete="organization"></label>
        <label class="fld">Industri<select id="o-ind">${['', 'Layanan keuangan', 'Manufaktur', 'Telekomunikasi', 'Kesehatan', 'Pendidikan dan riset', 'Pemerintahan', 'Ritel dan e-commerce', 'Lainnya'].map(x => `<option ${x === o.industry ? 'selected' : ''} value="${x}">${x || 'Pilih industri'}</option>`).join('')}</select></label></div>
        <div class="two" style="margin-top:14px"><label class="fld">Email kerja<input type="email" id="o-email" value="${esc(o.email)}" placeholder="tim-ai@perusahaan.com" autocomplete="email"></label>
        <label class="fld">Region data<select id="o-reg">${['Tiongkok, Guiyang', 'Tiongkok, Ulanqab', 'Asia Tenggara (rencana)'].map(x => `<option ${x === o.region ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <p class="xs err hide" id="o-err" style="margin:10px 0 0"></p></div>
      <div class="sec"><h3>Verifikasi</h3>
        ${chk('email', 'Email kerja', w.email ? esc(o.email) : 'Kirim kode verifikasi ke email kerja', w.email ? '<span class="pill p-ok">Selesai</span>' : '<button class="btn s" data-act="vemail">Kirim kode</button>')}
        ${chk('docs', 'Dokumen organisasi', w.docs ? esc(w.docsName || 'Dokumen diunggah') : 'Akta atau izin usaha (PDF/JPG, tidak dikirim ke mana pun)', w.docs ? '<span class="pill p-ok">Selesai</span>' : '<label class="btn s">Unggah<input type="file" id="docf" accept=".pdf,image/*" class="hide"></label>')}
        ${chk('enduse', 'Pernyataan pemakaian akhir', 'Model tidak dipakai untuk tujuan yang dilarang regulasi ekspor dan hukum setempat', w.enduse ? '<span class="pill p-ok">Selesai</span>' : '<button class="btn s" data-act="venduse">Baca dan setujui</button>')}
        ${chk('pay', 'Metode pembayaran', w.pay || 'Kontrak korporat atau kredit prabayar', w.pay ? '<span class="pill p-ok">Selesai</span>' : '<button class="btn s" data-act="vpay">Atur</button>')}
      </div>
      <div class="sec foot"><span class="xs muted">${verified() ? 'Akun siap dipakai.' : 'Lengkapi data dan keempat verifikasi untuk lanjut.'}</span><button class="btn p" data-act="next1" ${verified() ? '' : 'disabled'}>Lanjut ke pilih klaster</button></div></div>
      <aside class="card pad"><h2 class="h2s">Yang diuji di langkah ini</h2><p class="sm muted">Apakah calon pelanggan enterprise mau menyelesaikan verifikasi dan pernyataan pemakaian akhir secara mandiri, tanpa bantuan sales?</p><div class="note">Asumsi: pendaftaran swalayan cukup untuk memulai trial klaster. Metrik: persentase peserta yang selesai tanpa bantuan, dan waktu penyelesaian.</div></aside>
    </div>`;
    ['o-name', 'o-ind', 'o-email', 'o-reg'].forEach(id => $('#' + id).addEventListener('change', e => {
      const k = { 'o-name': 'name', 'o-ind': 'industry', 'o-email': 'email', 'o-reg': 'region' }[id];
      st.org[k] = e.target.value.trim(); if (k === 'email') st.ver.email = false; save(); av(); rDaftar();
    }));
    $('#docf')?.addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; st.ver.docs = true; st.ver.docsName = f.name + ', diperiksa ' + new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }); save(); toast('Dokumen diterima (hanya disimpan namanya)'); rDaftar(); });
  }

  function rKlaster() {
    if (!unlocked('klaster')) { $('#v-klaster').innerHTML = lockView('klaster', 'Selesaikan pendaftaran dan verifikasi organisasi dulu.'); return; }
    const c = st.cluster, z = size(), t = tpl();
    const hours = t.cardHours / z.cards, perDay = z.cards * 24 * PRICE.cardHour;
    const est = t.cardHours * PRICE.cardHour * (1 + PRICE.storageRate);
    const over = est > c.budget;
    const busy = !!st.job;
    $('#v-klaster').innerHTML = head('Pilih ukuran klaster', 'Klaster Ascend siap pakai dengan CANN, MindSpore, dan dukungan PyTorch. Bayar per jam kartu.') + `
    <div class="two-col"><div class="card">
      <div class="sec"><h3>Pekerjaan yang ingin dijalankan</h3><div class="size two-s">${TEMPLATES.map(x => `<button class="sz ${x.id === c.template ? 'on' : ''}" data-tpl="${x.id}" ${busy ? 'disabled' : ''}><span class="nm">${x.name}</span><span class="fit">${x.kind}</span><span class="px num">± ${fmt(x.cardHours)} jam-kartu</span></button>`).join('')}</div></div>
      <div class="sec"><h3>Ukuran klaster</h3><div class="size">${SIZES.map((s, i) => `<button class="sz ${i === c.size ? 'on' : ''}" data-size="${i}" ${busy ? 'disabled' : ''}><span class="nm">${s.name}</span><span class="big num">${s.cards}<small>kartu</small></span><span class="dots">${Array.from({ length: 32 }, (_, j) => `<i style="${j < Math.min(32, Math.ceil(s.cards / 12)) ? '' : 'opacity:.35'}"></i>`).join('')}</span><span class="fit">${s.fit}</span><span class="px num">CNY ${fmt(s.cards * 24 * PRICE.cardHour)} / hari</span></button>`).join('')}</div></div>
      <div class="sec"><h3>Kerangka kerja</h3><div class="seg" id="fw">${['MindSpore', 'PyTorch + torch_npu', 'Fine-tune Pangu'].map(f => `<button class="${f === c.fw ? 'on' : ''}" data-fw="${f}" ${busy ? 'disabled' : ''}>${f}</button>`).join('')}</div></div>
      <div class="sec"><div class="two"><label class="fld">Lokasi dataset<input type="text" id="c-ds" value="${esc(c.dataset)}" spellcheck="false" ${busy ? 'disabled' : ''}></label>
        <label class="fld">Batas anggaran bulan ini (CNY)<input type="number" id="c-bud" value="${c.budget}" min="1000" step="1000"></label></div></div>
    </div>
    <aside class="card pad sum"><h2 class="h2s">Estimasi biaya</h2>
      <div class="row"><span class="muted">Klaster ${z.name.toLowerCase()}, ${z.cards} kartu</span><span class="num">CNY ${fmt(perDay)} / hari</span></div>
      <div class="row"><span class="muted">${esc(t.name)}</span><span class="num">± ${fmt(hours, 1)} jam</span></div>
      <div class="row"><span class="muted">Penyimpanan dan transfer</span><span class="num">${PRICE.storageRate * 100}%</span></div>
      <div class="row tot"><span>Perkiraan total pekerjaan</span><span class="num">CNY ${fmt(est)}</span></div>
      ${over ? `<div class="cmp warnb">Melebihi batas anggaran CNY ${fmt(c.budget)}. Naikkan batas atau pilih pekerjaan lebih kecil.</div>` : `<div class="cmp">Masih di bawah batas anggaran CNY ${fmt(c.budget)}</div>`}
      <dl class="kv"><dt>Siap dipakai</dt><dd>sekitar 10 menit</dd><dt>Pemulihan otomatis</dt><dd>Aktif</dd><dt>Lokasi data</dt><dd>${esc(st.org.region)}</dd></dl>
      ${busy ? `<a class="btn p w" href="#latih">Lihat pekerjaan berjalan</a>` : `<button class="btn p w" data-act="create" ${over ? 'disabled' : ''}>Buat klaster dan mulai training</button>`}
      <p class="xs muted" style="margin:10px 0 0">Harga contoh CNY ${fmt(PRICE.cardHour, 1)} per jam-kartu untuk wawancara pelanggan, bukan daftar harga resmi.</p>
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
    ev('ok', 'Klaster dipesan', `${z.cards} kartu Ascend, ${st.cluster.fw}`);
    save(); sesMark('klaster', 'done'); location.hash = 'latih'; loop();
  }
  function tick() {
    const j = st.job; if (!j || j.status === 'done' || j.status === 'stopped') { stopLoop(); return; }
    if (j.status === 'provisioning') {
      j.prov += 0.25 * speed;
      const msgs = [[1, 'Kartu dialokasikan', `${j.cards} kartu dalam satu klaster`], [2, 'Image diverifikasi', `${j.fw}, CANN terpasang`], [3, 'Dataset terhubung', st.cluster.dataset]];
      msgs.forEach(([at, a, b]) => { if (j.prov >= at && !j.events.some(e => e.title === a)) ev('ok', a, b); });
      if (j.prov >= 4) { j.status = 'running'; ev('ok', 'Training dimulai', 'checkpoint otomatis tiap 10%'); }
    } else if (j.status === 'recovering') {
      j.rec += 0.25 * speed;
      if (j.rec >= 3) { j.status = 'running'; j.progress = j.ckpt; j.loss = j.loss.filter(([p]) => p <= j.ckpt); ev('ok', 'Lanjut dari checkpoint', `kembali ke ${Math.round(j.ckpt * 100)}%, tanpa tindakan pengguna`); }
    } else if (j.status === 'running') {
      const dp = 0.25 * speed / 50;
      const np = Math.min(1, j.progress + dp);
      st.usage.cardHours += (np - j.progress) * j.cardHours;
      j.progress = np;
      j.loss.push([np, lossAt(np, j.cards)]);
      const ck = Math.floor(np * 10) / 10;
      if (ck > j.ckpt && ck < 1) { j.ckpt = ck; ev('ok', 'Checkpoint tersimpan', `${Math.round(ck * 100)}% selesai`); }
      if (np >= 1) { j.status = 'done'; j.finished = Date.now(); ev('ok', 'Training selesai', `${fmt(j.hours, 1)} jam di ${j.cards} kartu, ${j.recovered} pemulihan otomatis`); toast('Training selesai. Model siap di-deploy'); sesMark('latih', 'done'); budgetAlert(); }
      budgetAlert();
    }
    save();
    if (cur() === 'latih') rLatihLive(); else if (cur() === 'monitor') rMonitor();
    steps(cur());
  }
  function budgetAlert() {
    const c = cost().total, b = st.cluster.budget, a = st.usage.log;
    [[0.5, 'Anggaran terpakai 50%'], [0.8, 'Anggaran terpakai 80%'], [1, 'Anggaran terlampaui']].forEach(([r, m]) => { if (c >= b * r && !a.some(x => x.title === m)) a.unshift({ t: clock(), kind: r >= 1 ? 'err' : 'warn', title: m, sub: `CNY ${fmt(c)} dari CNY ${fmt(b)}` }); });
  }
  const loop = () => { if (!tickH) tickH = setInterval(tick, 250); };
  const stopLoop = () => { clearInterval(tickH); tickH = null; };

  function rLatih() {
    if (!unlocked('latih')) { $('#v-latih').innerHTML = lockView('latih', 'Buat klaster di langkah 2 untuk memulai training.'); return; }
    const j = st.job, t = TEMPLATES.find(x => x.id === j.template);
    $('#v-latih').innerHTML = head(esc(t.name), `<span class="mono">${j.id}</span>, ${j.cards} kartu Ascend, ${esc(j.fw)}`, `<span id="jst"></span>`) + `
    <div class="jk"><div class="k"><div class="l">Progres training</div><div class="v num" id="k-p"></div><div class="meter" style="margin-top:8px"><span id="k-pb"></span></div></div>
      <div class="k"><div class="l">Sisa waktu</div><div class="v num" id="k-r"></div><div class="d muted" id="k-r2"></div></div>
      <div class="k"><div class="l">Loss</div><div class="v num" id="k-l"></div><div class="d" id="k-l2"></div></div>
      <div class="k"><div class="l">Pemulihan otomatis</div><div class="v num" id="k-rc"></div><div class="d muted">lanjut dari checkpoint</div></div></div>
    <div class="ctl card"><div class="seg" id="spd"><button data-spd="1" class="${speed === 1 ? 'on' : ''}">Kecepatan simulasi 1×</button><button data-spd="4" class="${speed === 4 ? 'on' : ''}">4×</button></div>
      <span class="sp"></span><button class="btn s" data-act="fault" id="b-fault">Simulasikan gangguan node</button><button class="btn s" data-act="stop" id="b-stop">Hentikan</button><a class="btn s p hide" id="b-dep" href="#deploy">Deploy model</a><button class="btn s p hide" data-act="retrain" id="b-re">Mulai pekerjaan baru</button></div>
    <div class="jm"><div class="card chart"><div class="ch"><h2>Loss training</h2><span class="sp"></span><span class="xs muted">1 detik simulasi ≈ ${fmt(j.hours / 50 * 60 * 4, 0)} menit nyata</span></div><div style="padding:8px 14px 12px" id="loss"></div></div>
      <div class="card"><div class="ch"><h2>Peristiwa</h2></div><div id="ev" class="evs"></div></div></div>`;
    rLatihLive(); if (j.status !== 'done' && j.status !== 'stopped') loop();
  }
  function rLatihLive() {
    const j = st.job; if (!j || !$('#k-p')) return;
    const S2 = { provisioning: ['mig', 'Menyiapkan klaster'], running: ['run', 'Berjalan'], recovering: ['mig', 'Memulihkan'], done: ['run', 'Selesai'], stopped: ['err2', 'Dihentikan'] }[j.status];
    $('#jst').innerHTML = `<span class="status ${S2[0]}"><i></i>${S2[1]}</span>`;
    $('#k-p').textContent = Math.round(j.progress * 100) + '%'; $('#k-pb').style.width = j.progress * 100 + '%';
    const rem = (1 - j.progress) * j.hours;
    $('#k-r').innerHTML = j.status === 'done' ? '0<small>jam</small>' : `${fmt(rem, 1)}<small>jam</small>`;
    $('#k-r2').textContent = j.status === 'done' ? 'pekerjaan selesai' : j.status === 'provisioning' ? 'klaster siap sekitar 10 menit' : 'waktu nyata, bukan waktu simulasi';
    const last = j.loss.at(-1);
    $('#k-l').textContent = last ? fmt(last[1], 2) : '–';
    $('#k-l2').innerHTML = last ? '<span style="color:var(--ok)">menurun stabil</span>' : '<span class="muted">menunggu langkah pertama</span>';
    $('#k-rc').innerHTML = `${j.recovered}<small>kali</small>`;
    const live = j.status === 'running' || j.status === 'provisioning' || j.status === 'recovering';
    $('#b-fault').disabled = j.status !== 'running'; $('#b-stop').classList.toggle('hide', !live); $('#b-dep').classList.toggle('hide', j.status !== 'done'); $('#b-re').classList.toggle('hide', j.status !== 'stopped');
    const W = 720, H = 230, P = 34, x = p => P + p * (W - P - 8), y = v => 8 + (2.9 - v) / (2.9 - .4) * (H - P - 8);
    const pts = j.loss;
    $('#loss').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Kurva loss training">${[.5, 1, 1.5, 2, 2.5].map(v => `<line x1="${P}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${P - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--faint)">${String(v).replace('.', ',')}</text>`).join('')}
      ${(j.faults || []).map(p => `<rect x="${x(p) - 3}" y="8" width="6" height="${H - P - 8}" fill="var(--warnw)"/><text x="${x(p)}" y="22" text-anchor="middle" font-size="11" fill="var(--warn)" font-weight="600">pulih</text>`).join('')}
      ${pts.length > 1 ? `<path d="${pts.map(([p, v], i) => (i ? 'L' : 'M') + x(p).toFixed(1) + ' ' + y(v).toFixed(1)).join('')}" fill="none" stroke="var(--ind)" stroke-width="2"/><circle cx="${x(pts.at(-1)[0])}" cy="${y(pts.at(-1)[1])}" r="4" fill="var(--ind)" stroke="var(--surface)" stroke-width="2"/>` : `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="var(--faint)">Kurva muncul setelah training dimulai</text>`}
      ${[0, 25, 50, 75, 100].map((v, i) => `<text x="${P + i * (W - P - 8) / 4}" y="${H - 12}" text-anchor="${i === 4 ? 'end' : i === 0 ? 'start' : 'middle'}" font-size="11" fill="var(--faint)">${v}%</text>`).join('')}</svg>`;
    const C = { ok: 'var(--ok)', warn: 'var(--warn)', err: 'var(--err)' };
    $('#ev').innerHTML = j.events.slice(0, 9).map(e => `<div class="ev"><time>${e.t}</time><div><b><span class="dot" style="background:${C[e.kind]}"></span>${esc(e.title)}</b><div class="muted xs" style="margin-top:2px">${esc(e.sub)}</div></div></div>`).join('');
  }

  /* ---------- deploy and inference ---------- */
  function rDeploy() {
    if (!unlocked('deploy')) { $('#v-deploy').innerHTML = lockView('deploy', 'Tunggu training di langkah 3 selesai, lalu model bisa di-deploy.'); return; }
    const e = st.endpoint, t = TEMPLATES.find(x => x.id === st.job.template);
    const slug = (st.org.name || 'organisasi').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'organisasi';
    const url = e ? e.url : `https://api.ascend-ai-cloud.example/v1/${slug}/${t.id}`;
    const r = e || { min: 2, max: 8, auto: true };
    const body = t.id === 'kredit' ? `{"pendapatan_bulanan": 12500000, "tenor_bulan": 24, "rasio_cicilan": 35, "telat_bayar": 0}` : `{"teks": "Tagihan saya bulan ini naik padahal tidak ganti paket"}`;
    $('#v-deploy').innerHTML = head('Deploy model sebagai API', 'Model hasil training dipakai aplikasi Anda lewat endpoint yang aman dan bisa diskalakan.', e ? '<span class="status run"><i></i>Aktif</span>' : '') + `
    <div class="two-col"><div class="card">
      <div class="sec"><h3>Endpoint</h3><div class="end"><span class="ok-dot" style="${e ? '' : 'background:var(--line2)'}"></span><span class="mono" id="url">${esc(url)}</span><span class="sp" style="margin-inline-start:auto"></span><button class="btn s" data-act="copy">Salin</button></div>
        ${e ? `<div class="end" style="margin-top:8px"><span class="muted xs">Token</span><span class="mono" id="tok">${e.token.slice(0, 12)}••••••••</span><span class="sp" style="margin-inline-start:auto"></span><button class="btn s" data-act="reveal">Tampilkan</button></div>` : ''}</div>
      <div class="sec" style="display:grid;gap:14px"><h3 style="margin:0">Skala</h3>
        <label class="sw"><input type="checkbox" id="as" ${r.auto ? 'checked' : ''} ${e ? 'disabled' : ''}><div><b>Auto-scale</b><span>Tambah atau kurangi replika mengikuti jumlah permintaan.</span></div></label>
        <div class="two"><div class="fld">Replika minimum<div class="seg" id="rmin">${[1, 2, 4].map(n => `<button data-rmin="${n}" class="${n === r.min ? 'on' : ''}" ${e ? 'disabled' : ''}>${n}</button>`).join('')}</div></div>
        <div class="fld">Replika maksimum<div class="seg" id="rmax">${[4, 8, 16].map(n => `<button data-rmax="${n}" class="${n === r.max ? 'on' : ''}" ${e ? 'disabled' : ''}>${n}</button>`).join('')}</div></div></div></div>
      <div class="sec"><h3>Contoh pemanggilan</h3><div class="cmd"><span class="c"># ${t.id === 'kredit' ? 'skor risiko untuk satu pengajuan kredit' : 'klasifikasi niat satu pesan pelanggan'}</span>
curl -X POST ${esc(url)} \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '${esc(body)}'</div></div>
      <div class="sec foot"><span class="xs muted">${e ? 'Endpoint aktif. Coba panggil di panel kanan.' : 'Uji beban otomatis berjalan sebelum endpoint dibuka.'}</span>${e ? '<a class="btn p" href="#monitor">Lihat pemakaian</a>' : '<button class="btn p" data-act="publish">Publikasikan</button>'}</div></div>
      <aside class="card pad" id="play">${e ? playground(t) : `<h2 class="h2s">Uji beban sebelum publikasi</h2><dl class="kv"><dt>Latensi p95</dt><dd class="num">84 md</dd><dt>Throughput</dt><dd class="num">1.250 permintaan/dtk</dd><dt>Biaya per 1.000 permintaan</dt><dd class="num">CNY ${fmt(PRICE.per1kReq, 2)}</dd></dl><div class="note">Hasil uji beban simulasi. Setelah dipublikasikan, Anda bisa memanggil model langsung dari panel ini.</div>`}</aside>
    </div>`;
    if (e) bindPlay(t);
  }
  function playground(t) {
    const f = t.id === 'kredit'
      ? `<div class="two"><label class="fld">Pendapatan bulanan (Rp)<input type="number" name="inc" value="12500000" min="0" step="500000"></label><label class="fld">Tenor (bulan)<input type="number" name="ten" value="24" min="3" max="120"></label></div>
         <div class="two" style="margin-top:10px"><label class="fld">Rasio cicilan (%)<input type="number" name="dti" value="35" min="0" max="100"></label><label class="fld">Riwayat telat bayar<input type="number" name="late" value="0" min="0" max="20"></label></div>`
      : `<label class="fld">Pesan pelanggan<textarea name="txt" rows="3">Tagihan saya bulan ini naik padahal tidak ganti paket</textarea></label>`;
    return `<h2 class="h2s">Coba panggil model</h2><form id="pf" class="pf">${f}<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn p">Kirim permintaan</button><button class="btn" type="button" data-act="traffic">Simulasikan 10.000 permintaan</button></div></form><div id="pres"></div><p class="xs muted" style="margin:12px 0 0">Model di MVP ini adalah aturan sederhana untuk peragaan, bukan model hasil training sungguhan.</p>`;
  }
  function infer(t, d) {
    if (t.id === 'kredit') {
      const z = -2.2 + (d.dti - 30) * 0.06 + d.late * 0.55 + (d.ten - 24) * 0.012 - Math.log10(Math.max(1e6, d.inc) / 1e7) * 1.1;
      const p = 1 / (1 + Math.exp(-z));
      return { label: p < .15 ? 'Risiko rendah' : p < .35 ? 'Risiko sedang' : 'Risiko tinggi', score: p, json: { probabilitas_gagal_bayar: +p.toFixed(3), kategori: p < .15 ? 'rendah' : p < .35 ? 'sedang' : 'tinggi' } };
    }
    const s = d.txt.toLowerCase();
    const R = [['Tagihan', /tagih|bayar|biaya|mahal|naik|potong/], ['Gangguan layanan', /gangguan|lambat|putus|error|tidak bisa|mati/], ['Pindah paket', /paket|upgrade|ganti|pindah/], ['Berhenti berlangganan', /berhenti|tutup|batal|cabut/]];
    const hits = R.map(([l, re]) => [l, (s.match(new RegExp(re.source, 'g')) || []).length]).sort((a, b) => b[1] - a[1]);
    const top = hits[0][1] ? hits[0][0] : 'Lainnya', conf = hits[0][1] ? Math.min(.97, .62 + hits[0][1] * .12) : .41;
    return { label: top, score: conf, json: { niat: top, keyakinan: +conf.toFixed(2) } };
  }
  function bindPlay(t) {
    $('#pf').addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target)); ['inc', 'ten', 'dti', 'late'].forEach(k => { if (k in d) d[k] = +d[k]; });
      const r = infer(t, d), ms = 58 + Math.round(Math.random() * 40);
      st.usage.requests += 1; save();
      $('#pres').innerHTML = `<div class="res"><div class="rl"><b>${esc(r.label)}</b><span class="muted xs num">${ms} md · 200 OK</span></div><div class="meter"><span style="width:${(r.score * 100).toFixed(0)}%;${t.id === 'kredit' && r.score > .35 ? 'background:var(--err)' : ''}"></span></div><pre class="cmd" style="margin:10px 0 0">${esc(JSON.stringify(r.json, null, 2))}</pre></div>`;
      sesMark('deploy', 'done');
    });
  }

  /* ---------- monitor ---------- */
  function rMonitor() {
    if (!unlocked('monitor')) { $('#v-monitor').innerHTML = lockView('monitor', 'Belum ada pemakaian. Buat klaster di langkah 2 dulu.'); return; }
    const c = cost(), b = st.cluster.budget, pct = Math.min(100, c.total / b * 100), j = st.job, e = st.endpoint;
    const alerts = [...st.usage.log, ...(j?.events || []).filter(x => x.kind !== 'ok' || /selesai|dipublikasikan/.test(x.title)).slice(0, 4)];
    const parts = [['Training', c.train, 'var(--ind)'], ['Penyimpanan', c.storage, 'color-mix(in srgb,var(--ind) 55%,var(--surface))'], ['Inferensi', c.infer, 'var(--ok)']];
    const W = 720, H = 64;
    let xx = 0;
    $('#v-monitor').innerHTML = head('Pemakaian dan tagihan', 'Biaya dan kinerja terpantau di satu tempat, diperbarui langsung dari pekerjaan Anda.', '<button class="btn s" data-act="reset">Mulai ulang demo</button>') + `
    <div class="jk"><div class="k bill"><div class="l">Tagihan berjalan</div><div class="v num">CNY ${fmt(c.total)}</div><div class="d muted">dari batas CNY ${fmt(b)}</div><div class="meter" style="margin-top:8px"><span style="width:${pct}%;${pct >= 80 ? 'background:var(--warn)' : ''}"></span></div></div>
      <div class="k"><div class="l">Jam-kartu terpakai</div><div class="v num">${fmt(st.usage.cardHours)}</div><div class="d muted">${j ? j.cards + ' kartu, ' + Math.round(j.progress * 100) + '% training' : '–'}</div></div>
      <div class="k"><div class="l">Pemulihan otomatis</div><div class="v num">${j?.recovered || 0}<small>kali</small></div><div class="d muted">tanpa tindakan pengguna</div></div>
      <div class="k"><div class="l">Permintaan API</div><div class="v num">${fmt(st.usage.requests)}</div><div class="d muted">${e ? 'endpoint aktif, ' + e.min + '–' + e.max + ' replika' : 'endpoint belum dipublikasikan'}</div></div></div>
    <div class="jm"><div class="card"><div class="ch"><h2>Komposisi biaya</h2><span class="sp"></span><span class="xs muted">CNY</span></div>
      <div style="padding:16px 18px"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Komposisi biaya">${parts.map(([l, v, col]) => { const w = c.total ? v / c.total * W : 0; const r = `<rect x="${xx}" y="10" width="${Math.max(0, w - 2)}" height="44" rx="4" fill="${col}"/>`; xx += w; return r; }).join('')}${c.total ? '' : `<rect x="0" y="10" width="${W}" height="44" rx="4" fill="var(--canvas)"/>`}</svg>
      <div class="legrow">${parts.map(([l, v, col]) => `<div><i style="background:${col}"></i><span class="muted">${l}</span><b class="num">CNY ${fmt(v)}</b></div>`).join('')}</div></div>
      <div class="sec" style="border-top:1px solid var(--line)"><h3>Rincian tarif (contoh)</h3><dl class="kv" style="margin:0"><dt>Jam-kartu Ascend</dt><dd class="num">CNY ${fmt(PRICE.cardHour, 1)}</dd><dt>Penyimpanan dan transfer</dt><dd class="num">${PRICE.storageRate * 100}% dari biaya training</dd><dt>Inferensi</dt><dd class="num">CNY ${fmt(PRICE.per1kReq, 2)} per 1.000 permintaan</dd></dl></div></div>
      <div class="card"><div class="ch"><h2>Peringatan dan peristiwa</h2></div><div class="evs">${alerts.length ? alerts.slice(0, 8).map(a => `<div class="ev"><time>${a.t}</time><div><b><span class="dot" style="background:${{ ok: 'var(--ok)', warn: 'var(--warn)', err: 'var(--err)' }[a.kind]}"></span>${esc(a.title)}</b><div class="muted xs" style="margin-top:2px">${esc(a.sub)}</div></div></div>`).join('') : '<p class="muted sm" style="padding:14px 18px;margin:0">Belum ada peringatan.</p>'}</div>
      ${V.active() ? `<div class="sec"><button class="btn p w" data-act="endses">Akhiri sesi validasi</button></div>` : ''}</div></div>`;
  }

  /* ---------- shell ---------- */
  const R = { daftar: rDaftar, klaster: rKlaster, latih: rLatih, deploy: rDeploy, monitor: rMonitor };
  const cur = () => R[location.hash.slice(1)] ? location.hash.slice(1) : 'daftar';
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
    if (b.dataset.tpl) { st.cluster.template = b.dataset.tpl; st.cluster.dataset = tpl().dataset; if (tpl().id === 'intent') st.cluster.fw = 'Fine-tune Pangu'; save(); rKlaster(); }
    if (b.dataset.size) { st.cluster.size = +b.dataset.size; save(); rKlaster(); }
    if (b.dataset.fw) { st.cluster.fw = b.dataset.fw; save(); rKlaster(); }
    if (b.dataset.spd) { speed = +b.dataset.spd; $$('#spd button').forEach(x => x.classList.toggle('on', x === b)); }
    if (b.dataset.rmin || b.dataset.rmax) { b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
    if (a === 'vemail') {
      const em = st.org.email, ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em);
      if (!st.org.name || !ok) { const p = $('#o-err'); p.textContent = !st.org.name ? 'Isi nama organisasi dulu.' : 'Isi email kerja yang valid dulu.'; p.classList.remove('hide'); return; }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      dlg(`<h2>Masukkan kode verifikasi</h2><p class="sm muted">Di layanan sungguhan kode dikirim ke <b>${esc(em)}</b>. Di MVP ini kodenya: <b class="mono">${code}</b></p><label class="fld">Kode 6 digit<input type="text" name="code" inputmode="numeric" maxlength="6" required autocomplete="one-time-code"></label><p class="xs err hide" id="cerr">Kode tidak cocok.</p><div class="dlgb"><button class="btn" value="batal" formnovalidate>Batal</button><button class="btn p" value="ok">Verifikasi</button></div>`,
        d => { if (d.code.trim() !== code) { $('#cerr').classList.remove('hide'); return false; } st.ver.email = true; save(); toast('Email terverifikasi'); rDaftar(); });
    }
    if (a === 'venduse') dlg(`<h2>Pernyataan pemakaian akhir</h2><div class="note" style="margin-bottom:12px">Organisasi kami menyatakan bahwa klaster dan model yang dihasilkan tidak akan dipakai untuk pengembangan senjata, pengawasan massal yang melanggar hukum, atau tujuan lain yang dilarang regulasi ekspor dan hukum setempat. Kami bersedia diaudit bila diminta.</div><label class="fld">Nama penanggung jawab<input type="text" name="who" required></label><label class="sw" style="margin-top:12px"><input type="checkbox" name="agree" required><div><b>Saya setuju</b><span>atas nama organisasi</span></div></label><div class="dlgb"><button class="btn" value="batal" formnovalidate>Batal</button><button class="btn p" value="ok">Tanda tangani</button></div>`,
      d => { st.ver.enduse = true; st.ver.enduseBy = d.who; save(); toast('Pernyataan ditandatangani'); rDaftar(); });
    if (a === 'vpay') dlg(`<h2>Metode pembayaran</h2><fieldset class="rate col"><legend>Pilih metode</legend><label><input type="radio" name="pay" value="Kredit prabayar CNY 20.000" required><span>Kredit prabayar</span></label><label><input type="radio" name="pay" value="Kontrak korporat, tagihan bulanan"><span>Kontrak korporat, tagihan bulanan</span></label></fieldset><p class="xs muted">Tidak ada pembayaran sungguhan di MVP ini.</p><div class="dlgb"><button class="btn" value="batal" formnovalidate>Batal</button><button class="btn p" value="ok">Simpan</button></div>`,
      d => { st.ver.pay = d.pay; save(); toast('Metode pembayaran tersimpan'); rDaftar(); if (verified()) sesMark('daftar', 'done'); });
    if (a === 'next1') { sesMark('daftar', 'done'); location.hash = 'klaster'; }
    if (a === 'create') createJob();
    if (a === 'fault') { const j = st.job; j.status = 'recovering'; j.rec = 0; j.recovered++; (j.faults = j.faults || []).push(j.progress); ev('warn', 'Satu node tidak merespons', 'node diganti otomatis dari kapasitas cadangan'); save(); rLatihLive(); }
    if (a === 'stop') { if (!confirmStop()) return; }
    if (a === 'publish') {
      const t = TEMPLATES.find(x => x.id === st.job.template);
      st.endpoint = { url: $('#url').textContent, token: 'aac_live_' + uid() + uid(), min: +($('#rmin .on')?.dataset.rmin || 2), max: +($('#rmax .on')?.dataset.rmax || 8), auto: $('#as').checked, at: Date.now() };
      st.job.events.unshift({ t: clock(), kind: 'ok', title: 'Model dipublikasikan', sub: `${t.name}, ${st.endpoint.min}–${st.endpoint.max} replika` });
      save(); toast('Endpoint aktif. Coba panggil modelnya'); rDeploy(); steps('deploy');
    }
    if (a === 'copy') { navigator.clipboard?.writeText($('#url').textContent).then(() => toast('Endpoint disalin'), () => toast('Salin manual dari kotak endpoint')); }
    if (a === 'reveal') { $('#tok').textContent = st.endpoint.token; b.remove(); }
    if (a === 'traffic') { st.usage.requests += 10000; save(); budgetAlert(); save(); toast('10.000 permintaan tercatat di pemakaian'); }
    if (a === 'reset') { stopLoop(); S.reset(); st = S.get(); toast('Demo dimulai ulang'); location.hash = 'daftar'; show(); }
    if (a === 'endses') endSession();
    if (a === 'retrain') { st.job = null; save(); location.hash = 'klaster'; }
  });
  function confirmStop() {
    dlg(`<h2>Hentikan training?</h2><p class="sm muted">Checkpoint terakhir (${Math.round(st.job.ckpt * 100)}%) tetap tersimpan. Biaya berhenti dihitung saat ini juga.</p><div class="dlgb"><button class="btn" value="batal" formnovalidate>Lanjutkan training</button><button class="btn p" value="ok">Hentikan</button></div>`,
      () => { st.job.status = 'stopped'; st.job.events.unshift({ t: clock(), kind: 'warn', title: 'Training dihentikan pengguna', sub: `checkpoint ${Math.round(st.job.ckpt * 100)}% tersimpan` }); save(); stopLoop(); rLatih(); });
    return false;
  }
  $('#sesbar').addEventListener('click', e => { if (e.target.closest('#fbBtn')) feedback(); });
  $('#sesBtn').addEventListener('click', () => V.active() ? endSession() : startSession());
  $('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });

  window.addEventListener('hashchange', show);
  show();
  if (st.job && ['provisioning', 'running', 'recovering'].includes(st.job.status)) loop();
})();
