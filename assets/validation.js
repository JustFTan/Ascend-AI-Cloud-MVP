/* validation dashboard: results of prototype test sessions with prospective customers */
(function () {
  const { $, $$, fmt, esc, V, PRICE, logo, toast, download, csv } = window.AAC;
  $$('.logo').forEach(e => e.innerHTML = logo(24));
  const STEPS = [['signup', 'Sign up'], ['data', 'Dataset'], ['model', 'Base model'], ['train', 'Fine-tune'], ['evaluate', 'Evaluate'], ['deploy', 'Deploy'], ['monitor', 'Monitor']];
  const TARGET = 10;
  const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

  function sample() {
    const segs = ['Mid-size enterprise', 'Research lab or university', 'AI startup', 'Large enterprise'];
    const orgs = ['Regional bank', 'Engineering university', 'Analytics startup', 'Car manufacturer', 'Insurance company', 'Language research lab', 'Private hospital', 'Computer vision startup', 'Logistics operator', 'Retail chain'];
    const wtp = ['Yes', 'Maybe', 'Yes', 'No', 'Maybe', 'Yes', 'Maybe', 'Yes', 'No', 'Maybe'];
    const reach = [7, 7, 5, 2, 7, 7, 4, 6, 3, 5];
    const notes = ['Wants an annual contract with a discount', 'Needs a PyTorch migration example', 'Hourly price is reasonable for experiments', 'Prefers an on-premise cluster for regulatory reasons', 'Asks for a written recovery SLA', 'Needs guaranteed card quota near deadlines', 'Document verification felt long', 'Would join the pilot with hands-on support', 'This year\'s AI budget is already spent', 'Wants integration with data already in OBS'];
    const t0 = Date.UTC(2027, 0, 11, 2);
    return orgs.map((o, i) => {
      const start = t0 + i * 86400000, steps = {}; let t = start;
      STEPS.forEach(([k], j) => {
        if (j < reach[i]) { const enter = t; t += (3 + ((i * 7 + j * 5) % 9)) * 60000; steps[k] = { enter, done: t, clarity: 3 + ((i + j) % 3), unaided: (i * 5 + j * 3) % 11 ? 'yes' : 'no', note: '' }; }
        else if (j === reach[i]) steps[k] = { enter: t, done: null, clarity: 2, unaided: 'no', note: 'stopped at this step' };
      });
      return { id: 'sim-' + i, participant: 'Participant ' + String(i + 1).padStart(2, '0'), company: o, role: '', segment: segs[i % 4], started: start, steps, wtp: wtp[i], price: [7.5, 6, 8, '', 7, 9, 6.5, 8.3, '', 7][i], pilot: wtp[i] === 'Yes' ? 'yes' : 'no', notes: notes[i], finished: t + 5 * 60000, sim: true };
    });
  }

  function render() {
    const all = V.all(), done = all.filter(s => s.finished), simOn = all.some(s => s.sim), leads = V.leads();
    const n = done.length;
    const reach = STEPS.map(([k]) => done.filter(s => s.steps[k]?.done).length);
    const fullAll = done.filter(s => STEPS.every(([k]) => s.steps[k]?.done));
    const unaidedAll = fullAll.filter(s => STEPS.every(([k]) => s.steps[k]?.unaided !== 'no')).length;
    const yes = done.filter(s => s.wtp === 'Yes').length, maybe = done.filter(s => s.wtp === 'Maybe').length, no = n - yes - maybe;
    const prices = done.map(s => parseFloat(s.price)).filter(x => !isNaN(x) && x > 0);
    const pilotYes = done.filter(s => s.pilot === 'yes').length;
    const enough = n >= 5;
    const signupUnaided = done.filter(s => s.steps.signup?.done && s.steps.signup?.unaided !== 'no').length;
    const dataUnaided = done.filter(s => s.steps.data?.done && s.steps.data?.unaided !== 'no').length;
    const verdict = (ok, bad) => !enough ? ['p-mut', 'Not enough data'] : ok ? ['p-ok', 'Validated'] : bad ? ['p-err', 'Invalidated'] : ['p-warn', 'Test again'];
    const A = [
      ['Self-service sign-up is enough to start a trial', `${pct(signupUnaided, n)}% finished sign-up without help (threshold 70%)`, verdict(n && signupUnaided / n >= .7, n && signupUnaided / n < .4)],
      ['Teams can bring their own data without help', `${pct(dataUnaided, n)}% uploaded and checked a dataset unaided (threshold 70%)`, verdict(n && dataUnaided / n >= .7, n && dataUnaided / n < .4)],
      ['Enterprises choose cloud fine-tuning over building their own cluster', `${pct(reach[3], n)}% finished a fine-tuning job (threshold 70%)`, verdict(n && reach[3] / n >= .7, n && reach[3] / n < .4)],
      ['Customers are willing to pay per card-hour', `${yes} said Yes, ${maybe} Maybe (threshold: at least 3 Yes)`, verdict(yes >= 3, yes === 0)]
    ];
    const W = 720, rowH = 46, H = STEPS.length * rowH + 10, L = 140, maxv = Math.max(n, 1);
    const wtpParts = [['Yes', yes, 'var(--ok)'], ['Maybe', maybe, 'var(--warn)'], ['No', no, 'var(--err)']];
    $('#dash').innerHTML = `
    <div class="dhead"><div><h1>Validation dashboard</h1><p class="muted">Results of prototype tests with prospective enterprise customers. Target: ${TARGET} sessions in January 2027, before the functional MVP pilot in March 2027.</p></div>
      <div class="dact"><button class="btn s" data-a="exp" ${all.length ? '' : 'disabled'}>Export sessions (CSV)</button><button class="btn s" data-a="expl" ${leads.length ? '' : 'disabled'}>Export pilot interest (CSV)</button>${simOn ? '<button class="btn s" data-a="unsim">Remove sample data</button>' : '<button class="btn s" data-a="sim">Load sample data</button>'}</div></div>
    ${simOn ? '<div class="simnote"><b>Showing sample (simulated) data.</b> These figures are not from real interviews. Remove the sample data before running real sessions.</div>' : ''}
    ${!all.length ? `<div class="card pad emptyd"><h2>No validation sessions yet</h2><p class="muted">Open the console, click <b>Start validation session</b>, then sit with a prospective customer while they go through the seven steps. Results appear here. Data is stored in this device's browser.</p><div class="cta"><a class="btn p" href="app.html">Open the console</a><button class="btn" data-a="sim">View with sample data</button></div></div>` : `
    <div class="jk">
      <div class="k"><div class="l">Sessions completed</div><div class="v num">${n}<small>/ ${TARGET}</small></div><div class="meter" style="margin-top:8px"><span style="width:${Math.min(100, n / TARGET * 100)}%"></span></div></div>
      <div class="k"><div class="l">All seven steps unaided</div><div class="v num">${pct(unaidedAll, n)}%</div><div class="d muted">${fullAll.length} of ${n} reached step 7</div></div>
      <div class="k"><div class="l">Willing to pay</div><div class="v num">${yes}<small>Yes</small></div><div class="d ${yes >= 3 ? '' : 'muted'}" style="${yes >= 3 ? 'color:var(--ok)' : ''}">${yes >= 3 ? 'meets the pilot criterion (≥ 3)' : 'pilot criterion: at least 3'}</div></div>
      <div class="k"><div class="l">Fair price (participants)</div><div class="v num">${prices.length ? 'CNY ' + fmt(median(prices), 1) : '–'}</div><div class="d muted">median; example price CNY ${fmt(PRICE.cardHour, 1)} per card-hour</div></div>
    </div>
    <div class="dgrid">
      <div class="card"><div class="ch"><h2>Seven-step funnel</h2><span class="sp"></span><span class="xs muted">participants who completed each step</span></div>
        <div style="padding:14px 18px"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Completion funnel for the seven steps">
        ${STEPS.map(([k, l], i) => {
          const v = reach[i], w = (W - L - 150) * v / maxv, y = 6 + i * rowH;
          const times = done.map(s => s.steps[k]).filter(x => x?.done && x.enter).map(x => (x.done - x.enter) / 60000);
          const cl = mean(done.map(s => s.steps[k]?.clarity).filter(Boolean));
          return `<text x="0" y="${y + 24}" font-size="13" fill="var(--ink)" font-weight="600">${i + 1}. ${l}</text><rect x="${L}" y="${y + 6}" width="${W - L - 150}" height="26" rx="4" fill="var(--canvas)"/><rect x="${L}" y="${y + 6}" width="${Math.max(w, v ? 4 : 0)}" height="26" rx="4" fill="var(--ind)"/><text x="${L + Math.max(w, 0) + 8}" y="${y + 24}" font-size="13" font-weight="600" fill="var(--ink)">${v}</text><text x="${W}" y="${y + 17}" font-size="11.5" fill="var(--muted)" text-anchor="end">${times.length ? 'median ' + fmt(median(times), 0) + ' min' : '–'}</text><text x="${W}" y="${y + 32}" font-size="11.5" fill="var(--muted)" text-anchor="end">${cl ? 'clarity ' + fmt(cl, 1) + '/5' : ''}</text>`;
        }).join('')}
        </svg></div></div>
      <div class="card"><div class="ch"><h2>Assumption status</h2></div>
        ${A.map(([a, m, [c, t]]) => `<div class="asmrow"><div><b>${a}</b><span class="muted xs">${m}</span></div><span class="pill ${c}">${t}</span></div>`).join('')}
        <div class="sec"><div class="wtpbar">${wtpParts.map(([l, v, c]) => v ? `<span style="flex:${v};background:${c}" title="${l}: ${v}"></span>` : '').join('')}</div>
        <div class="legrow">${wtpParts.map(([l, v, c]) => `<div><i style="background:${c}"></i><span class="muted">${l}</span><b class="num">${v}</b></div>`).join('')}</div>
        <p class="xs muted" style="margin:10px 0 0">Willingness to pay per card-hour. ${pilotYes} ${pilotYes === 1 ? 'participant wants' : 'participants want'} to join the pilot.</p></div></div>
    </div>
    <div class="card tblc"><div class="ch"><h2>Sessions</h2><span class="sp"></span><span class="xs muted">${all.length} saved</span></div>
      <div class="tw"><table class="t"><thead><tr><th>Participant</th><th>Segment</th><th class="r">Duration</th><th class="r">Steps</th><th>Will pay?</th><th class="r">Fair price</th><th>Notes</th><th></th></tr></thead><tbody>
      ${[...all].reverse().map(s => {
        const k = STEPS.filter(([x]) => s.steps[x]?.done).length, dur = s.finished ? Math.round((s.finished - s.started) / 60000) : null;
        return `<tr><td><b>${esc(s.participant)}</b><div class="xs muted">${esc(s.company)}</div></td><td>${esc(s.segment || '')}</td><td class="r num">${dur != null ? dur + ' min' : '<span class="pill p-ind">in progress</span>'}</td><td class="r num">${k}/${STEPS.length}</td><td>${s.wtp ? `<span class="pill ${s.wtp === 'Yes' ? 'p-ok' : s.wtp === 'Maybe' ? 'p-warn' : 'p-err'}">${esc(s.wtp)}</span>` : '–'}</td><td class="r num">${s.price ? 'CNY ' + fmt(+s.price, 1) : '–'}</td><td class="note2">${esc(s.notes || '')}</td><td class="r"><button class="btn s" data-del="${s.id}" aria-label="Delete session ${esc(s.participant)}">Delete</button></td></tr>`;
      }).join('')}
      </tbody></table></div></div>`}
    <div class="card tblc"><div class="ch"><h2>Pilot interest from the home page</h2><span class="sp"></span><span class="xs muted">${leads.length} ${leads.length === 1 ? 'organization' : 'organizations'}</span></div>
      ${leads.length ? `<div class="tw"><table class="t"><thead><tr><th>Organization</th><th>Email</th><th>Segment</th><th>Cards</th><th>Workload</th></tr></thead><tbody>${[...leads].reverse().map(l => `<tr><td><b>${esc(l.org)}</b></td><td>${esc(l.email)}</td><td>${esc(l.segment)}</td><td>${esc(l.cards)}</td><td class="note2">${esc(l.use)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted sm" style="padding:14px 18px;margin:0">None yet. The form is in the <a href="index.html#pilot">Join the pilot</a> section.</p>`}</div>
    <p class="xs muted">Data is stored only in this device's browser (there is no server). Export CSV files to attach to your report.</p>`;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a],[data-del]'); if (!b) return;
    if (b.dataset.del) { V.saveAll(V.all().filter(s => s.id !== b.dataset.del)); toast('Session deleted'); render(); return; }
    const a = b.dataset.a;
    if (a === 'sim') { V.saveAll([...V.all().filter(s => !s.sim), ...sample()]); toast('Sample data loaded'); }
    if (a === 'unsim') { V.saveAll(V.all().filter(s => !s.sim)); toast('Sample data removed'); }
    if (a === 'exp') {
      const rows = [['id', 'participant', 'organization', 'role', 'segment', 'started', 'duration_min', 'steps_completed', ...STEPS.flatMap(([k]) => [k + '_min', k + '_clarity', k + '_unaided']), 'willing_to_pay', 'fair_price_cny', 'join_pilot', 'notes', 'sample_data']];
      V.all().forEach(s => rows.push([s.id, s.participant, s.company, s.role, s.segment, new Date(s.started).toISOString(), s.finished ? Math.round((s.finished - s.started) / 60000) : '', STEPS.filter(([k]) => s.steps[k]?.done).length, ...STEPS.flatMap(([k]) => { const x = s.steps[k] || {}; return [x.done && x.enter ? Math.round((x.done - x.enter) / 60000) : '', x.clarity || '', x.unaided || '']; }), s.wtp, s.price, s.pilot || '', s.notes, s.sim ? 'yes' : 'no']));
      download('enterprise-ai-studio-interview-sessions.csv', csv(rows));
    }
    if (a === 'expl') download('enterprise-ai-studio-pilot-interest.csv', csv([['time', 'organization', 'email', 'segment', 'cards', 'workload'], ...V.leads().map(l => [new Date(l.at).toISOString(), l.org, l.email, l.segment, l.cards, l.use])]));
    render();
  });
  render();
})();
