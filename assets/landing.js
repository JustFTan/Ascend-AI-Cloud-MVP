/* landing page: hero board animation, price calculator, pilot form */
(function () {
  const { $, $$, fmt, PRICE, V, toast, logo } = window.AAC;
  $$('.logo').forEach(e => e.innerHTML = logo(24));

  /* hero: 64-card board warming up as the job runs */
  const board = $('#board');
  board.innerHTML = Array.from({ length: 64 }, () => '<i></i>').join('');
  const cells = $$('#board i');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let p = still ? 0.65 : 0;
  function frame() {
    const lit = Math.min(64, Math.round(p * 140));
    cells.forEach((c, i) => { c.className = i < lit ? (i === 37 && p > .42 && p < .5 ? 'w' : 'on') : ''; });
    $('#hp').textContent = Math.round(p * 100) + '%';
    $('#hl').textContent = fmt(2.1 * Math.exp(-p * 4.6) + .55, 2);
    $('#hc').textContent = 'CNY ' + fmt(p * 11.4 * 64 * PRICE.cardHour);
  }
  frame();
  if (!still) setInterval(() => { p = p >= 1 ? 0 : p + 0.006; frame(); }, 120);

  /* price calculator */
  let cards = 64;
  function calc() {
    const h = +$('#hrs').value, r = +$('#req').value;
    $('#hv').textContent = h + (h === 1 ? ' hour' : ' hours'); $('#rv').textContent = r ? fmt(r) + ' million' : 'none yet';
    const t = cards * h * PRICE.cardHour, s = t * PRICE.storageRate, q = r * 1000 * PRICE.per1kReq;
    $('#l1').textContent = `${cards} cards × ${h} h × CNY ${fmt(PRICE.cardHour, 1)}`;
    $('#o1').textContent = 'CNY ' + fmt(t); $('#o2').textContent = 'CNY ' + fmt(s);
    $('#l3').textContent = `Inference, ${r ? fmt(r) + ' million' : '0'} requests`; $('#o3').textContent = 'CNY ' + fmt(q);
    $('#o4').textContent = 'CNY ' + fmt(t + s + q);
  }
  $('#cc').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); cards = +b.dataset.c; $$('#cc button').forEach(x => x.classList.toggle('on', x === b)); calc(); });
  ['#hrs', '#req'].forEach(s => $(s).addEventListener('input', calc));
  calc();

  /* pilot interest form, stored locally */
  $('#pf').addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target)), err = $('#perr');
    if (!d.org.trim()) { err.textContent = 'Enter the organization name.'; err.classList.remove('hide'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { err.textContent = 'Enter a valid work email.'; err.classList.remove('hide'); return; }
    err.classList.add('hide');
    V.addLead(d); e.target.reset();
    toast('Thank you. Your pilot interest is recorded in the validation dashboard');
  });
})();
