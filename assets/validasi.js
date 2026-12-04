/* validation dashboard: results of prototype test sessions with prospective customers */
(function () {
  const { $, $$, fmt, esc, V, PRICE, store, logo, toast, download, csv } = window.AAC;
  $$('.logo').forEach(e => e.innerHTML = logo(24));
  const STEPS = [['daftar', 'Daftar'], ['klaster', 'Pilih klaster'], ['latih', 'Latih model'], ['deploy', 'Deploy'], ['monitor', 'Monitor']];
  const TARGET = 10;
  const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  function sample() {
    const segs = ['Enterprise menengah', 'Lab riset atau kampus', 'Startup AI', 'Enterprise besar'];
    const orgs = ['Bank daerah', 'Universitas teknik', 'Startup analitik', 'Produsen otomotif', 'Perusahaan asuransi', 'Lab riset bahasa', 'Rumah sakit swasta', 'Startup visi komputer', 'Operator logistik', 'Perusahaan ritel'];
    const wtp = ['Ya', 'Mungkin', 'Ya', 'Tidak', 'Mungkin', 'Ya', 'Mungkin', 'Ya', 'Tidak', 'Mungkin'];
    const reach = [5, 5, 4, 2, 5, 5, 3, 5, 3, 4];
    const notes = ['Ingin kontrak tahunan dengan diskon', 'Perlu contoh migrasi dari PyTorch', 'Harga per jam masuk akal untuk eksperimen', 'Lebih suka klaster on-premise karena regulasi', 'Minta SLA tertulis untuk pemulihan', 'Butuh kuota kartu terjamin saat tenggat', 'Verifikasi dokumen terasa panjang', 'Tertarik ikut pilot bila ada pendampingan', 'Anggaran AI tahun ini sudah habis', 'Ingin integrasi dengan data di OBS'];
    const t0 = Date.UTC(2027, 0, 11, 2);
    return orgs.map((o, i) => {
      const start = t0 + i * 86400000;
      const steps = {}; let t = start;
      STEPS.forEach(([k], j) => { if (j < reach[i]) { const enter = t; t += (3 + ((i * 7 + j * 5) % 9)) * 60000; steps[k] = { enter, done: t, clarity: 3 + ((i + j) % 3), unaided: (i + j) % 4 ? 'ya' : 'tidak', note: '' }; } else if (j === reach[i]) steps[k] = { enter: t, done: null, clarity: 2, unaided: 'tidak', note: 'berhenti di langkah ini' }; });
      return { id: 'sim-' + i, participant: 'Peserta ' + String(i + 1).padStart(2, '0'), company: o, role: '', segment: segs[i % 4], started: start, steps, wtp: wtp[i], price: [7.5, 6, 8, '', 7, 9, 6.5, 8.3, '', 7][i], pilot: wtp[i] === 'Ya' ? 'ya' : 'tidak', notes: notes[i], finished: t + 5 * 60000, sim: true };
    });
  }

  function render() {
    const all = V.all(), done = all.filter(s => s.finished), simOn = all.some(s => s.sim), leads = V.leads();
    const n = done.length;
    const reach = STEPS.map(([k]) => done.filter(s => s.steps[k]?.done).length);
    const allFive = done.filter(s => STEPS.every(([k]) => s.steps[k]?.done)).length;
    const unaided5 = done.filter(s => STEPS.every(([k]) => s.steps[k]?.done) && STEPS.every(([k]) => s.steps[k]?.unaided !== 'tidak')).length;
    const yes = done.filter(s => s.wtp === 'Ya').length, maybe = done.filter(s => s.wtp === 'Mungkin').length;
    const prices = done.map(s => parseFloat(s.price)).filter(x => !isNaN(x) && x > 0);
    const pilotYes = done.filter(s => s.pilot === 'ya').length;
    const enough = n >= 5;
    const daftarUnaided = done.filter(s => s.steps.daftar?.done && s.steps.daftar?.unaided !== 'tidak').length;
    const verdict = (ok, bad) => !enough ? ['p-mut', 'Data belum cukup'] : ok ? ['p-ok', 'Terbukti'] : bad ? ['p-err', 'Tidak terbukti'] : ['p-warn', 'Perlu diuji lagi'];
    const A = [
      ['Pendaftaran swalayan cukup untuk memulai trial', `${n ? Math.round(daftarUnaided / n * 100) : 0}% peserta menyelesaikan daftar tanpa bantuan (ambang 70%)`, verdict(n && daftarUnaided / n >= .7, n && daftarUnaided / n < .4)],
      ['Enterprise memilih klaster di cloud daripada membangun sendiri', `${n ? Math.round(reach[1] / n * 100) : 0}% peserta memesan klaster (ambang 70%)`, verdict(n && reach[1] / n >= .7, n && reach[1] / n < .4)],
      ['Pelanggan bersedia membayar per jam kartu', `${yes} peserta menjawab Ya, ${maybe} Mungkin (ambang: minimal 3 Ya)`, verdict(yes >= 3, yes === 0)]
    ];
    const W = 720, rowH = 46, H = STEPS.length * rowH + 10, L = 130, maxv = Math.max(n, 1);
    $('#dash').innerHTML = `
    <div class="dhead"><div><h1>Dashboard validasi</h1><p class="muted">Hasil uji prototipe ke calon pelanggan enterprise. Target: ${TARGET} sesi pada Januari 2027, sebelum pilot functional MVP Maret 2027.</p></div>
      <div class="dact"><button class="btn s" data-a="exp" ${all.length ? '' : 'disabled'}>Ekspor sesi (CSV)</button><button class="btn s" data-a="expl" ${leads.length ? '' : 'disabled'}>Ekspor minat pilot (CSV)</button>${simOn ? '<button class="btn s" data-a="unsim">Hapus data contoh</button>' : '<button class="btn s" data-a="sim">Muat data contoh</button>'}</div></div>
    ${simOn ? '<div class="simnote"><b>Menampilkan data contoh (simulasi).</b> Angka ini bukan hasil wawancara sungguhan. Hapus data contoh sebelum mulai sesi nyata.</div>' : ''}
    ${!all.length ? `<div class="card pad emptyd"><h2>Belum ada sesi validasi</h2><p class="muted">Buka konsol, klik <b>Mulai sesi validasi</b>, lalu dampingi calon pelanggan menjalankan lima langkah. Hasilnya muncul di sini. Data tersimpan di browser perangkat ini.</p><div class="cta"><a class="btn p" href="app.html">Buka konsol</a><button class="btn" data-a="sim">Lihat dengan data contoh</button></div></div>` : `
    <div class="jk">
      <div class="k"><div class="l">Sesi selesai</div><div class="v num">${n}<small>/ ${TARGET}</small></div><div class="meter" style="margin-top:8px"><span style="width:${Math.min(100, n / TARGET * 100)}%"></span></div></div>
      <div class="k"><div class="l">Lima langkah tanpa bantuan</div><div class="v num">${n ? Math.round(unaided5 / n * 100) : 0}%</div><div class="d muted">${allFive} dari ${n} sampai langkah 5</div></div>
      <div class="k"><div class="l">Bersedia membayar</div><div class="v num">${yes}<small>Ya</small></div><div class="d ${yes >= 3 ? '' : 'muted'}" style="${yes >= 3 ? 'color:var(--ok)' : ''}">${yes >= 3 ? 'memenuhi kriteria pilot (≥ 3)' : 'kriteria pilot: minimal 3'}</div></div>
      <div class="k"><div class="l">Harga wajar menurut peserta</div><div class="v num">${prices.length ? 'CNY ' + fmt(median(prices), 1) : '–'}</div><div class="d muted">median, harga contoh CNY ${fmt(PRICE.cardHour, 1)} per jam-kartu</div></div>
    </div>
    <div class="dgrid">
      <div class="card"><div class="ch"><h2>Funnel lima langkah</h2><span class="sp"></span><span class="xs muted">peserta yang menyelesaikan langkah</span></div>
        <div style="padding:14px 18px"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Funnel penyelesaian lima langkah">
        ${STEPS.map(([k, l], i) => { const v = reach[i], w = (W - L - 150) * v / maxv, y = 6 + i * rowH; const times = done.map(s => s.steps[k]).filter(x => x?.done && x.enter).map(x => (x.done - x.enter) / 60000); const cl = mean(done.map(s => s.steps[k]?.clarity).filter(Boolean));
          return `<text x="0" y="${y + 24}" font-size="13" fill="var(--ink)" font-weight="600">${i + 1}. ${l}</text><rect x="${L}" y="${y + 6}" width="${W - L - 150}" height="26" rx="4" fill="var(--canvas)"/><rect x="${L}" y="${y + 6}" width="${Math.max(w, v ? 4 : 0)}" height="26" rx="4" fill="var(--ind)"/><text x="${L + Math.max(w, 0) + 8}" y="${y + 24}" font-size="13" font-weight="600" fill="var(--ink)">${v}</text><text x="${W}" y="${y + 17}" font-size="11.5" fill="var(--muted)" text-anchor="end">${times.length ? 'median ' + fmt(median(times), 0) + ' menit' : '–'}</text><text x="${W}" y="${y + 32}" font-size="11.5" fill="var(--muted)" text-anchor="end">${cl ? 'kejelasan ' + fmt(cl, 1) + '/5' : ''}</text>`; }).join('')}
        </svg></div></div>
      <div class="card"><div class="ch"><h2>Status asumsi</h2></div>
        ${A.map(([a, m, [c, t]]) => `<div class="asmrow"><div><b>${a}</b><span class="muted xs">${m}</span></div><span class="pill ${c}">${t}</span></div>`).join('')}
        <div class="sec"><div class="wtpbar">${[['Ya', yes, 'var(--ok)'], ['Mungkin', maybe, 'var(--warn)'], ['Tidak', n - yes - maybe, 'var(--err)']].map(([l, v, c]) => v ? `<span style="flex:${v};background:${c}" title="${l}: ${v}"></span>` : '').join('')}</div>
        <div class="legrow">${[['Ya', yes, 'var(--ok)'], ['Mungkin', maybe, 'var(--warn)'], ['Tidak', n - yes - maybe, 'var(--err)']].map(([l, v, c]) => `<div><i style="background:${c}"></i><span class="muted">${l}</span><b class="num">${v}</b></div>`).join('')}</div>
        <p class="xs muted" style="margin:10px 0 0">Kesediaan membayar per jam kartu, ${pilotYes} peserta mau ikut pilot.</p></div></div>
    </div>
    <div class="card tblc"><div class="ch"><h2>Sesi</h2><span class="sp"></span><span class="xs muted">${all.length} sesi tersimpan</span></div>
      <div class="tw"><table class="t"><thead><tr><th>Peserta</th><th>Segmen</th><th class="r">Durasi</th><th class="r">Langkah</th><th>Bayar?</th><th class="r">Harga wajar</th><th>Catatan</th><th></th></tr></thead><tbody>
      ${[...all].reverse().map(s => { const k = STEPS.filter(([x]) => s.steps[x]?.done).length, dur = s.finished ? Math.round((s.finished - s.started) / 60000) : null; return `<tr><td><b>${esc(s.participant)}</b><div class="xs muted">${esc(s.company)}</div></td><td>${esc(s.segment || '')}</td><td class="r num">${dur != null ? dur + ' mnt' : '<span class="pill p-ind">berjalan</span>'}</td><td class="r num">${k}/5</td><td>${s.wtp ? `<span class="pill ${s.wtp === 'Ya' ? 'p-ok' : s.wtp === 'Mungkin' ? 'p-warn' : 'p-err'}">${s.wtp}</span>` : '–'}</td><td class="r num">${s.price ? 'CNY ' + fmt(+s.price, 1) : '–'}</td><td class="note2">${esc(s.notes || '')}</td><td class="r"><button class="btn s" data-del="${s.id}" aria-label="Hapus sesi ${esc(s.participant)}">Hapus</button></td></tr>`; }).join('')}
      </tbody></table></div></div>`}
    <div class="card tblc"><div class="ch"><h2>Minat pilot dari halaman utama</h2><span class="sp"></span><span class="xs muted">${leads.length} organisasi</span></div>
      ${leads.length ? `<div class="tw"><table class="t"><thead><tr><th>Organisasi</th><th>Email</th><th>Segmen</th><th>Kartu</th><th>Kebutuhan</th></tr></thead><tbody>${[...leads].reverse().map(l => `<tr><td><b>${esc(l.org)}</b></td><td>${esc(l.email)}</td><td>${esc(l.segment)}</td><td>${esc(l.cards)}</td><td class="note2">${esc(l.use)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted sm" style="padding:14px 18px;margin:0">Belum ada. Formulir ada di bagian <a href="index.html#pilot">Daftar pilot</a>.</p>`}</div>
    <p class="xs muted">Data hanya tersimpan di browser perangkat ini (tidak ada server). Ekspor CSV untuk dilampirkan ke laporan.</p>`;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a],[data-del]'); if (!b) return;
    if (b.dataset.del) { V.saveAll(V.all().filter(s => s.id !== b.dataset.del)); toast('Sesi dihapus'); render(); return; }
    const a = b.dataset.a;
    if (a === 'sim') { V.saveAll([...V.all().filter(s => !s.sim), ...sample()]); toast('Data contoh dimuat'); }
    if (a === 'unsim') { V.saveAll(V.all().filter(s => !s.sim)); toast('Data contoh dihapus'); }
    if (a === 'exp') {
      const rows = [['id', 'peserta', 'organisasi', 'peran', 'segmen', 'mulai', 'durasi_menit', 'langkah_selesai', ...STEPS.flatMap(([k]) => [k + '_menit', k + '_kejelasan', k + '_tanpa_bantuan']), 'bersedia_bayar', 'harga_wajar_cny', 'ikut_pilot', 'catatan', 'data_contoh']];
      V.all().forEach(s => rows.push([s.id, s.participant, s.company, s.role, s.segment, new Date(s.started).toISOString(), s.finished ? Math.round((s.finished - s.started) / 60000) : '', STEPS.filter(([k]) => s.steps[k]?.done).length, ...STEPS.flatMap(([k]) => { const x = s.steps[k] || {}; return [x.done && x.enter ? Math.round((x.done - x.enter) / 60000) : '', x.clarity || '', x.unaided || '']; }), s.wtp, s.price, s.pilot || '', s.notes, s.sim ? 'ya' : 'tidak']));
      download('sesi-validasi-ascend-ai-cloud.csv', csv(rows));
    }
    if (a === 'expl') download('minat-pilot-ascend-ai-cloud.csv', csv([['waktu', 'organisasi', 'email', 'segmen', 'kartu', 'kebutuhan'], ...V.leads().map(l => [new Date(l.at).toISOString(), l.org, l.email, l.segment, l.cards, l.use])]));
    render();
  });
  render();
})();
