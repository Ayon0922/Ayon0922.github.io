'use strict';
/* Hands-on demos for parking, workout and MoneyMate.
   The rules come from assets/rules.js. $, el, clamp and motion come from script.js. */

const wait = ms => new Promise(r => setTimeout(r, motion ? ms : 0));

/* ---------- Parking: book a spot, or send two requests at once ---------- */
{
  const { findOverlap } = window.Rules;
  const SLOTS = 20; // half hours from 8 AM to 6 PM
  const clock = s => { const h = 8 + (s >> 1); return `${(h + 11) % 12 + 1}${s % 2 ? ':30' : ''} ${h < 12 ? 'AM' : 'PM'}`; };
  const span = r => `${clock(r.start)} to ${clock(r.end)}`;
  const first = () => [[1, 2, 6], [1, 11, 15], [2, 4, 9], [3, 0, 4], [3, 8, 12], [3, 15, 18], [4, 6, 10], [4, 13, 20]].map(([spot, start, end]) => ({ spot, start, end }));
  let saved = first(), want = { spot: 2, start: 11, end: 15 }, busy = false;

  const board = $('board'), says = $('b-says'), rows = {};
  const hours = el('div', null, 'hours');
  for (let h = 0; h <= 10; h += 2) { const [n, half] = clock(h * 2).split(' '), s = el('span', n); s.append(el('small', ' ' + half)); s.style.left = h * 10 + '%'; hours.append(s); }
  board.append(hours);
  for (let i = 1; i <= 4; i++) {
    const row = el('div', null, 'row');
    row.append(el('b', `Spot ${i}`), rows[i] = el('div', null, 'slots'));
    rows[i].dataset.spot = i;
    board.append(row);
    $('b-spot').append(new Option(i));
  }
  for (let s = 0; s <= SLOTS; s++) {
    if (s < SLOTS) $('b-from').append(new Option(clock(s), s));
    if (s) $('b-to').append(new Option(clock(s), s));
  }

  const block = (r, cls, text) => {
    const b = el('i', null, `bk ${cls}`);
    if (text) b.append(el('span', text));
    b.style.left = r.start / SLOTS * 100 + '%';
    b.style.width = (r.end - r.start) / SLOTS * 100 + '%';
    rows[r.spot].append(b);
    return b;
  };
  let ghost;
  const draw = () => {
    for (const i in rows) rows[i].replaceChildren();
    saved.forEach(r => { r.node = block(r, r.twin ? `mine twin ${r.twin}` : r.mine ? 'mine' : '', r.twin ? r.twin.toUpperCase() : r.mine ? 'Yours' : 'Booked'); });
    ghost = block(want, 'ghost');
    ghost.hidden = saved.some(r => r.twin && r.spot === want.spot && r.start === want.start && r.end === want.end);
    $('b-spot').value = want.spot; $('b-from').value = want.start; $('b-to').value = want.end;
    board.setAttribute('aria-label', 'Bookings today. ' + [1, 2, 3, 4].map(i => `Spot ${i}: ${saved.filter(r => r.spot === i).sort((a, b) => a.start - b.start).map(span).join(', ')}`).join('. '));
  };
  const tell = (text, kind, extra) => {
    says.className = `verdict ${kind || ''}`;
    says.replaceChildren(el('b', text), extra ? ` ${extra}` : '');
  };
  const refuse = hit => {
    tell(`Double-booking rejected: spot ${want.spot} is already reserved for that window.`, 'bad', `It overlaps the booking from ${span(hit)}.`);
    if (!motion) return;
    ghost.animate([0, -7, 6, -4, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), 380);
    hit.node.animate([{ boxShadow: 'inset 0 0 0 3px #ff8585' }, { boxShadow: 'inset 0 0 0 0 #ff8585' }], 1500);
  };
  const save = (r, twin) => {
    saved.push({ ...r, mine: true, twin });
    draw();
    if (motion) saved.at(-1).node.animate([{ transform: 'scale(1.06)', filter: 'brightness(1.5)' }, { transform: 'none', filter: 'none' }], { duration: 420, easing: 'ease-out' });
  };

  const choose = next => { if (busy) return; want = next; draw(); tell(`Spot ${want.spot}, ${span(want)}.`, '', 'Ready to send.'); };
  $('b-spot').addEventListener('change', e => choose({ ...want, spot: +e.target.value }));
  $('b-from').addEventListener('change', e => { const start = +e.target.value, len = want.end - want.start; choose({ ...want, start, end: Math.min(start + len, SLOTS) }); });
  $('b-to').addEventListener('change', e => { const end = +e.target.value; choose({ ...want, end, start: Math.min(want.start, end - 1) }); });

  // On the grid: tap to move the request, drag to set its length
  let from = null;
  const slotAt = (e, row) => { const r = row.getBoundingClientRect(); return clamp(Math.floor((e.clientX - r.left) / r.width * SLOTS), 0, SLOTS - 1); };
  board.addEventListener('pointerdown', e => {
    const row = e.target.closest('.slots');
    if (!row || busy || e.button) return;
    from = { row, slot: slotAt(e, row), spot: +row.dataset.spot };
    const len = want.end - want.start, start = Math.min(from.slot, SLOTS - len);
    choose({ spot: from.spot, start, end: start + len });
  });
  addEventListener('pointermove', e => {
    if (!from) return;
    const s = slotAt(e, from.row);
    if (s === from.slot && !from.moved) return;
    from.moved = true;
    const next = { spot: from.spot, start: Math.min(s, from.slot), end: Math.max(s, from.slot) + 1 };
    if (next.start !== want.start || next.end !== want.end) choose(next);
  });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { from = null; }));

  $('book-form').addEventListener('submit', e => {
    e.preventDefault();
    if (busy) return;
    const hit = findOverlap(saved, want);
    if (hit) return refuse(hit);
    save(want);
    tell(`Saved. Spot ${want.spot} is yours from ${span(want)}.`, 'good', 'Now try a time that overlaps it.');
  });

  /* Two requests for the same window. Each checks against what is saved at the moment it checks. */
  const lanes = [$('req-a'), $('req-b')];
  const steps = (lane, list) => {
    const run = el('div', null, 'run');
    list.forEach(([a, b, text, cls]) => {
      const s = el('span', text, cls || '');
      s.style.left = a + '%'; s.style.width = b - a + '%';
      run.append(s);
    });
    lane.replaceChildren(run);
    return run;
  };
  const idle = () => { lanes[0].replaceChildren(el('p', 'Both ask for the outlined time.')); lanes[1].replaceChildren(el('p', 'Only one should get it.')); };
  const race = async () => {
    if (busy) return;
    busy = true;
    $('book').classList.add('busy');
    const lock = $('b-lock').checked, r = { ...want }, hit = findOverlap(saved, r), T = 4200;
    tell(`Two requests for spot ${r.spot}, ${span(r)}.`);
    const A = [], B = [];
    if (lock) {
      A.push([0, 14, 'Lock', 'key'], [14, 34, 'Check']);
      if (hit) A.push([34, 58, 'Rejected', 'bad']); else A.push([34, 50, 'Save'], [50, 74, 'Booked', 'good']);
      const go = hit ? 34 : 50; // the lock is released when A finishes
      B.push([3, go, 'Waiting', 'wait'], [go, go + 22, 'Check'], [go + 22, go + 46, 'Rejected', 'bad']);
    } else {
      A.push([0, 30, 'Check']); B.push([5, 35, 'Check']);
      if (hit) { A.push([30, 54, 'Rejected', 'bad']); B.push([35, 59, 'Rejected', 'bad']); }
      else { A.push([30, 46, 'Save'], [46, 70, 'Booked', 'good']); B.push([35, 51, 'Save'], [51, 75, 'Booked', 'good']); }
    }
    [A, B].forEach((list, i) => {
      const run = steps(lanes[i], list);
      if (motion) run.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], T);
    });
    if (hit) {
      await wait(T * (lock ? .56 : .35));
      refuse(hit);
      says.append(' Both requests were turned away.');
    } else if (lock) {
      await wait(T * .5); save(r);
      await wait(T * .22); refuse(saved.at(-1));
      tell('Request A is booked. Request B is rejected.', 'good', 'B had to wait for the lock, so by the time it checked, A was already saved.');
    } else {
      await wait(T * .46); save(r, 'a');
      await wait(T * .05); save(r, 'b');
      tell('Both are booked, for the same spot.', 'bad', 'Neither request could see the other, because neither had saved yet. The lock is what stops this.');
    }
    await wait(500);
    busy = false;
    $('book').classList.remove('busy');
  };
  $('b-race').addEventListener('click', race);
  $('b-lock').addEventListener('change', e => tell(e.target.checked ? 'Lock on.' : 'Lock off.', '', e.target.checked ? 'The second request has to wait for the first.' : 'Both requests can check at the same time.'));
  $('b-reset').addEventListener('click', () => { if (busy) return; saved = first(); draw(); idle(); tell('Your bookings are cleared.'); });
  idle();
  draw();
}

/* ---------- Workout: the next set, and the bar loaded for it ---------- */
{
  const { repRange, e1rm, nextSet } = window.Rules;
  const NS = 'http://www.w3.org/2000/svg';
  const put = (into, tag, at, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in at) n.setAttribute(k, at[k]);
    if (text != null) n.textContent = text;
    into.append(n);
    return n;
  };
  // Each lift starts here, and the same rules carry it forward three sessions
  const LIFTS = { 'Squat': [175, 7], 'Barbell bench press': [130, 7], 'Deadlift': [215, 7], 'Overhead press': [90, 7], 'Barbell row': [105, 11], 'Incline barbell bench press': [95, 11] };
  Object.keys(LIFTS).forEach(k => $('l-name').append(new Option(k)));
  const PLATES = [[45, 24, 150, '#ff7a6b'], [25, 21, 122, '#ffa595'], [10, 17, 92, '#ffd0c5'], [5, 13, 70, '#c3cbdf'], [2.5, 11, 54, '#929cb6'], [1.25, 9, 42, '#6b7799']];
  const load = weight => {
    let side = (weight - 45) / 2;
    const on = [];
    PLATES.forEach(p => { while (side >= p[0] - .001) { on.push(p); side -= p[0]; } });
    return on;
  };

  const bar = $('bar');
  put(bar, 'rect', { x: 20, y: 83, width: 600, height: 10, rx: 5, fill: '#8b96b3' });
  put(bar, 'rect', { x: 214, y: 84.5, width: 212, height: 7, fill: '#5d6886' });
  [206, 424].forEach(x => put(bar, 'rect', { x, y: 74, width: 10, height: 28, rx: 3, fill: '#aeb8d2' }));
  const rack = put(bar, 'g', {});
  let shown = [];
  const fit = () => {
    const x = shown.reduce((s, p) => s + p[1] + 3, 3);
    const half = bar.clientWidth < 480 ? Math.max(205, 114 + x + 20) : 320; // closer view on phones
    bar.setAttribute('viewBox', `${320 - half} 0 ${half * 2} 176`);
  };
  const loadBar = weight => {
    const plates = load(weight);
    const same = plates.findIndex((p, i) => p !== shown[i]), keep = same < 0 ? plates.length : same;
    bar.setAttribute('aria-label', plates.length ? `Barbell with ${plates.map(p => p[0]).join(', ')} pounds on each side` : 'Empty 45 pound barbell');
    if (keep === plates.length && shown.length === plates.length) return;
    rack.replaceChildren();
    let x = 3;
    plates.forEach(([lb, w, h, fill], i) => {
      [-1, 1].forEach(dir => {
        const g = put(rack, 'g', {}), left = dir < 0 ? 206 - x - w : 434 + x;
        put(g, 'rect', { x: left, y: 88 - h / 2, width: w, height: h, rx: 5, fill });
        if (w > 15) put(g, 'text', { transform: `translate(${left + w / 2 + 5} 88) rotate(-90)`, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 650, fill: '#2a0d08' }, lb);
        if (motion && i >= keep) g.animate([{ transform: `translateX(${dir * 150}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: (i - keep) * 90, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' });
      });
      x += w + 3;
    });
    shown = plates;
    fit();
  };

  let past = [], last, next;
  const SHOW = 9;
  const trail = () => {
    const box = $('trail'), W = box.clientWidth, H = 150;
    if (!W) return;
    const all = [...past, last, next].slice(-SHOW);
    const lo = Math.min(...all.map(s => s.weight)), hi = Math.max(...all.map(s => s.weight), lo + 15);
    const R = W < 420 ? 12 : 15, x = i => R + 2 + i * (W - 2 * R - 4) / (SHOW - 1), y = v => H - R - 22 - (v - lo) / (hi - lo) * (H - 2 * R - 46);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Sessions so far: ' + all.map((s, i) => `${s.weight} pounds for ${s.reps}${i === all.length - 1 ? ', next' : ''}`).join('; '));
    all.forEach((s, i) => {
      if (i) put(svg, 'line', { x1: x(i - 1), y1: y(all[i - 1].weight), x2: x(i), y2: y(s.weight), stroke: '#ff7a6b', 'stroke-width': 2, 'stroke-opacity': i === all.length - 1 ? .5 : 1, ...(i === all.length - 1 && { 'stroke-dasharray': '4 5' }) });
    });
    all.forEach((s, i) => {
      const to = i === all.length - 1;
      put(svg, 'circle', { cx: x(i), cy: y(s.weight), r: R, fill: to ? '#12182a' : '#ff7a6b', ...(to && { stroke: '#ff7a6b', 'stroke-width': 2, 'stroke-dasharray': '4 4' }) });
      put(svg, 'text', { x: x(i), y: y(s.weight) + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 650, fill: to ? '#fff' : '#2a0d08' }, s.reps);
      const under = !to && all[i + 1].weight > s.weight; // keep the label off a rising line
      if (!i || all[i - 1].weight !== s.weight) put(svg, 'text', { x: clamp(x(i), 26, W - 26), y: y(s.weight) + (under ? R + 17 : -R - 8), 'text-anchor': 'middle', 'font-size': 13, fill: '#c3cbdf' }, `${s.weight} lb`);
    });
    box.replaceChildren(svg);
  };

  const feel = v => ({ 10: 'nothing left', 9.5: 'almost nothing left', 9: 'one rep left', 8.5: 'one or two reps left', 8: 'two reps left', 7.5: 'two or three reps left', 7: 'three reps left' }[v] || 'four or more reps left');
  const update = () => {
    const range = repRange($('l-name').value), [min, max] = range;
    last = { weight: +$('l-w').value, reps: +$('l-r').value, rpe: +$('l-e').value };
    next = nextSet(last, range);
    $('l-et').textContent = `${last.rpe} out of 10, ${feel(last.rpe)}`;
    $('l-big').textContent = `Next: ${next.weight} lb × ${next.reps}`;
    $('l-why').textContent = {
      hold: 'That was close to your limit. Repeat it until it feels easier.',
      rep: `Same weight, one more rep. The weight goes up once you reach ${max}.`,
      weight: `You reached ${max} reps, the top of the target. Add about 5% and start again at ${min}.`
    }[next.rule] + ` Your estimated one-rep max is ${e1rm(last.weight, last.reps).toFixed(1)} lb.`;
    loadBar(next.weight);
    trail();
  };
  // Keep typed values on numbers a real bar can hold
  const tidy = n => {
    const step = +n.step, v = n.value === '' ? +n.min : +n.value;
    n.value = clamp(Math.round(v / step) * step, +n.min, +n.max);
  };
  const pick = () => {
    const [weight, reps] = LIFTS[$('l-name').value], range = repRange($('l-name').value);
    let s = { weight, reps };
    past = [];
    for (let i = 0; i < 3; i++) { past.push(s); s = nextSet(s, range); }
    $('l-w').value = s.weight; $('l-r').value = s.reps; $('l-e').value = 8;
    update();
  };
  const edited = n => { tidy(n); if (n.id === 'l-w') past = []; update(); }; // a new weight starts a new trail
  $('l-name').addEventListener('change', pick);
  [$('l-w'), $('l-r')].forEach(n => n.addEventListener('change', () => edited(n)));
  $('l-e').addEventListener('input', update);
  $('lift-form').addEventListener('click', e => {
    const b = e.target.closest('[data-by]');
    if (!b) return;
    const n = $(b.dataset.for);
    n.value = +n.value + +b.dataset.by;
    edited(n);
  });
  $('lift-form').addEventListener('submit', e => {
    e.preventDefault();
    [$('l-w'), $('l-r')].forEach(tidy); update();
    past.push(last);
    $('l-w').value = next.weight; $('l-r').value = next.reps; $('l-e').value = 8;
    update();
  });
  pick();
  let w = $('trail').clientWidth;
  new ResizeObserver(() => { if ($('trail').clientWidth !== w) { w = $('trail').clientWidth; fit(); trail(); } }).observe($('trail'));
}

/* ---------- MoneyMate: a working slice of the app ---------- */
{
  const { categorize, displayName, forecast, detectRecurring } = window.Rules;
  const TODAY = '2026-07-13', DAY = 13, LEFT = 19, START = 540;
  const CATS = {
    food: ['Food', '#fb923c', 120, true], groceries: ['Groceries', '#34d399', 200], goingout: ['Going out', '#f472b6', 60, true], transport: ['Transport', '#38bdf8', 80],
    bills: ['Bills', '#a78bfa', 60], shopping: ['Shopping', '#fbbf24', 80, true], health: ['Health', '#22d3ee', 50]
  };
  // Six months of made-up charges: [bank line, category, [date, amount], ...]
  const monthly = (day, amount) => ['02', '03', '04', '05', '06', '07'].map(m => [`${m}-${day}`, amount]);
  const SAMPLE = [
    ['NETFLIX.COM', 'bills', ...monthly('02', 15.49)],
    ['IRON HOUSE GYM', 'health', ...monthly('05', 30)],
    ['SPOTIFY USA', 'bills', ...monthly('09', 5.99)],
    ['CHIPOTLE 1123', 'food', ['01-30', 11.45], ['02-11', 13.2], ['02-14', 12.85], ['03-20', 11.45], ['04-02', 14.1], ['04-23', 12.85], ['05-17', 11.45], ['05-21', 13.2], ['06-19', 12.85], ['07-03', 12.85], ['07-12', 14.6]],
    ['SHELL OIL 57442', 'transport', ['02-06', 31.4], ['03-01', 36.75], ['03-13', 28.9], ['04-20', 35.1], ['05-08', 33.6], ['06-15', 30.25], ['07-06', 34.2]],
    ['WEIS MARKETS 118', 'groceries', ['01-25', 48.1], ['02-08', 61.9], ['02-27', 39.45], ['03-15', 57.2], ['04-05', 66.3], ['04-19', 43.75], ['05-10', 52.6], ['05-30', 60.05], ['06-14', 47.35], ['07-01', 62.18], ['07-10', 54.3]],
    ['AMZN MKTP US', 'shopping', ['03-09', 21.99], ['05-02', 64.5], ['07-08', 47.99]],
    ['AMC 4410', 'goingout', ['04-11', 16.5], ['07-11', 24.5]],
    ['STARBUCKS 7731', 'food', ['06-28', 6.45], ['07-13', 6.45]]
  ];
  const sample = () => SAMPLE.flatMap(([note, cat, ...days]) => days.map(([d, amount]) => ({ type: 'expense', note, cat, amount, date: `2026-${d}` })));
  const LINES = [['DOORDASH*TACO STAND', 23.4], ['SQ *COZY CORNER 0417', 11], ['AMZN MKTP US*2K4RT', 38.99], ['LYFT *RIDE 9PM', 14.2], ['WEIS MARKETS 118', 46.12]];
  let txns = sample();

  const money = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const round = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const dot = cat => { const i = el('i', null, 'dot'); i.style.background = CATS[cat][1]; return i; };
  const month = () => txns.filter(t => t.date.startsWith('2026-07'));
  const sum = list => list.reduce((s, t) => s + t.amount, 0);

  /* The phone */
  const app = $('app'), head = el('p', null, 'app-head'), home = el('div', null, 'screen'), subs = el('div', null, 'screen'), tabs = el('div', null, 'tabs');
  head.append('Money', el('span', 'Mate'));
  const tabHome = el('button', 'Home'), tabSubs = el('button', 'Subscriptions');
  [tabHome, tabSubs].forEach(b => { b.type = 'button'; });
  tabs.append(tabHome, tabSubs);
  app.append(head, home, subs, tabs);
  const open = which => {
    home.hidden = which !== 'home'; subs.hidden = which === 'home';
    tabHome.setAttribute('aria-pressed', which === 'home'); tabSubs.setAttribute('aria-pressed', which !== 'home');
    if (which !== 'home') drawSubs();
  };
  tabHome.addEventListener('click', () => open('home'));
  tabSubs.addEventListener('click', () => open('subs'));

  const bal = el('p', null, 'bal'), balN = el('b');
  bal.append('Current balance', balN);
  const tiles = el('div', null, 'tiles'), tips = el('div', null, 'tips'), caps = el('div', null, 'caps'), recent = el('div', null, 'recent');
  const tile = name => { const p = el('p', name), b = el('b'); p.append(b); tiles.append(p); return b; };
  const spentN = tile('Spent this month'), safeN = tile('Safe per day');
  const bars = {};
  for (const id in CATS) {
    const row = el('p'), track = el('span', null, 'cap'), fill = el('i'), n = el('span', null, 'n');
    fill.style.background = CATS[id][1];
    track.append(fill); row.append(el('span', CATS[id][0]), track, n); caps.append(row);
    bars[id] = { row, fill, n };
  }
  home.append(bal, tiles, tips, caps, recent);

  let shownBal = START, anim = 0;
  const count = to => {
    const a = shownBal, t0 = performance.now(), id = ++anim;
    shownBal = to;
    if (!motion || a === to) { balN.textContent = money(to); return; }
    const step = now => {
      if (id !== anim) return;
      const t = clamp((now - t0) / 600);
      balN.textContent = money(a + (to - a) * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const drawHome = fresh => {
    const m = month(), added = sum(m.filter(t => t.added)), spent = sum(m), balance = START - added;
    const f = forecast({ balance, spent, day: DAY, daysLeft: LEFT });
    count(balance);
    spentN.textContent = round(spent); safeN.textContent = round(f.safe);
    const say = [{
      good: ['good', `On track. At ${round(f.burn)} a day you'll finish the month with about ${round(f.end)}.`],
      tight: ['warn', `Tight. You'll end the month with only ${round(f.end)}. Keep under ${round(f.safe)} a day.`],
      short: ['bad', `At ${round(f.burn)} a day you'll be ${round(-f.end)} short before month-end. Cap spending at ${round(f.safe)} a day.`],
      empty: ['bad', `Your balance is ${money(balance)}. Add income before spending more.`]
    }[f.state]];
    let worst = null;
    for (const id in CATS) {
      const used = sum(m.filter(t => t.cat === id)), [name, , cap, extra] = CATS[id], over = used - cap;
      bars[id].fill.style.width = Math.min(used / cap, 1) * 100 + '%';
      bars[id].n.textContent = `${round(used)} of ${round(cap)}`;
      bars[id].row.classList.toggle('over', over > 0);
      if (over > 0 && (!worst || over > worst.over)) worst = { over, name, extra };
    }
    if (worst) say.push(['warn', `${money(worst.over)} over your ${worst.name} budget. ${worst.extra ? 'That one is easiest to cut.' : 'Trim elsewhere to make up for it.'}`]);
    tips.replaceChildren(...say.map(([k, t]) => el('p', t, k)));
    recent.replaceChildren(...m.map((t, i) => [t, i]).sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1]).slice(0, 2).map(([t]) => {
      const row = el('p'), name = el('span', displayName(t.note));
      name.append(el('small', CATS[t.cat][0]));
      row.append(dot(t.cat), name, el('b', '-' + money(t.amount)));
      if (t === fresh && motion) row.animate([{ transform: 'translateY(-22px)', opacity: 0, background: '#2c4a78' }, { transform: 'none', opacity: 1, background: 'transparent' }], { duration: 700, easing: 'cubic-bezier(.2,.9,.3,1)' });
      return row;
    }));
    if (fresh && motion) bars[fresh.cat].row.animate([{ background: '#2c4a78' }, { background: 'transparent' }], 1200);
  };

  /* Subscriptions: every charge on a six-month line, so the regular ones stand out */
  const drawSubs = () => {
    const found = detectRecurring(txns.map(t => ({ ...t })), TODAY), t1 = Date.parse(TODAY), t0 = t1 - 180 * 864e5;
    const by = {};
    txns.forEach(t => { (by[displayName(t.note)] = by[displayName(t.note)] || []).push(t); });
    const isSub = name => found.some(f => displayName(f.name) === name);
    const list = Object.entries(by).filter(([, ts]) => ts.length > 5).sort((a, b) => isSub(b[0]) - isSub(a[0]) || a[1].length - b[1].length).slice(0, 5);
    const total = el('p', null, 'bal');
    total.append('Subscriptions found', el('b', `${money(found.reduce((s, f) => s + f.monthly, 0))} a month`));
    const rows = list.map(([name, ts], i) => {
      const days = ts.map(t => Date.parse(t.date)).sort((a, b) => a - b), gaps = days.slice(1).map((d, k) => Math.round((d - days[k]) / 864e5));
      const on = isSub(name), row = el('div', null, on ? 'sub on' : 'sub'), line = el('div', null, 'beads');
      const lo = Math.min(...gaps), hi = Math.max(...gaps);
      days.filter(d => d >= t0).forEach((d, k) => {
        const b = el('i'); b.style.left = (d - t0) / (t1 - t0) * 100 + '%'; line.append(b);
        if (motion) b.animate([{ scale: 0 }, { scale: 1 }], { duration: 260, delay: i * 70 + k * 60, easing: 'ease-out', fill: 'backwards' });
      });
      row.append(el('b', name), el('span', on ? `${money(found.find(f => displayName(f.name) === name).monthly)} a month` : 'Not a subscription'), line, el('small', on ? `Every ${lo} to ${hi} days` : `Anywhere from ${lo} to ${hi} days apart`));
      return row;
    });
    subs.replaceChildren(total, ...rows);
  };

  /* Adding a line, and showing how it was read */
  const trace = (note, parts, extra) => {
    const dl = el('dl');
    parts.forEach(([k, v, why, cat], i) => {
      const d = el('div'), dd = el('dd'), b = el('b', v);
      if (cat) b.prepend(dot(cat));
      dd.append(b);
      if (why) dd.append(el('span', why));
      d.append(el('dt', k), dd);
      dl.append(d);
      if (motion) d.animate([{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 160, easing: 'ease-out', fill: 'backwards' });
    });
    $('s-trace').replaceChildren(dl, ...(extra ? [extra] : []));
  };
  const add = (note, amount, cat) => {
    const t = { type: 'expense', note, cat, amount, date: TODAY, added: true };
    txns.push(t);
    open('home');
    drawHome(t);
  };
  const enter = (note, amount) => {
    const name = displayName(note), hit = categorize(note, txns);
    if (hit) {
      const cat = CATS[hit.cat][0];
      trace(note, [['Bank line', note], ['Name', name], ['Category', cat, {
        seen: 'This exact line has been filed here before.',
        learned: `Past lines with “${hit.word}” were filed here.`,
        'built in': `The app's word list has “${hit.word}” here.`
      }[hit.why], hit.cat]]);
      add(note, amount, hit.cat);
      return;
    }
    const ask = el('div', null, 'ask');
    for (const id in CATS) {
      const b = el('button', CATS[id][0]);
      b.type = 'button'; b.prepend(dot(id));
      b.addEventListener('click', () => {
        trace(note, [['Bank line', note], ['Name', name], ['Category', CATS[id][0], 'You picked this. Add the same line again and it will know.', id]]);
        add(note, amount, id);
      });
      ask.append(b);
    }
    trace(note, [['Bank line', note], ['Name', name], ['Category', 'Not sure', 'Nothing matches, so it asks you. Pick one.']], ask);
  };
  LINES.forEach(([note, amount]) => {
    const b = el('button', note);
    b.type = 'button'; b.append(el('span', money(amount)));
    b.addEventListener('click', () => { $('s-note').value = ''; $('s-amt').value = ''; enter(note, amount); });
    $('s-lines').append(b);
  });
  $('spend-form').addEventListener('submit', e => {
    e.preventDefault();
    const note = $('s-note').value.trim(), amount = Math.round($('s-amt').value * 100) / 100;
    if (!note || !(amount > 0)) return;
    enter(note, amount);
    $('s-note').value = ''; $('s-amt').value = '';
  });
  $('s-subs').addEventListener('click', () => { open('subs'); app.scrollIntoView({ block: 'nearest', behavior: motion ? 'smooth' : 'auto' }); });
  const hello = () => trace('', [['Bank line', 'STARBUCKS 7731'], ['Name', displayName('STARBUCKS 7731')], ['Category', 'Food', 'This exact line has been filed here before.', 'food']]);
  $('s-reset').addEventListener('click', () => { txns = sample(); open('home'); drawHome(); hello(); });
  open('home'); drawHome(); hello();
}
