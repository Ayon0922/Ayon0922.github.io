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
const out = t => 1 - (1 - t) ** 3;
const mix = (a, b, t) => a + (b - a) * t;
const RAW = ['RL 91071', '6/12 - 3:05PM', 'Taylor', '15:20:30', 'Reslife 91001', 'June 19', 'Ravi', '2/30/2026', 'rl-91078', '6/14 19:25', 'jordan', 'RL91085', 'CONFC 91064', '2026-06-10', 'Quinn', 'see notes'];
const BAD = new Set(['15:20:30', '2/30/2026', 'RL91085', 'see notes']);

/* ---------- Poster words: fitted to the page, split into letters ---------- */
const words = [...document.querySelectorAll('.word')];
words.forEach(w => {
  let i = 0;
  const split = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 1) return split(n);
    const bits = [...n.data].map(ch => { if (ch === ' ') return ' '; const s = el('i', ch); s.style.setProperty('--i', i++); return s; });
    n.replaceWith(...bits);
  });
  split(w);
  // On phones a two-word title sits on two lines
  if (!w.querySelector('.w') && w.textContent.includes(' ')) {
    const at = [...w.childNodes].findIndex(n => n.nodeType === 3), a = el('span', null, 'w'), b = el('span', null, 'w');
    const kids = [...w.childNodes];
    a.append(...kids.slice(0, at)); b.append(...kids.slice(at + 1));
    w.replaceChildren(a, ' ', b);
  }
});
const fit = () => {
  const W = root.clientWidth, H = innerHeight, small = W <= 900;
  words.forEach(w => {
    w.style.fontSize = '100px';
    const range = document.createRange();
    const wide = n => { range.selectNodeContents(n); return [...n.querySelectorAll('i')].reduce((m, i) => Math.max(m, i.offsetLeft + i.offsetWidth), 0) - n.querySelector('i').offsetLeft; };
    const g = parseFloat(getComputedStyle(root).getPropertyValue('--g')) || 0;
    const room = w.parentElement.clientWidth - 2 * (small ? 18 : clamp(W * .028, 18, 40));
    const parts = small ? [...w.querySelectorAll('.w')] : [];
    const widest = parts.length ? Math.max(...parts.map(wide)) : wide(w);
    const cap = small ? H * (parts.length ? (w.closest('.hero') ? .2 : .17) : .3) : H * (w.closest('.contact') ? .32 : .5);
    const quiet = w.closest('.act') ? (small ? .82 : .62) : w.closest('.hero') && !small ? .86 : 1;
    w.style.fontSize = Math.min(room / widest * 100, cap / .8) * quiet + 'px';
    w.parentElement.classList.toggle('two', parts.length > 1);
  });
};
fit();
if (document.fonts) document.fonts.ready.then(fit);

/* ---------- Tape: the raw cells, run past like film ---------- */
const tapes = [...document.querySelectorAll('.tape span')];
tapes.forEach(t => { for (let n = 0; n < 3; n++) RAW.forEach(r => t.append(el('i', r, BAD.has(r) ? 'no' : ''))); });

/* ---------- The card: one object, a new job in every scene ---------- */
const card = $('card'), twin = $('twin'), faces = [...card.querySelectorAll('.face')];
{
  // Lat pulldown, estimated one-rep max for all 44 sessions (assets/workouts.js)
  const log = [158, 165, 138, 115, 120, 178, 165, 200, 173, 165, 200, 154, 200, 190, 210, 205, 178, 173, 208, 195, 185, 200, 173, 215, 190, 215, 210, 205, 173, 190, 114, 154, 173, 200, 173, 160, 187, 215, 200, 173, 190, 161, 154, 173];
  const d = log.map((v, i) => `${i ? 'L' : 'M'}${(i / (log.length - 1) * 376 + 2).toFixed(1)} ${(126 - (v - 110) / 108 * 120).toFixed(1)}`).join('');
  card.querySelector('.f4 path').setAttribute('d', d);
  card.querySelector('.f4 path').setAttribute('pathLength', 1);
  const copy = card.querySelector('.f3').cloneNode(true);
  copy.querySelector('s').textContent = 'Rejected';
  twin.append(copy);
}
faces.forEach((n, i) => { n.style.transform = `rotateY(${i % 2 * 180}deg) translateZ(4px)`; });
twin.firstChild.style.transform = 'translateZ(4px)';
const slots = [...document.querySelectorAll('.slot')];
const acts = slots.map(s => s.closest('section'));

/* What floats around the card in each act */
const bitsOf = id => $(id).querySelector('.bits');
const few = root.clientWidth <= 900;
const spot = (i, n) => { // places beside the card
  if (few) return [(i % 2 ? 1 : -1) * (.34 + (i % 3) * .1), (i < n / 2 ? -.5 - (i % 4 >> 1) * .15 : .5 + (i % 4 >> 1) * .17)];
const row = i >> 1, rows = Math.max(n / 2 - 1, 1); // two loose columns, clear of the title
  return [(i % 2 ? 1 : -1) * (.92 + (row % 2) * .46), -.36 + row / rows * .74];
};
const cells = (few ? ['15:20:30', 'June 19', 'RL 91071', 'see notes', 'Ravi', '2/30/2026', 'rl-91078', 'Quinn'] : ['15:20:30', 'June 19', 'Ravi', 'Reslife 91001', 'RL 91071', 'rl-91078', 'jordan', '2026-06-10', 'RL91085', 'see notes']).map((raw, i) => { const n = el('div', raw, 'bit'); bitsOf('card-tracker').append(n); return { n, raw, bad: BAD.has(raw), at: spot(i, few ? 8 : 10), r: (i * 47 % 16) - 8 }; });
const SPEND = [['Weis Markets', '$46.12', '#34d399'], ['Lyft', '$14.20', '#38bdf8'], ['Netflix', '$15.49', '#a78bfa'], ['DoorDash', '$23.40', '#fb923c'], ['Iron House Gym', '$30.00', '#22d3ee'], ['Amazon', '$38.99', '#fbbf24'], ['AMC', '$24.50', '#f472b6'], ['Shell', '$34.20', '#38bdf8']];
const spends = SPEND.slice(0, 6).map(([name, amount, c], i) => { const n = el('div', null, 'bit'), b = el('b'); b.style.background = c; n.append(b, `${name}  ${amount}`); bitsOf('moneymate').append(n); return { n, at: few ? [(i % 2 ? .3 : -.3), .62 + (i >> 1) * .2] : spot(i, 6), r: (i * 31 % 8) - 4 }; });
const stat = (big, small) => { const n = el('div', null, 'stat'), s = el('strong', big); n.append(s, small); bitsOf('basic-needs').append(n); return s; };
const rowsN = stat('10,000', 'rows checked and saved'), rowsT = stat('8.1 s', 'of a 10 s target');

const place = (list, slot, pin, draw) => {
  const s = slot.getBoundingClientRect(), b = pin.getBoundingClientRect(), W = pin.clientWidth;
  const cx = s.left - b.left + s.width / 2, cy = s.top - b.top + s.height / 2, w = s.width;
  list.forEach((c, i) => {
    c.w ||= c.n.offsetWidth; c.h ||= c.n.offsetHeight;
    const x = clamp(cx + c.at[0] * Math.max(w, W * .2), c.w / 2 + 8, W - c.w / 2 - 8), y = cy + c.at[1] * w * .72;
    const [t, rot, size, o] = draw(c, i);
    c.n.style.transform = `translate(${mix(x, cx, t) - c.w / 2}px,${mix(y, cy, t) - c.h / 2}px) rotate(${rot}deg) scale(${size})`;
    c.n.style.opacity = o;
  });
};
const SCENES = {
  'card-tracker': (p, slot, pin) => place(cells, slot, pin, (c, i) => {
    const at = .2 + (i % 8) * .05, t = part(p, at, at + .22), no = c.bad && p > at;
    c.n.classList.toggle('no', no);
    return c.bad ? [0, c.r, 1 + .06 * part(p, at, at + .08), 1]
      : [t * t, c.r * (1 - t), 1 - t * .7, 1 - part(t, .85, 1)];
  }),
  'basic-needs': p => {
    const t = part(p, .08, .62);
    rowsN.textContent = Math.round(t * 10000).toLocaleString('en-US');
    rowsT.textContent = (t * 8.1).toFixed(1) + ' s';
    faces[2].style.setProperty('--hide', ease(part(p, .2, .7)));
  },
  parking: p => {
    const s = part(p, .42, .5);
    faces[3].style.setProperty('--so', s ? 1 : 0); faces[3].style.setProperty('--st', mix(2.2, 1, out(s)));
  },
  workout: p => { const path = faces[4].querySelector('path'); path.style.strokeDasharray = 1; path.style.strokeDashoffset = 1 - part(p, .05, .75); },
  moneymate: (p, slot, pin) => place(spends, slot, pin, (c, i) => { const t = out(part(p, .08 + i * .05, .4 + i * .05)); return [1 - t, c.r * t + (1 - t) * 40, mix(.3, 1, t), part(t, 0, .12)]; })
};

if (motion) {
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  words.forEach(w => seen.observe(w));

  const pins = acts.map(a => a.querySelector('.pin'));
  const tilt = [-5, 3, -3, 2, -3, 3, -5];             // resting angle in each scene
  const state = acts.map(() => ({ p: 0, e: 0, done: false }));
  const born = performance.now();
  let mx = 0, my = 0, tx = 0, ty = 0, busy = false, still = 0;

  const measure = () => {
    fit();
    pins.forEach(p => {
      if (!p) return;
      const a = p.parentElement;
      a.classList.remove('tall');
      a.style.setProperty('--ph', p.scrollHeight + 'px');
      a.classList.toggle('tall', p.scrollHeight > innerHeight * 1.14); // too tall to pin: play while it passes
    });
    [...cells, ...spends].forEach(c => { c.w = c.h = 0; });
  };
  const frame = () => {
    const H = innerHeight, W = root.clientWidth;
    let moved = false;
    const top = acts.map(a => a.getBoundingClientRect());
    acts.forEach((a, k) => {                            // ease progress toward the scroll position
      const s = state[k], r = top[k];
      const wantP = s.done ? 1 : a.classList.contains('tall') ? clamp((H * .3 - r.top) / (H * .55)) : r.height > H + 40 && pins[k] ? clamp(-r.top / (r.height - pins[k].offsetHeight)) : 0;
      const wantE = k ? clamp(1 - r.top / H) : 1;
      for (const [key, want] of [['p', wantP], ['e', wantE]]) {
        const d = want - s[key];
        if (Math.abs(d) > .0006) { s[key] += d * .2; moved = true; } else s[key] = want;
      }
    });
    let k = 0;
    while (k < acts.length - 1 && state[k + 1].e > 0) k++;
    const s = state[k], e = ease(s.e), b = slots[k].getBoundingClientRect(), prev = k ? slots[k - 1].getBoundingClientRect() : b;
    const gap = k ? (top[k].top - top[k - 1].bottom) / H : 0;
    const near = gap < .2, t = near ? e : 1;            // next door: hand over. Across a demo: arrive fresh.
    // Leaving for a demo, the card clears out faster than the page does
    const away = k < acts.length - 1 && top[k + 1].top - top[k].bottom > H * .2 ? clamp((H - top[k].bottom) / (H * .5)) : 0;
    const hump = Math.sin(Math.PI * clamp(s.e));
    const cx = mix(prev.left + prev.width / 2, b.left + b.width / 2, t), cy = mix(prev.top + prev.height / 2, b.top + b.height / 2, t);
    const intro = 1 - out(clamp((performance.now() - born - 250) / 1200));
    const angle = 180 * (k ? k - 1 + e : 0) - (k ? 0 : intro * 180);
    const size = mix(prev.width, b.width, t) / 440 * (1 + (near ? .1 : .05) * hump);
    tx += (mx - tx) * .1; ty += (my - ty) * .1;
    const rz = mix(tilt[Math.max(k - 1, 0)], tilt[k], e) + hump * (k % 2 ? 9 : -9), rx = 4 - ty * 6 + hump * 12, ry = angle + tx * 7 + (s.p - .5) * 8 * (k ? 1 : 0);
    const shown = cy > -H * .5 && cy < H * 1.5;
    card.style.visibility = shown ? '' : 'hidden';
    card.style.transform = `translate3d(${cx}px,${cy + intro * H - away * H * .45}px,0) rotateX(${rx}deg) rotateZ(${rz}deg) rotateY(${ry}deg) scale(${size})`;
    const f = angle / 180;
    faces.forEach((n, i) => { const on = Math.abs(f - i) < 1 || (f < 0 && i < 2); n.style.display = on ? '' : 'none'; });
    acts.forEach((a, i) => { const go = SCENES[a.id]; if (go && top[i].top < H && top[i].bottom > 0) go(state[i].p, slots[i], pins[i]); });

    // Parking: a second request for the same spot, thrown out by the first
    const q = state[3].p, park = top[3], ps = slots[3].getBoundingClientRect(), live = (park.top < 1 || acts[3].classList.contains('tall')) && park.bottom > H * .3 && q > 0;
    twin.style.visibility = live ? '' : 'hidden';
    if (live) {
      const small = W <= 900;
      twin.style.zIndex = small ? 1 : '';
      const hit = part(q, .05, .42), off = out(part(q, .42, .8)), z = ps.width / 440;
      const x = ps.left + ps.width / 2 + (1 - hit * hit) * W * .8 + ps.width * .16 * hit * (1 - off) + off * (small ? ps.width * .34 : ps.width * .98);
      const y = ps.top + ps.height / 2 - ps.height * .1 * hit + off * (small ? ps.height * .6 : -ps.height * .12);
      twin.style.transform = `translate3d(${x}px,${y}px,${small ? 60 : -40}px) rotateX(6deg) rotateZ(${mix(-8, 3, hit) + off * 7}deg) rotateY(${off * 14}deg) scale(${z * mix(1, small ? .6 : .84, off)})`;
      const st = part(q, .5, .58), face = twin.firstChild;
      face.style.setProperty('--so', st ? 1 : 0); face.style.setProperty('--st', mix(2.4, 1, out(st)));
    }
    tapes.forEach((n, i) => { const r = n.parentElement.getBoundingClientRect(); if (r.top < H + 60 && r.bottom > -60) n.style.transform = `translateX(${(i % 2 ? -900 : -120) + (i % 2 ? 1 : -1) * (H - r.top) * .25}px)`; });

    if (moved || intro > 0 || Math.abs(mx - tx) + Math.abs(my - ty) > .004) still = 0; else still++;
    if (still < 3) requestAnimationFrame(frame); else busy = false;
  };
  const wake = () => { still = 0; if (!busy) { busy = true; requestAnimationFrame(frame); } };
  measure(); wake();
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { measure(); wake(); });
  addEventListener('load', () => { measure(); wake(); });
  if (document.fonts) document.fonts.ready.then(() => { measure(); wake(); });
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; wake(); });
  root.addEventListener('pointerleave', () => { mx = my = 0; wake(); });

  // A link straight to a project shows its finished scene, not the first frame of it
  const finish = hash => { const i = acts.findIndex(a => '#' + a.id === hash); if (i > 0 && pins[i]) { state[i].done = true; wake(); } };
  addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a) finish(a.hash); });
  addEventListener('hashchange', () => finish(location.hash));
  finish(location.hash);
} else {
  // No motion: each scene gets its own card, already finished
  const still = () => slots.forEach((s, i) => {
    const f = s.firstChild || faces[i].cloneNode(true);
    f.style.cssText = `display:flex;transform:scale(${s.clientWidth / 440})`;
    f.style.setProperty('--hide', 1);
    s.style.overflow = 'visible';
    if (!s.firstChild) s.append(f);
  });
  const settle = () => { fit(); still(); [...cells, ...spends].forEach(c => { c.w = c.h = 0; }); acts.forEach((a, i) => { if (/tracker|money/.test(a.id)) SCENES[a.id](1, slots[i], a.querySelector('.pin')); }); };
  settle();
  addEventListener('resize', settle);
  if (document.fonts) document.fonts.ready.then(settle);
}

/* ---------- Top bar takes the ground it sits on ---------- */
{
  const bar = document.querySelector('.bar'), links = [...bar.querySelectorAll('nav a[href^="#"]')];
  const grounds = [...document.querySelectorAll('[data-ground]')];
  const under = () => { const s = grounds.filter(g => g.getBoundingClientRect().top <= 30).pop() || grounds[0]; bar.dataset.on = s.dataset.ground; };
  under();
  addEventListener('scroll', under, { passive: true });
  addEventListener('resize', under);
  addEventListener('load', under);
  const here = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const id = e.target.closest('.projects') ? 'projects' : e.target.id;
    links.forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }), { rootMargin: '-50% 0px -49% 0px' });
  grounds.forEach(s => here.observe(s));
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


/* ---------- Demos that open on request ---------- */
document.querySelectorAll('.opener button').forEach(b => b.addEventListener('click', () => {
  const box = $(b.getAttribute('aria-controls')), show = box.hidden;
  box.hidden = !show;
  b.setAttribute('aria-expanded', show);
  b.textContent = show ? 'Close demo' : 'Try it';
  if (show && motion) box.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
}));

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

