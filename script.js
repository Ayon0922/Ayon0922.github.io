'use strict';
const $ = id => document.getElementById(id);
const root = document.documentElement;
const motion = root.classList.contains('motion');
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const part = (p, a, b) => clamp((p - a) / (b - a));      // progress within [a, b]
const ease = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- Scroll engine ----------
   Each scene has draw(p), where p runs 0 to 1 as its track scrolls by.
   Progress is eased toward the scroll position. Without motion, scenes draw once at 1. */
const scenes = [];
let ticking = false;
const progress = s => {
  const r = s.node.getBoundingClientRect(), H = innerHeight;
  if (s.pin) return clamp(-r.top / (r.height - H));
  if (s.flow) return clamp((H * .72 - r.top) / r.height);
  return clamp((H * .45 - r.top) / (r.height - H * .72));
};
const tick = () => {
  let busy = false;
  for (const s of scenes) {
    const want = progress(s);
    const d = want - s.p;
    if (Math.abs(d) < .0006 && !s.dirty) continue;
    s.p = Math.abs(d) < .0006 ? want : s.p + d * .16;
    s.dirty = false;
    s.draw(s.p);
    busy = true;
  }
  if (busy) requestAnimationFrame(tick); else ticking = false;
};
const wake = () => { if (motion && !ticking) { ticking = true; requestAnimationFrame(tick); } };
const scene = (node, draw, opts = {}) => {
  const s = { node, draw, p: 0, dirty: true, ...opts };
  if (motion) { s.p = progress(s); draw(s.p); scenes.push(s); } else draw(1);
  return () => { if (motion) { s.dirty = true; wake(); } else draw(1); };
};
addEventListener('scroll', wake, { passive: true });

/* ---------- Hero: key cards ---------- */
if (motion) {
  const hero = $('top'), deck = $('deck'), cards = [...deck.children], intro = $('intro'), pick = $('pick');
  const born = performance.now();
  let mx = 0, my = 0, tx = 0, ty = 0;
  const draw = p => {
    const W = deck.clientWidth, H = deck.clientHeight, small = W <= 900, S = Math.min(W, 1420);
    const inn = 1 - Math.pow(1 - clamp((performance.now() - born) / 1100), 4);
    const e = ease(part(p, .08, .72));
    const cw = cards[0].offsetWidth, ch = cards[0].offsetHeight;
    const s = small ? Math.min(1, (H * .74 / 4.3) / (ch * .62)) : Math.min(1, (S - 70) / 5 / cw * .97);
    cards.forEach((c, i) => {
      const k = i - 2, f = 2 - i;             // f: place in the stacked hand, first project on top
      const a = small
        ? { x: f * 17, y: H * .5 - ch * .36 + Math.abs(f) * 7, z: (4 - i) * 14, rx: 16, ry: -10, rz: f * 6 * inn - 4, s: .86 }
        : { x: Math.min(W * .245, 390) + f * -30 * inn, y: f * 34 * inn + 10, z: (4 - i) * 34 - 40, rx: 20, ry: -26, rz: (f * -7 - 7) * inn, s: 1.04 };
      const b = small
        ? { x: 0, y: k * H * .143 + H * .072, z: i * 12, rx: -12, ry: 0, rz: 0, s }
        : { x: k * (S - 70) / 5, y: 54 + k * k * 13, z: 0, rx: 0, ry: k * -7, rz: k * 3.2, s };
      const q = ease(clamp(e * 1.5 - Math.abs(k) * .12));
      const v = n => mix(a[n], b[n], q);
      const y = v('y') + (1 - inn) * H * .6;
      c.style.transform = `translate3d(${v('x')}px,${y}px,${v('z')}px) rotateX(${v('rx') - ty * 7}deg) rotateY(${v('ry') + tx * 11}deg) rotateZ(${v('rz')}deg) scale(${v('s')})`;
    });
    const out = part(p, .03, .34);
    intro.style.opacity = 1 - out;
    intro.style.transform = `translateY(${-out * 90}px)`;
    intro.style.visibility = out === 1 ? 'hidden' : '';
    const inP = ease(part(p, .42, .7));
    pick.style.opacity = inP;
    pick.style.transform = `translateY(${(1 - inP) * 40}px)`;
  };
  const again = scene(hero, draw, { pin: true });
  const run = () => {
    tx += (mx - tx) * .1; ty += (my - ty) * .1;
    again();
    if (performance.now() - born < 1150 || Math.abs(mx - tx) + Math.abs(my - ty) > .004) requestAnimationFrame(run); else live = false;
  };
  let live = true;
  requestAnimationFrame(run);
  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
    if (!live) { live = true; requestAnimationFrame(run); }
  });
  hero.addEventListener('pointerleave', () => {        // settle level when the mouse leaves
    mx = my = 0;
    if (!live) { live = true; requestAnimationFrame(run); }
  });
  addEventListener('resize', again);
}

/* ---------- Card tracker: the app's own classifier on made-up cells ---------- */
{
  const inventory = new Set(['RL91071', 'RL91057', 'RL91078', 'RL91001', 'CONFC91064']);
  const { classifyValue, parseFlexibleDate, resolveCard } = window.Roster;
  const names = { card: 'Cards', date: 'Dates', staff: 'Staff', flag: 'Needs a person' };

  // Returns the bin, the cleaned value, and a short note.
  const sort = raw => {
    const r = classifyValue(raw, { inventory });
    if (r.type === 'card') return ['card', r.value, resolveCard(raw, inventory).note];
    if (r.type === 'date') return ['date', r.value.replace(' 00:00:00', '').replace(/(\d\d:\d\d):00$/, '$1')];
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

  /* Scroll scene: a heap of raw cells flies into the right bins */
  const heap = $('heap'), lists = {};
  for (const b in names) {
    const s = el('section'); s.dataset.bin = b;
    s.append(el('h3', names[b]), lists[b] = el('ul'));
    heap.append(s);
  }
  const chips = ['RL 91071', '6/12 - 3:05PM', 'Taylor', '15:20:30', 'Reslife 91001', 'June 19', 'Ravi', '2/30/2026', 'rl-91078', '6/14 19:25', 'jordan', 'RL91085', 'CONFC 91064', '2026-06-10', 'Quinn', 'see notes']
    .map((raw, i) => {
      const [bin, clean] = sort(raw), li = el('li', raw);
      lists[bin].append(li);
      return { li, raw, clean, i };
    });
  const heads = [...heap.querySelectorAll('section')];
  const measure = () => {
    const W = heap.offsetWidth, H = heap.offsetHeight;
    chips.forEach(c => {
      const { li, i } = c;
      c.li.textContent = c.raw;
      const x0 = li.offsetLeft, y0 = li.offsetTop;
      // Scatter on a loose spiral around the middle of the stage
      const a = i * 2.4, r = Math.sqrt((i + .6) / chips.length);
      c.dx = W / 2 + Math.cos(a) * r * W * .42 - li.offsetWidth / 2 - x0;
      c.dy = H / 2 + Math.sin(a) * r * H * .46 - 16 - y0;
      c.rot = ((i * 47) % 50) - 25;
      c.z = ((i * 31) % 7) / 7;
    });
  };
  heap.style.position = 'relative';
  measure();
  const redraw = scene(heap.closest('.track'), p => {
    heads.forEach(h => {
      const a = ease(part(p, .12, .5));
      h.style.backgroundColor = h.style.boxShadow = '';
      h.firstChild.style.opacity = a;
      h.style.setProperty('background', a < 1 ? 'transparent' : '');
      h.style.setProperty('box-shadow', a < 1 ? 'none' : '');
    });
    chips.forEach(c => {
      const start = .16 + c.i * .032, e = ease(part(p, start, start + .26)), o = 1 - e;
      c.li.style.transform = `translate(${c.dx * o}px,${c.dy * o - Math.sin(e * Math.PI) * 46}px) rotate(${c.rot * o}deg) scale(${1 + o * (.05 + c.z * .4)})`;
      const done = e > .82;
      if (c.done !== done) { c.done = done; c.li.textContent = done ? c.clean : c.raw; c.li.classList.toggle('done', done); }
    });
  });
  let hw = heap.offsetWidth;
  new ResizeObserver(() => { if (heap.offsetWidth !== hw) { hw = heap.offsetWidth; chips.forEach(c => { c.done = null; }); measure(); redraw(); } }).observe(heap);

  /* The sorter visitors can use */
  const LIMIT = 3;
  const add = (raw, fresh) => {
    const [bin, value, note] = sort(raw);
    const li = el('li');
    li.append(el('b', value));
    li.append(el('span', bin === 'flag' ? note : (value !== raw ? `typed as ${raw}` : 'already clean') + (note ? `, marked ${note}` : '')));
    const list = document.querySelector(`#bins [data-bin=${bin}] ul`);
    if (!fresh) { list.append(li); return; }
    document.querySelectorAll('#bins .new').forEach(n => n.classList.remove('new'));
    li.classList.add('new');
    list.prepend(li);
    while (list.children.length > LIMIT) list.lastChild.remove();
    $('sort-status').textContent = `${raw}: sorted into ${names[bin]}. ${bin === 'flag' ? note : value}`;
    if (!motion) return;
    // Throw a copy of the cell from the input into its bin
    const a = $('cell').getBoundingClientRect(), b = li.getBoundingClientRect();
    const fly = el('div', raw, 'flyer');
    document.body.append(fly);
    const x = a.left + 16, midX = (x + b.left) / 2, turn = b.left < x ? -9 : 9;
    li.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: 720 });
    fly.animate([
      { transform: `translate(${x}px,${a.top}px)` },
      { transform: `translate(${midX}px,${a.top + 6}px) rotate(${turn}deg) scale(1.12)`, offset: .45 },
      { transform: `translate(${b.left}px,${b.top}px) rotate(0) scale(.8)`, opacity: 1, offset: .92 },
      { transform: `translate(${b.left}px,${b.top}px) scale(.8)`, opacity: 0 }
    ], { duration: 720, easing: 'cubic-bezier(.45,.05,.3,1)' }).finished.finally(() => fly.remove());
  };
  ['RL 91071', '6/12 - 3:05PM', 'Taylor', '15:20:30', 'RL91057(broken)', 'RL91085'].forEach(v => add(v));
  $('sort-form').addEventListener('submit', e => {
    e.preventDefault();
    const raw = $('cell').value.trim();
    if (raw) { add(raw, true); $('cell').value = ''; }
    $('cell').focus();
  });
  $('hints').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') add(e.target.textContent, true); });
}

/* ---------- Basic needs: 10,000 rows, one dot each ---------- */
{
  const cv = $('dots'), g = cv.getContext('2d');
  const N = 10000, COLS = 125, ROWS = 80;
  const groups = [4120, 2760, 1890, 1223, 7];
  const FINE = 2, BAR = 20, GAP = 5;               // bars pack dots at half pitch
  const to = new Float32Array(N * 2), grp = new Uint8Array(N);
  { // shuffle rows across groups so the regrouping crosses over
    const order = Array.from({ length: N }, (_, i) => i);
    let seed = 7;
    for (let i = N - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    let n = 0;
    groups.forEach((size, gi) => { for (let k = 0; k < size; k++, n++) {
      const id = order[n], w = BAR * FINE;
      to[id * 2] = 2.5 + gi * (BAR + GAP) + (k % w) / FINE;
      to[id * 2 + 1] = 72 - Math.floor(k / w) / FINE;
      grp[id] = gi;
    } });
  }
  let W = 0, H = 0;
  const size = () => {
    const r = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
  };
  size();
  const fmt = n => n.toLocaleString('en-US');
  const redraw = scene(cv.closest('.track'), p => {
    const scan = part(p, .1, .58), done = Math.round(scan * N), m = part(p, .66, .95), u = W / COLS;
    $('rows-n').textContent = fmt(done);
    $('rows-t').textContent = (scan * 8.1).toFixed(1) + ' s';
    $('rows-bar').style.width = scan * 81 + '%';
    g.clearRect(0, 0, W, H);
    const dot = mix(u * .62, u * .42, ease(m));
    for (const lit of [false, true]) {
      g.fillStyle = lit ? '#2fd3b5' : '#26365a';
      for (let i = lit ? 0 : done; i < (lit ? done : N); i++) {
        let x = i % COLS, y = (i / COLS) | 0;
        if (m > 0) {
          if (grp[i] === 4 && m > .8) continue;
          const e = ease(clamp(m * 1.5 - (i % 97) / 97 * .5));
          x = mix(x, to[i * 2], e); y = mix(y, to[i * 2 + 1], e);
        }
        g.fillRect(x * u, y * u, dot, dot);
      }
    }
    // Bright scan line while rows are being checked
    if (scan > 0 && scan < 1) {
      const y = Math.floor(done / COLS) * u;
      g.fillStyle = '#d8fff7'; g.fillRect(0, y, (done % COLS) * u, u * .8);
    }
    if (m > .8) {
      g.globalAlpha = part(m, .8, 1);
      g.font = `600 ${W < 420 ? 12 : 15}px Geist, sans-serif`; g.textAlign = 'center';
      groups.forEach((n, i) => {
        const cx = (2.5 + i * (BAR + GAP) + BAR / 2) * u;
        g.fillStyle = i === 4 ? '#ffffff' : '#c3cbdf';
        g.fillText(i === 4 ? 'Hidden' : fmt(n), cx, 80.5 * u);
      });
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.setLineDash([5, 5]);
      const bx = (2.5 + 4 * (BAR + GAP)) * u, bh = 13 * u;
      g.beginPath(); g.roundRect(bx, 73 * u - bh, BAR * u, bh, 6); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#ffffff';
      g.fillText(W < 420 ? '<10' : 'Under 10', bx + BAR / 2 * u, 73 * u - bh / 2 + 5);
      g.globalAlpha = 1;
    }
  });
  new ResizeObserver(() => { if (cv.clientWidth !== W) { size(); redraw(); } }).observe(cv);
}

/* ---------- Parking: two cars, one spot ---------- */
{
  const svg = $('lot'), says = $('says');
  const car = (id, body, glass, beams) => `<g${id && ` id="${id}"`}>${beams ? `<g class="beams"><path d="M52 -22 262 -66V-2L52 -11Z" fill="url(#beam)"/><path d="M52 22 262 66V2L52 11Z" fill="url(#beam)"/></g>` : ''}
    <rect x="-56" y="-29" width="112" height="58" rx="19" fill="${body}"/><rect x="-28" y="-23" width="58" height="46" rx="12" fill="${glass}"/><rect x="-18" y="-20" width="32" height="40" rx="7" fill="${body}"/>
    <rect class="tail" x="-56" y="-22" width="6" height="12" rx="2" fill="#a33"/><rect class="tail" x="-56" y="10" width="6" height="12" rx="2" fill="#a33"/>${beams ? '<rect x="50" y="-23" width="6" height="13" rx="2" fill="#fff6dc"/><rect x="50" y="10" width="6" height="13" rx="2" fill="#fff6dc"/>' : ''}</g>`;
  const parked = [[118, '#2b3654'], [219, '#363049'], [421, '#24404a'], [522, '#2f3852']];
  svg.innerHTML = `<defs><linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="50" y1="0" x2="265" y2="0"><stop stop-color="#fff0c4" stop-opacity=".5"/><stop offset="1" stop-color="#fff0c4" stop-opacity="0"/></linearGradient></defs>
    <path d="M67 34V212M168 34V212M269.500 34V212M370.500 34V212M472 34V212M573 34V212" stroke="#7583ab" stroke-width="4" stroke-linecap="round"/>
    <path d="M0 340H640" stroke="#33405f" stroke-width="3" stroke-dasharray="26 22"/>
    <rect id="bay" x="277" y="38" width="86" height="172" rx="12" fill="#ffb84d" fill-opacity="0" stroke="#ffb84d" stroke-width="3" stroke-opacity="0"/>
    <text id="num" x="320" y="134" text-anchor="middle" font-size="42" fill="#7583ab">3</text>
    ${parked.map(([x, c]) => `<g transform="translate(${x} 124) rotate(-90)">${car('', c, '#111a30')}</g>`).join('')}
    ${car('carB', '#c9d3ec', '#1b2540', true)}${car('carA', '#ffb84d', '#33240b', true)}
    <g id="lock"><circle r="36" fill="#0b1020" stroke="#ffb84d" stroke-width="3"/><path d="M-9 -3v-7a9 9 0 0 1 18 0v7" fill="none" stroke="#ffb84d" stroke-width="5"/><rect x="-15" y="-4" width="30" height="22" rx="5" fill="#ffb84d"/></g>
    <g id="no"><rect x="-58" y="-19" width="116" height="38" rx="19" fill="#ff8585"/><text y="6" text-anchor="middle" font-size="18" fill="#2a060a">Rejected</text></g>`;
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M-70 292H218C290 292 320 268 320 214V124');
  const L = path.getTotalLength();
  const q = id => svg.querySelector('#' + id), A = q('carA'), B = q('carB'), bay = q('bay'), lock = q('lock'), no = q('no'), num = q('num');
  const lines = ['Two drivers request spot 3 at the same moment.', 'The database locks the spot and lets one request through.', 'The first booking is saved. The second is rejected.'];
  let line = -1;
  scene(svg.closest('.track'), p => {
    const come = ease(part(p, .04, .36)), go = ease(part(p, .54, .82)), back = ease(part(p, .8, 1));
    const d = mix(0, 215, come) + go * (L - 215);
    const a = path.getPointAtLength(d), b = path.getPointAtLength(Math.min(d + 1.5, L)), c = path.getPointAtLength(Math.max(d - 1.5, 0));
    A.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${Math.atan2(b.y - c.y, b.x - c.x) * 180 / Math.PI})`);
    const bx = mix(710, 495, come) + back * 48;
    B.setAttribute('transform', `translate(${bx} 390) rotate(180)`);
    B.querySelectorAll('.tail').forEach(t => t.setAttribute('fill', p > .34 ? '#ff4040' : '#a33'));
    A.querySelector('.beams').setAttribute('opacity', 1 - part(p, .74, .84));
    const on = ease(part(p, .36, .44)), off = ease(part(p, .54, .62));
    lock.setAttribute('transform', `translate(320 124) scale(${on * (1 - off)})`);
    bay.setAttribute('stroke-opacity', on); bay.setAttribute('fill-opacity', on * .16);
    num.setAttribute('opacity', 1 - on);
    no.setAttribute('transform', `translate(${bx} 446) scale(${ease(part(p, .68, .76))})`);
    const i = p < .4 ? 0 : p < .68 ? 1 : 2;
    if (i !== line) { line = i; says.textContent = lines[i]; if (motion) says.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 320); }
  });
}

/* ---------- Workout chart ---------- */
{
  const data = window.WORKOUTS, pick = $('exercise'), plot = $('plot'), C = '#ff7a6b';
  const day = s => Date.UTC(...s.split('-').map((n, i) => i === 1 ? n - 1 : +n));
  const show = s => new Date(day(s)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const GAP = 45 * 864e5; // break the line across long pauses
  Object.keys(data).forEach(k => pick.append(new Option(k)));
  const NS = 'http://www.w3.org/2000/svg';
  let reveal = () => {}, shown = 0;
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
    const put = (tag, at, text, into = svg) => {
      const n = document.createElementNS(NS, tag);
      for (const k in at) n.setAttribute(k, at[k]);
      if (text != null) n.textContent = text;
      into.append(n);
      return n;
    };
    for (let v = 0; v <= top; v += top > 100 ? 50 : 25) {
      put('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: v ? '#26304a' : '#6b7799' });
      put('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, v);
    }
    [[2025, 2, 'Mar 2025'], [2025, 6, 'Jul'], [2025, 10, 'Nov'], [2026, 2, 'Mar 2026']].forEach(([a, b, s]) =>
      put('text', { x: x(Date.UTC(a, b, 1)), y: H - 6, 'text-anchor': 'middle' }, s));
    const clip = put('rect', { x: 0, y: -20, height: H + 40, width: W }, null, put('clipPath', { id: 'wipe' }));
    const ink = put('g', { 'clip-path': 'url(#wipe)' });
    let d = '';
    rows.forEach((r, i) => { d += (i && day(r[0]) - day(rows[i - 1][0]) < GAP ? 'L' : 'M') + x(day(r[0])).toFixed(1) + ' ' + y(r[1]).toFixed(1); });
    put('path', { d, fill: 'none', stroke: C, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, null, ink);
    rows.forEach(r => put('circle', { cx: x(day(r[0])), cy: y(r[1]), r: 3, fill: C }, null, ink));
    const head = put('line', { y1: m.t, y2: H - m.b, stroke: C, 'stroke-width': 1.5, opacity: 0 });
    const best = rows.reduce((a, b) => b[1] > a[1] ? b : a), bx = x(day(best[0]));
    const peak = put('g', {});
    put('circle', { cx: bx, cy: y(best[1]), r: 7, fill: C, stroke: '#12182a', 'stroke-width': 2 }, null, peak);
    put('text', { x: clamp(bx, m.l + 40, W - m.r - 38), y: y(best[1]) - 14, 'text-anchor': 'middle', class: 'peak' }, `Best: ${best[1]} lb`, peak);
    reveal = p => {
      shown = p;
      const e = part(p, .1, .85), px = mix(m.l, W, e);
      clip.setAttribute('width', px);
      head.setAttribute('x1', px); head.setAttribute('x2', px);
      head.setAttribute('opacity', e > 0 && e < 1 ? .8 : 0);
      peak.style.opacity = ease(clamp((px - bx) / 40));
    };
    reveal(shown);

    const rule = put('line', { y1: m.t, y2: H - m.b, stroke: '#fff', visibility: 'hidden' });
    const dot = put('circle', { r: 7, fill: '#fff', stroke: '#12182a', 'stroke-width': 2, visibility: 'hidden' });
    const tip = el('div', null, 'tip'); tip.hidden = true;
    let at = -1;
    const mark = i => {
      at = i; const r = rows[i], px = x(day(r[0]));
      rule.setAttribute('x1', px); rule.setAttribute('x2', px);
      dot.setAttribute('cx', px); dot.setAttribute('cy', y(r[1]));
      rule.setAttribute('visibility', 'visible'); dot.setAttribute('visibility', 'visible');
      tip.replaceChildren(el('b', `${r[1]} lb`), `${show(r[0])}, best set ${r[2]} lb × ${r[3]}`);
      tip.hidden = false;
      tip.style.left = clamp(px - tip.offsetWidth / 2, 0, W - tip.offsetWidth) + 'px';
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
      if (step) { e.preventDefault(); mark(clamp(at + step, 0, rows.length - 1)); }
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
  scene(plot.closest('.track'), p => reveal(p));
  let w = plot.clientWidth, h = plot.clientHeight;
  new ResizeObserver(() => { if (plot.clientWidth !== w || plot.clientHeight !== h) { w = plot.clientWidth; h = plot.clientHeight; draw(); } }).observe(plot);
}

/* ---------- MoneyMate: screens that lift apart into layers ---------- */
{
  const W = 860, H = 1660;
  const screens = [
    ['assets/moneymate-dashboard.webp', [[32, 140, 796, 188], [32, 356, 386, 126], [442, 356, 386, 126], [32, 510, 386, 126], [442, 510, 386, 126], [32, 664, 796, 534]]],
    ['assets/moneymate-analytics.webp', [[32, 140, 796, 438], [32, 606, 386, 126], [442, 606, 386, 126], [32, 760, 386, 126], [442, 760, 386, 126], [32, 914, 796, 410]]]
  ];
  const phones = screens.map(([src, cuts]) => {
    const ph = el('div', null, 'phone');
    ph.append(el('i'));
    const base = el('span', null, 'base');
    base.style.cssText = `background:url(${src}) 0 0/100% 100%`;
    ph.append(base);
    const layers = cuts.map(([x, y, w, h]) => {
      const box = `left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%;border-radius:${28 / w * 100}%/${28 / h * 100}%;`;
      const s = el('span'), hole = el('span', null, 'hole'); // hole: what the layer leaves behind
      hole.style.cssText = box;
      ph.append(hole);
      s.style.cssText = `${box}background:url(${src}) ${x / (W - w) * 100}% ${y / (H - h) * 100}%/${W / w * 100}% ${H / h * 100}%`;
      ph.append(s);
      return s;
    });
    $('phones').append(ph);
    return { ph, layers };
  });
  scene($('phones').closest('.track'), p => {
    const up = ease(part(p, 0, .75)), lift = Math.sin(part(p, .12, .92) * Math.PI);
    phones.forEach(({ ph, layers }, i) => {
      const s = i ? 1 : -1;
      ph.style.transform = `translateY(${mix(120, i ? 22 : -22, up)}px) rotateX(${mix(58, 4, up)}deg) rotateY(${mix(0, s * -9, up)}deg) rotateZ(${mix(-32, 0, up)}deg) scale(${mix(.86, 1, up)})`;
      layers.forEach((l, j) => { l.style.transform = `translateZ(${lift * (34 + (j * 37 % 5) * 24) + 1}px)`; });
    });
  });
}

/* ---------- Experience line and contact card ---------- */
{
  const jobs = document.querySelector('.jobs'), items = [...jobs.children];
  scene(jobs, p => {
    jobs.style.setProperty('--p', p);
    items.forEach(li => li.classList.toggle('on', p >= 1 || li.offsetTop + 38 < p * jobs.offsetHeight));
  }, { flow: true });

  const badge = $('badge');
  if (motion) {
    scene(badge.closest('section'), p => {
      const o = 1 - ease(clamp(p * 1.7));
      badge.style.transform = `translateY(${o * 90}px) rotateX(${o * 58}deg) rotateY(${mix(-9, -34, o)}deg) rotateZ(${mix(3, 16, o)}deg)`;
    }, { flow: true });
  }
}

/* ---------- Ambient light and nav ---------- */
{
  const links = [...document.querySelectorAll('.bar nav a')];
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    root.style.setProperty('--glow', e.target.dataset.glow);
    const id = e.target.closest('.projects') ? 'projects' : e.target.id;
    links.forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }), { rootMargin: '-50% 0px -49% 0px' });
  document.querySelectorAll('[data-glow]').forEach(s => seen.observe(s));
}

/* ---------- Dialogs and copy ---------- */
{
  const view = $('viewer'), big = view.querySelector('img');
  document.querySelectorAll('[data-shot]').forEach(b => b.addEventListener('click', () => {
    big.src = b.dataset.shot; big.alt = b.dataset.alt; view.showModal();
  }));
  $('show-sql').addEventListener('click', () => $('sql').showModal());
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('.btn')) d.close(); }));
  $('copy').addEventListener('click', async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText('ayonr1@umbc.edu'); b.textContent = 'Email copied'; }
    catch { b.textContent = 'Select the address above'; }
    setTimeout(() => { b.textContent = 'Copy email'; }, 2500);
  });
}
