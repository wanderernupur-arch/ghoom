// ui.js: the page's side of the ride: the regulator, the reverser, the whistle, the height, the profile, the station card
// and the ticket. It reads the engine's state each frame and hands the visitor's hands back through the callbacks in o.
import { at } from './route.js';

export function createUI(o) {
  const { R, stations, scale } = o; const $ = id => document.getElementById(id); const root = document.documentElement;
  const fmt = n => Math.round(n).toLocaleString('en-GB'); const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ride = $('ride'), TOP = 2300, HALF = 13.5;
  const inView = () => ride.getBoundingClientRect().bottom > innerHeight * .55;

  // ----- the profile: the model's own heights along its own length, the six stations on it
  const prof = $('profile'); const ymax = Math.max.apply(null, R.all.map(p => p.y)); const X = g => g / R.total, Y = y => .1 + (y / ymax) * .62;
  let dpath = '';
  R.legs.forEach((leg, li) => { for (let i = 0; i < leg.pts.length; i += 4) { const p = leg.pts[i]; dpath += (dpath ? 'L' : 'M') + (X(R.base[li] + p.s) * 1000).toFixed(1) + ' ' + ((1 - Y(p.y)) * 100).toFixed(1); } });
  prof.innerHTML = '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="fill" d="' + dpath + 'L1000 100L0 100Z"/><path class="rail" d="' + dpath + '"/></svg>';
  for (const [g, word] of [[R.marks.loop.g + 60, 'Loop'], [(R.marks.sw1.g + R.marks.sw2.g) / 2 + 20, 'Reverse'], [R.marks.batasia.g + 10, 'Loop']]) { const sp = document.createElement('span'); sp.className = 'feat lab'; sp.textContent = word; sp.style.left = (X(g) * 100) + '%'; prof.appendChild(sp); }
  const pegs = stations.map((s, i) => { const m = R.marks[s.key]; const y = at(R.legs[m.leg], m.s).y; const b = document.createElement('button'); b.type = 'button';
    b.className = 'peg' + (i === 0 ? ' first' : i === stations.length - 1 ? ' last' : ''); b.style.left = (X(m.g) * 100) + '%'; b.style.bottom = (Y(y) * 100) + '%';
    b.setAttribute('aria-label', 'Go to ' + s.name + ', ' + fmt(s.alt) + ' metres'); b.innerHTML = '<span><b>' + s.code + '</b><em>' + s.name + ', ' + fmt(s.alt) + ' m</em></span>';
    b.addEventListener('click', () => { o.gesture(); o.jump(i); }); prof.appendChild(b); return b; });
  const dot = document.createElement('i'); dot.className = 'dot'; prof.appendChild(dot);

  // ----- the staff the height is read against
  const staff = $('staff'); let sv = ''; for (let h = 0; h <= TOP; h += 100) { const big = h % 500 === 0; sv += '<i class="' + (big ? 'big' : '') + '" style="bottom:' + (h / TOP * 100) + '%">' + (big ? '<b>' + fmt(h) + '</b>' : '') + '</i>'; } staff.innerHTML = sv;
  const altEl = $('alt'), altN = $('alt-n'), altL = $('alt-l');

  // ----- the regulator
  const reg = $('reg'), knob = $('reg-knob'), word = $('reg-word'); let held = false, moved = 0, downX = 0, cur = 0;
  const setReg = v => { v = clamp(v); if (v < .07) v = 0; cur = v; o.setReg(v); };
  const fromPointer = e => { const r = reg.getBoundingClientRect(), k = knob.offsetWidth; setReg((e.clientX - r.left - k / 2) / Math.max(1, r.width - k)); };
  const nudge = dv => setReg(Math.round((cur + dv) * 5) / 5);
  reg.addEventListener('pointerdown', e => { o.gesture(); held = true; moved = 0; downX = e.clientX; reg.classList.add('held'); reg.setPointerCapture(e.pointerId); /* a press on the knob itself takes the train where the regulator stands, also from the scroll */ if (e.target !== knob && !knob.contains(e.target)) fromPointer(e); else o.setReg(cur); e.preventDefault(); });
  reg.addEventListener('pointermove', e => { if (!held) return; moved = Math.max(moved, Math.abs(e.clientX - downX)); if (moved > 3) fromPointer(e); });
  const drop = e => { if (!held) return; held = false; reg.classList.remove('held'); if (e.type === 'pointerup' && moved <= 3 && cur === 0) setReg(.6); };     // a tap on a shut regulator opens it
  reg.addEventListener('pointerup', drop); reg.addEventListener('pointercancel', drop);
  reg.addEventListener('keydown', e => { const k = e.key; let used = true; if (k === 'ArrowRight' || k === 'ArrowUp') nudge(.2); else if (k === 'ArrowLeft' || k === 'ArrowDown') nudge(-.2); else if (k === 'Home') setReg(0); else if (k === 'End') setReg(1); else if (k === 'Enter') { if (cur === 0) setReg(.6); else setReg(0); } else used = false; if (used) { o.gesture(); e.preventDefault(); e.stopPropagation(); } });

  // ----- the reverser, the whistle, the switches along the top
  const gF = $('g-fwd'), gR = $('g-rev'); gF.addEventListener('click', () => { o.gesture(); o.setGear(1); }); gR.addEventListener('click', () => { o.gesture(); o.setGear(-1); });
  const wh = $('whistle'); const wOn = e => { o.gesture(); o.whistle(true); if (e.pointerId !== undefined) wh.setPointerCapture(e.pointerId); }, wOff = () => o.whistle(false);
  wh.addEventListener('pointerdown', wOn); wh.addEventListener('pointerup', wOff); wh.addEventListener('pointercancel', wOff); wh.addEventListener('lostpointercapture', wOff);
  wh.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) wOn(e); }); wh.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') wOff(); });
  const bSound = $('b-sound'), bAuto = $('b-auto'), bRain = $('b-rain'), cue = $('cue'), ask = $('ask-sound'); let woken = false, askT = 0;
  /* a swipe is no press to a phone's browser, so a ride begun by one is silent: it is asked for a tap */
  if (ask) ask.addEventListener('click', () => { o.gesture(); o.sound(true); });
  // a browser keeps sound shut until the page is pressed or a key is struck: until then the switch says so, and its first press only wakes it
  bSound.setAttribute('aria-pressed', false); bSound.querySelector('span').textContent = 'Tap for sound';
  bSound.addEventListener('click', () => { const was = woken; o.gesture(); if (!was) { o.sound(true); return; } const v = o.sound(); bSound.setAttribute('aria-pressed', v); bSound.querySelector('span').textContent = v ? 'Sound on' : 'Sound off'; });
  const WX = { auto: 'Hill weather', rain: 'Rain', dry: 'Dry' };
  if (bRain) { const showWx = m => { bRain.dataset.mode = m; bRain.setAttribute('aria-pressed', m !== 'auto'); bRain.querySelector('span').textContent = WX[m]; bRain.setAttribute('aria-label', 'Weather: ' + (m === 'auto' ? 'as the line has it' : m === 'rain' ? 'rain all the way' : 'dry all the way') + '. Press to change.'); };
    showWx(o.weatherNow ? o.weatherNow() : 'auto'); bRain.addEventListener('click', () => { o.gesture(); showWx(o.weather()); }); }
  if (cue) cue.addEventListener('click', () => { o.gesture(); o.nudge(); });
  bAuto.addEventListener('click', () => { o.gesture(); o.auto(bAuto.getAttribute('aria-pressed') !== 'true'); });
  $('again').addEventListener('click', () => o.again()); $('end-x').addEventListener('click', () => root.classList.remove('done'));
  window.addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || !inView()) return; const tg = e.target; const k = e.key.toLowerCase();
    if (tg && tg.closest && tg.closest('input, textarea, select, [contenteditable]')) return; const onBtn = tg && tg.closest && tg.closest('button, a'); let used = true;
    if (k === 'arrowup' || k === 'w' || k === 'arrowright' || k === 'd') { o.gesture(); nudge(.2); } else if (k === 'arrowdown' || k === 's' || k === 'arrowleft' || k === 'a') { o.gesture(); nudge(-.2); }
    else if (k === 'r') { if (!e.repeat) { o.gesture(); o.setGear(0); } } else if (k === ' ' && !onBtn) { if (!e.repeat) { o.gesture(); o.whistle(true); } }
    else if (k === 'm') { if (!e.repeat) bSound.click(); } else used = false; if (used) e.preventDefault(); });
  window.addEventListener('keyup', e => { if (e.key === ' ') o.whistle(false); });

  // ----- the station card, the ticket, the end
  const card = $('card'), cK = $('card-k'), cN = $('card-n'), cA = $('card-alt'), cKm = $('card-km'), cF = $('card-f'), cP = $('card-p'); let cardI = -1;
  const boxes = stations.map(s => { const li = document.createElement('li'); li.textContent = s.code; $('tk-boxes').appendChild(li); return li; });
  const now = new Date(), two = n => String(n).padStart(2, '0'); $('tk-no').textContent = two(now.getDate()) + two(now.getMonth() + 1) + ' ' + two(now.getHours()) + two(now.getMinutes());
  const need = $('need'); const veil = $('veil');
  document.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); o.gesture(); o.toRide(); o.jump(+b.getAttribute('data-jump')); }));
  // a button pressed with a pointer lets go of the keyboard, so Space is the whistle again; one reached with Tab keeps it
  document.querySelectorAll('#ride button').forEach(b => b.addEventListener('click', e => { if (e.detail > 0) b.blur(); }));
  let lastAlt = -1, lastKm = -1, shownGear = 0, shownNeed = 9, shownReg = -1, started = false, wasTop = false;
  const topG = R.marks[stations.reduce((b, s) => (s.alt > b.alt ? s : b), stations[0]).key].g;
  // a name too long for the card is set smaller, never cut
  const fit = () => { cN.style.fontSize = ''; const w = card.clientWidth; if (w && cN.scrollWidth > w + 1) cN.style.fontSize = Math.floor(parseFloat(getComputedStyle(cN).fontSize) * w / cN.scrollWidth * .97) + 'px'; };
  // ----- a look from a place card: the photograph taken there, in a mount of mist over the same view of the model;
  // or the place's own rails, lifted off the model and laid out straight
  const lookEl = $('look'), thenEl = $('then'), frame = $('then-frame'), thenImg = $('then-img'), grip = $('then-grip'), thenCap = $('then-cap'), poseEl = $('then-p'), lookX = $('look-x');
  const unfMist = $('unf-mist'), unfPad = $('unf-pad'), unfPlay = $('unf-play'), acts = $('card-acts'), bThen = $('b-then'), bUnf = $('b-unfold'), deckEl = document.querySelector('.deck');
  const uP = ['u-halo', 'u-sl', 'u-rl', 'u-in'].map($), uMid = $('u-mid'), uDim = $('u-dim'), uA = $('u-a'), uB = $('u-b'), uDot = $('u-dot'), uLa = $('unf-la'), uLb = $('unf-lb'), uLl = $('unf-ll'), unfCap = $('unf-cap');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2, KV = 3;
  const POSE = ['Stand your train where theirs stood.', 'Your train is on its way to where theirs stood.', 'Your train stands where theirs stood.'];
  const LK = { kind: null, T: null, U: null, w: 0, wTo: 1, age: 0, touched: false, held: false, frac: 1, pk: -1, t: 0, tTo: 0, wait: 0, x0: 0, t0: 0, moved: 0, box: null, from: null, key: false, sx: 0, sy: 0, framed: false, fr: null, ft: 0 };
  const stage = $('stage');
  function setFramed(on) { const st = stage.style; if (on) { const f = LK.fr; st.left = f[0] + 'px'; st.top = f[1] + 'px'; st.width = f[2] + 'px'; st.height = f[3] + 'px'; st.borderRadius = getComputedStyle(frame).borderRadius; } else { if (!LK.framed) return; st.left = st.top = st.width = st.height = st.borderRadius = ''; }
    LK.framed = on; root.classList.toggle('framed', on); o.framed(on); }
  function layLook() {
    const r = ride.getBoundingClientRect(), foot = deckEl && deckEl.offsetParent ? Math.max(0, r.bottom - deckEl.getBoundingClientRect().top) : 0;
    /* a window too short for words under the photograph (a phone held sideways) is laid out as a wide one, closer to the bar */
    const W = r.width, H = r.height - foot, low = r.height < 540, small = W <= 760 && !low, pad = small ? 8 : low ? 16 : 28; LK.box = { W, H, small, pad };
    /* the photograph takes the room the page has: its words stand beside it on a wide page and under it on a narrow one. The lens is told where the frame's middle fell */
    if (LK.kind === 'then') { const asp = LK.T.asp, top = small ? 112 : low ? 100 : 132; let fx, fy, wf, hf;
      if (small) { thenCap.style.width = (W - 2 * pad - 8) + 'px'; const capH = thenCap.offsetHeight; wf = Math.max(150, Math.min(W - 2 * pad, (H - top - capH - 26) * asp)); hf = wf / asp; fx = (W - wf) / 2; fy = top + Math.max(0, (H - top - capH - 26 - hf) / 2);
        thenCap.style.left = (pad + 4) + 'px'; thenCap.style.top = (fy + hf + 14) + 'px'; }
      else { const capW = Math.round(clamp(W * .2, 270, 380)); thenCap.style.width = capW + 'px'; hf = Math.max(150, Math.min(H - top - 22, (W - 2 * pad - capW - 34) / asp)); wf = hf * asp; const gx = (W - (capW + 34 + wf)) / 2; fx = gx + capW + 34; fy = top + (H - top - 22 - hf) / 2;
        thenCap.style.left = gx + 'px'; thenCap.style.top = Math.max(top, fy + hf - thenCap.offsetHeight) + 'px'; }
      frame.style.left = fx + 'px'; frame.style.top = fy + 'px'; frame.style.width = wf + 'px'; frame.style.height = hf + 'px'; LK.fr = [fx, fy, wf, hf]; if (LK.framed) setFramed(small);
      lookX.style.top = (fy - 50) + 'px'; lookX.style.right = (W - fx - wf) + 'px'; LK.frac = hf / H; LK.sx = 2 * (fx + wf / 2 - W / 2) / W; LK.sy = 2 * (H / 2 - (fy + hf / 2)) / r.height; }
    /* the rails are looked at from above: on a narrow page from further off, and under the words */
    else { lookX.style.top = (small ? 58 : low ? 52 : 84) + 'px'; lookX.style.right = pad + 'px'; LK.frac = small ? Math.min(.62, .96 * W / H) : 1; const capB = unfCap.offsetTop + unfCap.offsetHeight, cy = small ? Math.min(H - 150, capB + (H - capB) * .5) : H * .52, cx = small ? W / 2 : W / 2 + Math.min(150, W * .08); LK.ry = Math.min(H - 110, Math.max(H * .62, capB + 84));
      LK.sx = 2 * (cx - W / 2) / W; LK.sy = 2 * (H / 2 - cy) / r.height; LK.cy = cy; }
  }
  // the rails that lay out straight: from before the line passes under its own bridge to after it has passed over
  function unfSetup(D) {
    /* the stretch in the order the train runs it: s counts along it, whatever leg a piece lies on. A new leg begins at the dead end the last one ran into */
    const legs = D.legs || [[D.leg, D.from, D.to]], P = [], cut = new Set(), spans = []; let off = 0;
    for (const [li, a, b] of legs) { let ps = R.legs[li].pts.filter(p => p.s >= a && p.s <= b); if (P.length) { cut.add(P.length - 1); ps = ps.slice(1); } spans.push([li, a, b, off]);
      for (const p of ps) P.push({ x: p.x, y: p.y, z: p.z, s: off + p.s - a }); off += b - a; }
    let bi = 0, bj = 0, a = 0, b = P.length - 1;
    if (D.legs) { const c = [...cut]; bi = c[0]; bj = c[1]; }
    /* a loop is marked where it crosses itself, and a little of the line is kept either side */
    else { let bd = 1e9; for (let i = 0; i < P.length; i++) for (let j = i + 25; j < P.length; j++) { const dd = Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z); if (dd < bd) { bd = dd; bi = i; bj = j; } } a = Math.max(0, bi - 14); b = Math.min(P.length - 1, bj + 14); }
    const pts = P.slice(a, b + 1), n = pts.length, F = () => new Float32Array(n);
    return { def: D, pts, n, ia: bi - a, ib: bj - a, cut: new Set([...cut].map(i => i - a)), spans, len: P[bj].s - P[bi].s, rise: P[bj].y - P[bi].y, s0: pts[0].s, s1: pts[n - 1].s, px: F(), py: F(), ox: F(), oy: F(), ang: F(), raw: F(), seg: F() }; }
  const syncPlay = () => { unfPlay.textContent = LK.tTo > .5 ? (LK.U && LK.U.def.back) || 'Wind it back' : 'Lay it straight'; };
  const wipeAt = x => { const r = frame.getBoundingClientRect(); return clamp((x - r.left) / r.width, .02, .98); };
  frame.addEventListener('pointerdown', e => { o.gesture(); LK.held = true; LK.touched = true; frame.classList.add('held'); try { frame.setPointerCapture(e.pointerId); } catch (err) {} LK.wTo = wipeAt(e.clientX); e.preventDefault(); });
  frame.addEventListener('pointermove', e => { if (LK.held && LK.kind === 'then') LK.w = LK.wTo = wipeAt(e.clientX); });
  const wipeUp = () => { LK.held = false; frame.classList.remove('held'); }; frame.addEventListener('pointerup', wipeUp); frame.addEventListener('pointercancel', wipeUp);
  grip.addEventListener('keydown', e => { const k = e.key, dv = k === 'ArrowLeft' || k === 'ArrowDown' ? -.08 : k === 'ArrowRight' || k === 'ArrowUp' ? .08 : 0;
    if (k === 'Home') LK.wTo = .02; else if (k === 'End') LK.wTo = .98; else if (dv) LK.wTo = clamp((LK.touched ? LK.wTo : LK.w) + dv, .02, .98); else return; LK.touched = true; o.gesture(); e.preventDefault(); e.stopPropagation(); });
  unfPad.addEventListener('pointerdown', e => { o.gesture(); LK.held = true; LK.touched = true; LK.x0 = e.clientX; LK.t0 = LK.t; LK.moved = 0; try { unfPad.setPointerCapture(e.pointerId); } catch (err) {} });
  unfPad.addEventListener('pointermove', e => { if (!LK.held || LK.kind !== 'unfold') return; LK.moved = Math.max(LK.moved, Math.abs(e.clientX - LK.x0)); if (LK.moved > 4) { LK.t = LK.tTo = clamp(LK.t0 + (e.clientX - LK.x0) / (LK.box.W * .45)); syncPlay(); } });
  const unfUp = e => { if (!LK.held || LK.kind !== 'unfold') return; LK.held = false;
    /* a drag is let go to the nearer end; a tap turns it over */
    if (e.type === 'pointerup' && LK.moved <= 4) LK.tTo = LK.tTo > .5 ? 0 : 1; else LK.tTo = LK.t > .5 ? 1 : 0; syncPlay(); };
  unfPad.addEventListener('pointerup', unfUp); unfPad.addEventListener('pointercancel', unfUp);
  unfPlay.addEventListener('click', () => { o.gesture(); LK.touched = true; LK.tTo = LK.tTo > .5 ? 0 : 1; syncPlay(); });
  bThen.addEventListener('click', e => { o.gesture(); LK.from = bThen; LK.key = e.detail === 0; o.look('then'); });
  bUnf.addEventListener('click', e => { o.gesture(); LK.from = bUnf; LK.key = e.detail === 0; o.look('unfold'); });
  lookX.addEventListener('click', () => { o.gesture(); o.look(null); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && LK.kind) { o.look(null); e.preventDefault(); } });
  window.addEventListener('resize', () => { if (LK.kind) layLook(); });
  const api = {
    update(d, y) {
      const g = d.g - R.legs[d.leg].sign * HALF, alt = scale.alt(g), km = Math.round(scale.km(g));
      altEl.style.setProperty('--h', clamp(alt / TOP).toFixed(4)); const a = Math.round(alt); if (a !== lastAlt) { lastAlt = a; altN.textContent = fmt(a); }
      const atTop = Math.abs(g - topG) < 24; if (atTop !== wasTop) { wasTop = atTop; altEl.classList.toggle('top', atTop); lastKm = -1; }
      if (km !== lastKm) { lastKm = km; altL.textContent = atTop ? 'The top of the line. Downhill from here' : 'metres above the sea, km ' + km + ' of ' + stations[stations.length - 1].km; }
      dot.style.left = (X(d.g) * 100).toFixed(2) + '%'; dot.style.bottom = (Y(y) * 100).toFixed(2) + '%';
      if (d.reg !== shownReg) { shownReg = d.reg; cur = d.reg; reg.style.setProperty('--v', d.reg.toFixed(3)); reg.setAttribute('aria-valuenow', Math.round(d.reg * 100)); word.textContent = !started ? 'Start' : d.reg === 0 ? 'Shut' : d.reg > .95 ? 'Full' : Math.ceil(d.reg * 5 - .01) + ' of 5'; }
      if (d.gear !== shownGear) { shownGear = d.gear; gF.setAttribute('aria-pressed', d.gear > 0); gR.setAttribute('aria-pressed', d.gear < 0); }
      if (d.need !== shownNeed) { shownNeed = d.need; gF.classList.toggle('wants', d.need > 0); gR.classList.toggle('wants', d.need < 0); need.classList.toggle('on', d.need !== 0 && started);
        need.textContent = d.need ? 'End of the line. Put her in ' + (d.need > 0 ? 'forward' : 'reverse') + ' to go on.' : ''; }
    },
    start() { started = true; shownReg = -1; root.classList.add('started'); if (ask && !woken) { ask.classList.add('on'); clearTimeout(askT); askT = setTimeout(() => ask.classList.remove('on'), 15000); } },
    place(p) { cardI = -1; cK.textContent = p.lab; cN.textContent = p.name; cA.textContent = ''; cKm.textContent = ''; cF.textContent = p.fact; cF.hidden = false; cP.hidden = true;
      const L = o.looks && o.looks[p.key]; acts.hidden = !L; if (L) { bThen.hidden = !L.then; bUnf.hidden = !L.unfold;
        if (L.then) { const im = bThen.querySelector('img'); if (im.getAttribute('src') !== L.then.thumb) { im.src = L.then.thumb; new Image().src = L.then.src; } bThen.querySelector('span').textContent = 'See it in ' + (L.then.when || 'the ' + L.then.year); }
        if (L.unfold) bUnf.textContent = L.unfold.act; }
      card.classList.add('on', 'place'); fit(); },
    card(i, punched) { cardI = i; if (i < 0) { card.classList.remove('on'); return; } card.classList.remove('place'); acts.hidden = true; cP.hidden = false; const s = stations[i]; cK.textContent = 'Station ' + (i + 1) + ' of ' + stations.length; cN.textContent = s.name; fit(); cA.textContent = fmt(s.alt) + ' m'; cKm.textContent = 'km ' + s.km;
      cF.textContent = s.fact || ''; cF.hidden = !s.fact; cP.textContent = punched ? 'Ticket punched' : 'Stop at the platform to punch your ticket'; cP.classList.toggle('done', !!punched); card.classList.add('on'); },
    punch(i) { boxes[i].classList.add('on'); pegs[i].classList.add('on'); const t = $('ticket'); t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); if (cardI === i) { cP.textContent = 'Ticket punched'; cP.classList.add('done'); } },
    finish(s) { $('end-h').textContent = fmt(s.climbed) + ' m climbed'; const m = Math.floor(s.secs / 60), sec = Math.round(s.secs % 60);
      $('end-p').textContent = stations[0].name + ' to ' + stations[stations.length - 1].name + ' in ' + (m ? m + ' min ' : '') + sec + ' s.' + (s.timetable ? ' ' + s.timetable : '');
      const n = s.punched.filter(Boolean).length; const rows = [['Stations stopped at', n + ' of ' + stations.length, 'st'], ['Whistle blown', s.whistles + (s.whistles === 1 ? ' time' : ' times'), 'wh'], ['Reverser thrown', s.reversals + (s.reversals === 1 ? ' time' : ' times'), 'rev']];
      if (s.bumps) rows.push(['Hard on the buffers', s.bumps + (s.bumps === 1 ? ' time' : ' times'), 'bump']);
      $('end-dl').innerHTML = rows.map(r => '<div data-k="' + r[2] + '"><dt class="lab">' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join(''); root.classList.add('done'); },
    reset() { root.classList.remove('done'); boxes.forEach(b => b.classList.remove('on')); pegs.forEach(b => b.classList.remove('on')); card.classList.remove('on'); },
    veil(v) { veil.classList.toggle('on', v); },
    auto(v) { bAuto.setAttribute('aria-pressed', v); bAuto.querySelector('span').textContent = v ? 'I will drive' : 'Drive for me'; },
    whistle(v) { wh.classList.toggle('on', v); },
    live() { root.classList.add('live'); },
    woke(on = true) { woken = true; if (ask) ask.classList.remove('on'); bSound.setAttribute('aria-pressed', on); bSound.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'; },
    slept() { woken = false; bSound.setAttribute('aria-pressed', false); bSound.querySelector('span').textContent = 'Tap for sound'; },
    // a look opens over the ride, or shuts: L is the place's entry in LOOKS
    look(kind, L, back) {
      LK.kind = kind; root.classList.toggle('looking', !!kind); lookEl.classList.toggle('on', !!kind);
      if (!kind) { clearTimeout(LK.ft); setFramed(false); if (LK.key && LK.from) { const b = LK.from; setTimeout(() => b.focus(), 60); } return; }
      lookEl.dataset.kind = kind; lookX.textContent = back ? 'Back to the story' : 'Back to the ride'; LK.held = false; LK.touched = false; LK.pk = -1;
      if (kind === 'then') { const T = LK.T = L.then; if (thenImg.getAttribute('src') !== T.src) thenImg.src = T.src; thenImg.alt = T.alt; $('then-yr').textContent = T.year; $('then-t').textContent = T.name; $('then-l').textContent = T.line;
        const c = $('then-c'); c.textContent = T.credit; c.href = T.href; poseEl.textContent = POSE[0]; thenEl.classList.remove('posed'); LK.w = 0; LK.wTo = 1; LK.age = 0;
        /* the knob stands clear of the two trains: lower, where a look says so */
        grip.style.setProperty('--gy', ((T.grip ?? .5) * 100) + '%'); LK.rest = T.rest ?? .5; }
      else { const D = L.unfold, U = LK.U = LK.U && LK.U.def === D ? LK.U : unfSetup(D); $('unf-t').textContent = D.name; $('unf-l').textContent = D.line;
        $('unf-f').textContent = D.foot; const up = U.rise >= 0, h = Math.abs(U.rise).toFixed(1);
        /* a loop's two marks are its two passes of the bridge, the lower one under it; a reverse's are its two dead ends */
        uLa.textContent = D.la || (up ? 'under the bridge' : 'over the bridge'); uLb.textContent = D.lb || (up ? 'over the bridge' : 'under the bridge');
        uLl.textContent = Math.round(U.len) + (D.fig === 'back' ? ' m backwards to climb ' : up ? ' m of rail to climb ' : ' m of rail to come down ') + h + ' m'; LK.t = 0; LK.tTo = 0; LK.wait = calm ? .01 : 1.6; syncPlay(); }
      layLook(); if (LK.key) (kind === 'then' ? grip : unfPlay).focus();
      /* once the mount has come up, a narrow page draws the model in the frame alone */
      clearTimeout(LK.ft); if (kind === 'then' && LK.box.small) LK.ft = setTimeout(() => { if (LK.kind === 'then' && LK.box.small) setFramed(true); }, 430); else setFramed(false);
    },
    // each frame a look is open. s: where the train is, whether she stands where the photograph's train stood, and how a point of the model falls on the page
    lookFrame(dt, s) {
      if (LK.kind === 'then') { LK.age += dt; if (!LK.touched) LK.wTo = LK.age < (calm ? 0 : 2.1) ? 1 : LK.rest;
        LK.w += (LK.wTo - LK.w) * (calm ? 1 : 1 - Math.exp(-dt * (LK.held ? 30 : 4.2)));
        frame.style.setProperty('--w', (LK.w * 100).toFixed(2) + '%'); frame.style.setProperty('--wn', LK.w.toFixed(3)); grip.setAttribute('aria-valuenow', Math.round(LK.w * 100));
        const pk = s.posed ? 2 : s.auto ? 1 : 0; if (pk !== LK.pk) { LK.pk = pk; thenEl.classList.toggle('posed', pk === 2); poseEl.textContent = POSE[pk]; }
        return; }
      if (LK.kind !== 'unfold') return;
      const U = LK.U, B = LK.box, n = U.n, px = U.px, py = U.py, ox = U.ox, oy = U.oy, ang = U.ang, seg = U.seg;
      if (LK.wait > 0) { LK.wait -= dt; if (LK.wait <= 0 && !LK.touched) { LK.tTo = 1; syncPlay(); } }
      if (!LK.held && LK.t !== LK.tTo) { const dir = Math.sign(LK.tTo - LK.t); LK.t = calm ? LK.tTo : dir > 0 ? Math.min(LK.tTo, LK.t + dt / 2.4) : Math.max(LK.tTo, LK.t - dt / 2.4); }
      const e = LK.t * LK.t * (3 - 2 * LK.t);
      // where the model's own rails are on the page now
      for (let i = 0; i < n; i++) { const p = s.project(U.pts[i]); px[i] = p[0]; py[i] = p[1]; }
      /* each piece's heading on the page, followed outward from the middle so the line is one unbroken turn. At a dead end the next leg lies folded back on this one, always to the same hand */
      const raw = U.raw, m = n >> 1, fold = (U.def.swing || 0) * Math.PI;
      for (let i = 0; i < n - 1; i++) { const dx = px[i + 1] - px[i], dy = py[i + 1] - py[i]; seg[i] = Math.hypot(dx, dy); raw[i] = Math.atan2(dy, dx); }
      ang[m] = raw[m];
      for (let i = m + 1; i < n - 1; i++) { const ref = ang[i - 1] + (U.cut.has(i) ? fold : 0); ang[i] = raw[i] - Math.round((raw[i] - ref) / TAU) * TAU; }
      for (let i = m - 1; i >= 0; i--) { const ref = ang[i + 1] + (U.cut.has(i + 1) ? fold : 0); ang[i] = raw[i] - Math.round((raw[i] - ref) / TAU) * TAU; }
      // the ramp they open into: true lengths, heights drawn KV times over
      const Wr = Math.min(B.W - 2 * B.pad - (B.small ? 24 : 90), 1080), kx = Wr / (U.s1 - U.s0), x0 = (B.W - Wr) / 2, yB = (B.small ? LK.cy : LK.ry) + (U.pts[n - 1].y - U.pts[0].y) * KV * kx / 2;
      const turn = Math.round(ang[m] / TAU) * TAU;
      // each piece of rail turns toward the ramp's line and takes its true length, so the coil opens
      let x = 0, y = 0; ox[0] = 0; oy[0] = 0;
      for (let i = 0; i < n - 1; i++) { const ds = U.pts[i + 1].s - U.pts[i].s, dh = (U.pts[i + 1].y - U.pts[i].y) * KV, a = ang[i] + (Math.atan2(-dh, ds) + turn - ang[i]) * e, l = seg[i] + (Math.hypot(ds, dh) * kx - seg[i]) * e; x += Math.cos(a) * l; y += Math.sin(a) * l; ox[i + 1] = x; oy[i + 1] = y; }
      // and it is held about its middle
      const qx = x0 + (U.pts[m].s - U.s0) * kx, qy = yB - (U.pts[m].y - U.pts[0].y) * KV * kx, sx = px[m] + (qx - px[m]) * e - ox[m], sy = py[m] + (qy - py[m]) * e - oy[m];
      let dstr = ''; for (let i = 0; i < n; i++) { ox[i] += sx; oy[i] += sy; dstr += (i ? 'L' : 'M') + ox[i].toFixed(1) + ' ' + oy[i].toFixed(1); }
      for (const p of uP) p.setAttribute('d', dstr);
      /* the stretch the figure measures */
      let dmid = ''; for (let i = U.ia; i <= U.ib; i++) dmid += (i > U.ia ? 'L' : 'M') + ox[i].toFixed(1) + ' ' + oy[i].toFixed(1); uMid.setAttribute('d', dmid);
      const ax = ox[U.ia], ay = oy[U.ia], bx = ox[U.ib], by = oy[U.ib], lab = clamp((e - .8) / .2);
      uA.setAttribute('cx', ax.toFixed(1)); uA.setAttribute('cy', ay.toFixed(1)); uB.setAttribute('cx', bx.toFixed(1)); uB.setAttribute('cy', by.toFixed(1));
      /* the level the climb is measured from runs under the rail, whichever way the rail slopes */
      const lowY = Math.max(ay, by); uDim.setAttribute('d', by <= ay ? 'M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + 'L' + bx.toFixed(1) + ' ' + ay.toFixed(1) + 'L' + bx.toFixed(1) + ' ' + by.toFixed(1) : 'M' + bx.toFixed(1) + ' ' + by.toFixed(1) + 'L' + ax.toFixed(1) + ' ' + by.toFixed(1) + 'L' + ax.toFixed(1) + ' ' + ay.toFixed(1)); uDim.style.opacity = lab;
      uLa.style.opacity = lab; uLb.style.opacity = lab; uLl.style.opacity = lab; const lx = Math.max(ax, 70), rx = Math.min(bx, B.W - 70);
      uLa.style.transform = 'translate(' + lx.toFixed(1) + 'px,' + (ay - 20).toFixed(1) + 'px) translate(-50%, -100%)'; uLb.style.transform = 'translate(' + rx.toFixed(1) + 'px,' + (by - 20).toFixed(1) + 'px) translate(-50%, -100%)'; uLl.style.transform = 'translate(' + ((ax + bx) / 2).toFixed(1) + 'px,' + (lowY + 16).toFixed(1) + 'px) translate(-50%, 0)';
      // the train rides the line as it opens
      let cs = -1; for (const [li, a, b, off] of U.spans) if (s.leg === li && s.p >= a - .5 && s.p <= b + .5) cs = off + s.p - a; const f = cs < 0 ? -1 : (cs - U.s0) / (U.s1 - U.s0) * (n - 1);
      if (f >= 0 && f <= n - 1) { const i = Math.min(n - 2, Math.floor(f)), k = f - i; uDot.setAttribute('cx', (ox[i] + (ox[i + 1] - ox[i]) * k).toFixed(1)); uDot.setAttribute('cy', (oy[i] + (oy[i + 1] - oy[i]) * k).toFixed(1)); uDot.style.display = ''; } else uDot.style.display = 'none';
      unfMist.style.opacity = (e * .84).toFixed(3);
    },
    lookLens: () => (LK.framed ? { frac: 1, shift: [0, 0] } : { frac: LK.frac, shift: [LK.sx, LK.sy] }),
    lookInfo: () => ({ kind: LK.kind, w: +LK.w.toFixed(3), t: +LK.t.toFixed(3), frac: +LK.frac.toFixed(3) }),
  };
  return api;
}
