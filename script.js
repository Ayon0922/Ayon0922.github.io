'use strict';
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};

/* Cell sorter: the card tracker's own classifier, run on made-up cells. */
{
  const inventory = new Set(['RL91071', 'RL91057', 'RL91078', 'RL91001', 'CONFC91064']);
  const { classifyValue, parseFlexibleDate, resolveCard } = window.Roster;

  // Returns the bin, the cleaned value, and a short reason.
  const sort = raw => {
    const r = classifyValue(raw, { inventory });
    if (r.type === 'card') return ['card', r.value, resolveCard(raw, inventory).note];
    if (r.type === 'date') return ['date', r.value.replace(/:00$/, '').replace(' 00:00', '')];
    if (r.type === 'staff') return ['staff', r.value];
    if (r.type === 'blank') return ['flag', raw, 'Counts as empty'];
    if (r.type === 'card_like_unknown') {
      const s = resolveCard(raw, inventory).suggestion;
      return ['flag', raw, s ? `Not a known card. Did you mean ${s}?` : 'Not a known card'];
    }
    if (parseFlexibleDate(raw).kind === 'time_only') return ['flag', raw, 'A time with no date'];
    if (/^\d{1,4}[/-]\d{1,2}([/-]\d{1,4})?\b/.test(raw)) return ['flag', raw, 'Not a real date'];
    return ['flag', raw, 'No match found'];
  };

  const names = { card: 'Cards', date: 'Dates', staff: 'Staff', flag: 'Needs a person' };
  const LIMIT = 3;
  const add = (raw, fresh) => {
    const [bin, value, note] = sort(raw);
    const li = el('li');
    li.append(el('b', value));
    const detail = bin === 'flag' ? note : (value !== raw ? `typed as ${raw}` : 'already clean') + (note ? `, marked ${note}` : '');
    li.append(el('span', detail));
    const list = document.querySelector(`[data-bin=${bin}] ul`);
    if (fresh) {
      document.querySelectorAll('.bins .new').forEach(n => n.classList.remove('new'));
      li.classList.add('new');
      list.prepend(li);
      while (list.children.length > LIMIT) list.lastChild.remove();
      $('sort-status').textContent = `${raw}: sorted into ${names[bin]}. ${bin === 'flag' ? note : value}`;
    } else list.append(li);
    return li;
  };

  const start = ['RL 91071', '6/12 - 3:05PM', 'Taylor', '15:20:30', 'RL91057(broken)', 'June 19', 'Ravi', '2/30/2026', 'RL91085'].map(v => add(v));

  // One entrance: cells begin scattered over the panel, then drop into place.
  if (!calm && start[0].animate) {
    const box = $('bins').getBoundingClientRect();
    start.forEach((li, i) => {
      const r = li.getBoundingClientRect();
      const x = box.left + box.width * (0.12 + 0.2 * (i % 3)) - r.left;
      const y = box.top + box.height * (0.1 + 0.27 * Math.floor(i / 3)) - r.top;
      li.animate(
        [{ transform: `translate(${x}px,${y}px) rotate(${(i % 2 ? 1 : -1) * (3 + i)}deg)`, opacity: 0 },
         { transform: `translate(${x}px,${y}px) rotate(${(i % 2 ? 1 : -1) * (3 + i)}deg)`, opacity: 1, offset: .25 },
         { transform: 'none', opacity: 1 }],
        { duration: 1000, delay: 150 + i * 70, easing: 'cubic-bezier(.3,.9,.3,1)', fill: 'backwards' });
    });
  }

  $('sort-form').addEventListener('submit', e => {
    e.preventDefault();
    const raw = $('cell').value.trim();
    if (raw) { add(raw, true); $('cell').value = ''; }
    $('cell').focus();
  });
}

/* Workout chart */
{
  const data = window.WORKOUTS, pick = $('exercise'), plot = $('plot');
  const day = s => Date.UTC(...s.split('-').map((n, i) => i === 1 ? n - 1 : +n));
  const show = s => new Date(day(s)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const GAP = 45 * 864e5; // break the line across long pauses
  Object.keys(data).forEach(k => pick.append(new Option(k)));

  const NS = 'http://www.w3.org/2000/svg';
  const draw = () => {
    const rows = data[pick.value], W = plot.clientWidth, H = plot.clientHeight;
    const m = { l: 38, r: 14, t: 30, b: 28 };
    const t0 = Date.UTC(2025, 1, 1), t1 = Date.UTC(2026, 6, 1);
    const top = Math.ceil(Math.max(...rows.map(r => r[1])) / 50) * 50;
    const x = t => m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r);
    const y = v => H - m.b - v / top * (H - m.t - m.b);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `${pick.value}: estimated one-rep max for ${rows.length} sessions. The table below has every value.`);
    const put = (tag, at, text) => {
      const n = document.createElementNS(NS, tag);
      for (const k in at) n.setAttribute(k, at[k]);
      if (text != null) n.textContent = text;
      svg.append(n);
      return n;
    };
    for (let v = 0; v <= top; v += top > 100 ? 50 : 25) {
      put('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: v ? '#e3e3e3' : '#000' });
      put('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, v);
    }
    [[2025, 2, 'Mar 2025'], [2025, 6, 'Jul'], [2025, 10, 'Nov'], [2026, 2, 'Mar 2026']].forEach(([a, b, s]) =>
      put('text', { x: x(Date.UTC(a, b, 1)), y: H - 6, 'text-anchor': 'middle' }, s));
    let d = '';
    rows.forEach((r, i) => { d += (i && day(r[0]) - day(rows[i - 1][0]) < GAP ? 'L' : 'M') + x(day(r[0])).toFixed(1) + ' ' + y(r[1]).toFixed(1); });
    put('path', { d, fill: 'none', stroke: '#c4161c', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    rows.forEach(r => put('circle', { cx: x(day(r[0])), cy: y(r[1]), r: 2.5, fill: '#c4161c' }));
    const best = rows.reduce((a, b) => b[1] > a[1] ? b : a);
    const bx = x(day(best[0]));
    put('circle', { cx: bx, cy: y(best[1]), r: 6, fill: '#c4161c', stroke: '#fff', 'stroke-width': 2 });
    put('text', { x: Math.min(Math.max(bx, m.l + 40), W - m.r - 36), y: y(best[1]) - 12, 'text-anchor': 'middle', class: 'peak' }, `Best: ${best[1]} lb`);

    const rule = put('line', { y1: m.t, y2: H - m.b, stroke: '#000', visibility: 'hidden' });
    const dot = put('circle', { r: 6, fill: '#000', stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' });
    const tip = el('div', null, 'tip'); tip.hidden = true;
    let at = -1;
    const mark = i => {
      at = i; const r = rows[i], px = x(day(r[0]));
      rule.setAttribute('x1', px); rule.setAttribute('x2', px);
      dot.setAttribute('cx', px); dot.setAttribute('cy', y(r[1]));
      rule.setAttribute('visibility', 'visible'); dot.setAttribute('visibility', 'visible');
      tip.replaceChildren(el('b', `${r[1]} lb`), `${show(r[0])}, best set ${r[2]} lb × ${r[3]}`);
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(px - tip.offsetWidth / 2, 0), W - tip.offsetWidth) + 'px';
      tip.style.top = (y(r[1]) < H / 2 ? H - m.b - tip.offsetHeight - 12 : 0) + 'px';
    };
    const clear = () => { tip.hidden = true; [rule, dot].forEach(n => n.setAttribute('visibility', 'hidden')); at = -1; };
    svg.addEventListener('pointermove', e => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      mark(rows.reduce((b, r, i) => Math.abs(x(day(r[0])) - px) < Math.abs(x(day(rows[b][0])) - px) ? i : b, 0));
    });
    svg.addEventListener('pointerleave', clear);
    svg.setAttribute('tabindex', '0');
    svg.addEventListener('blur', clear);
    svg.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); mark(Math.min(Math.max(at + step, 0), rows.length - 1)); }
    });
    plot.replaceChildren(svg, tip);
  };
  const fill = () => {
    const rows = data[pick.value];
    $('chart-note').textContent = `My own logs: the best set from each of ${rows.length} sessions. Gaps are breaks of 45 days or more.`;
    $('chart-rows').replaceChildren(...rows.map(r => {
      const tr = el('tr');
      tr.append(el('td', show(r[0])), el('td', `${r[2]} lb × ${r[3]}`), el('td', `${r[1]} lb`));
      return tr;
    }));
    draw();
  };
  pick.addEventListener('change', fill);
  fill();
  let w = plot.clientWidth;
  new ResizeObserver(() => { if (plot.clientWidth !== w) { w = plot.clientWidth; draw(); } }).observe(plot);
}

/* Screenshot viewer */
{
  const box = $('viewer'), big = box.querySelector('img');
  document.querySelectorAll('.zoom').forEach(b => b.addEventListener('click', () => {
    const i = b.querySelector('img');
    big.src = i.src; big.alt = i.alt;
    box.showModal();
  }));
  box.addEventListener('click', e => { if (e.target !== big) box.close(); });
}

/* Copy email */
$('copy').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('ayonr1@umbc.edu'); b.textContent = 'Email copied'; }
  catch { b.textContent = 'Select the address above'; }
  setTimeout(() => { b.textContent = 'Copy email'; }, 2500);
});

/* Mark the section in view */
{
  const links = [...document.querySelectorAll('.bar nav a')];
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(a => a.getAttribute('href') === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }), { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main > section').forEach(s => seen.observe(s));
}
