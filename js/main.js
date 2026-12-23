// main.js: the ride. Lays the route, builds the world and the train, runs the loop, and joins the page's controls to the engine.
import * as THREE from 'three';
import { createEngine } from './engine.js';
import { buildRoute, biomeAt, TRAIN_LEN, WHEEL_R } from './route.js';
import { buildWorld } from './world.js';
import { buildTrain } from './train.js';
import { buildScenery } from './scenery.js';
import { buildSteam } from './steam.js';
import { createDrive, VMAX } from './drive.js';
import { createDirector } from './camera.js';
import { createSound } from './sound.js';
import { createWeather } from './weather.js';
import { createUI } from './ui.js';
import { STATIONS, TIMETABLE, LOOKS, makeScale, placeSpans } from './content.js';

const q = new URLSearchParams(location.search);
const root = document.documentElement;
const canvas = document.getElementById('stage');
const HALF = TRAIN_LEN / 2;
const frozen = q.has('freeze');
const stepped = q.has('film');
const small = Math.min(innerWidth, innerHeight) < 600;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function hasWebGL() { if (q.has('nogl')) return false; try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
if (!hasWebGL()) { root.classList.add('no-webgl'); root.classList.remove('pre'); window.__stage = { ready: () => true, render() {}, status: () => ({ webgl: false }) }; }
else boot();

function boot() {
  const t0 = performance.now();
  const R = buildRoute();
  const engine = createEngine({ canvas, quality: q.get('q') || (small ? 'low' : 'live') });
  const world = buildWorld(engine, R);
  const scenery = buildScenery(engine, R, world, STATIONS);
  const train = buildTrain(engine, R);
  const steam = buildSteam(engine, small ? 130 : 240);
  const MK = STATIONS.map(s => R.marks[s.key]);
  const drive = createDrive(R, { leg: 0, p: MK[0].s + HALF }); const d = drive.d;
  const director = createDirector(R, world, engine, MK, scenery.sides);
  const scale = makeScale(R); const SPANS = placeSpans(R);
  const sound = createSound();
  const weather = createWeather(engine, { count: engine.Q.name === 'low' ? 9000 : engine.Q.name === 'high' ? 40000 : 24000, calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
  if (q.has('rain')) weather.set(+q.get('rain') > 0 ? 'rain' : 'dry');
  // the weather the line keeps: dry on the plain, rain in the forest and the tea, easing through Kurseong, cloud at Ghum, clear above it
  const RAIN = [[0, 0], [360, 0], [520, 1], [1700, 1], [1960, .5], [2120, .32], [2330, 0], [9999, 0]];
  const rainAt = g => { for (let i = 1; i < RAIN.length; i++) if (g <= RAIN[i][0]) { const a = RAIN[i - 1], b = RAIN[i]; return a[1] + (b[1] - a[1]) * clamp((g - a[0]) / (b[0] - a[0])); } return 0; };
  const built = Math.round(performance.now() - t0);
  let woke = false; const wake = () => sound.boot();
  sound.onState(run => { if (run === woke) return; woke = run; if (run) ui.woke(sound.isOn()); else ui.slept(); });
  const input = { whistle: false, auto: q.has('auto') };
  const fresh = () => ({ started: false, t: 0, top: 0, whistles: 0, reversals: 0, bumps: 0, punched: STATIONS.map(() => false), near: -2, spot: -2, dwell: 0, done: false, jumped: false, pause: 0, toot: 0, lo: 1e9, hi: -1e9 });
  let ride = fresh(); let frames = 0, time = 0;
  if (q.has('ui') && q.get('ui') === '0') root.classList.add('bare');

  // before the ride and after it the train sits low in the picture, with the sky left for the words; the last look has the snow range behind the train
  const COVER = { az: -58, el: 8, d: 40, fov: 27, lead: 7, ap: 12, up: 6.5, keep: true }, END = { az: -128, el: 8, d: 44, fov: 30, lead: 8, ap: 12, up: 8.5, keep: true };
  const forced = q.has('cam') ? (() => { const c = q.get('cam').split(',').map(Number); return { az: c[0], el: c[1], d: c[2], fov: c[3] || 26, lead: c[4] ?? 6, ap: 14, keep: true }; })()
    /* ?spot=x,y,z,x,y,z,fov: an eye that stands at the first place and looks at the second */
    : q.has('spot') ? (() => { const c = q.get('spot').split(',').map(Number); return { spot: [c[0], c[1], c[2]], pin: [c[3], c[4], c[5]], pinK: 1, fov: c[6] || 30, ap: 22, still: true }; })() : null;
  const aim = () => { director.S.force = forced || (!ride.started ? COVER : ride.done && root.classList.contains('done') ? END : LOOK.kind ? LOOK.shot : null); };
  function start() { if (ride.started) return; ride.started = true; ui.start(); punch(0, true); }
  // ----- the scroll: the page is as long as the line, and the visitor's scroll runs the train up it.
  // A hand on a lever takes the train over, and the page then follows her; the next scroll takes her back.
  const climb = document.getElementById('climb'), rideEl = document.getElementById('ride');
  const scrolly = !!climb && !frozen && (!stepped || q.has('scroll')) && !q.has('noscroll');
  /* the page pins the ride and takes the line's length before this file arrives (the head's script, .pre): a ride that will not be scrolled lets go of both */
  if (!scrolly) root.classList.remove('pre');
  /* six pixels of scroll to a metre of line; the train answers a scroll kept near her at up to four times an engine's pace and runs down a longer gap faster still; a rest at each station holds her there */
  const PXM = 6, REST = 280, VCAP = VMAX * 4, LAST = STATIONS.length - 1;
  const stopJ = MK.map(m => Math.min(drive.JMAX, drive.jOf(m.leg, m.s + HALF)));
  let knots = [[0, stopJ[0]]], climbPx = 0, mode = scrolly ? 'scroll' : 'hand', sj = drive.jOf(), sv = 0, progY = -9, hop = false, hold = 0, atEnd = false, below = false, jWas = null;
  /* scroll height against journey: a straight run between stations, and a rest at each where the train stands */
  function layKnots() { let y = 50; knots = [[0, stopJ[0]], [y, stopJ[0]]];
    for (let i = 1; i <= LAST; i++) { y += Math.round((stopJ[i] - stopJ[i - 1]) * PXM); knots.push([y, stopJ[i]]); y += i === LAST ? Math.round(REST * 1.5) : REST; knots.push([y, stopJ[i]]); }
    climbPx = y; climb.style.height = (rideEl.offsetHeight + climbPx) + 'px'; }
  const jAt = y => { if (y <= 0) return knots[0][1]; for (let i = 1; i < knots.length; i++) if (y <= knots[i][0]) { const a = knots[i - 1], b = knots[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / Math.max(1, b[0] - a[0]); } return knots[knots.length - 1][1]; };
  const yOf = j => { for (let i = 1; i < knots.length; i++) { const a = knots[i - 1], b = knots[i]; if (b[1] === a[1]) { if (j < a[1] + .6) return i === 1 ? 0 : (a[0] + b[0]) / 2; } else if (j < b[1] - .6) return a[0] + (b[0] - a[0]) * clamp((j - a[1]) / (b[1] - a[1])); } return climbPx; };
  function syncScroll() { if (!scrolly) return; sj = drive.jOf(); sv = 0; jWas = null; const y = Math.round(yOf(sj)); progY = y; below = false; if (Math.abs(scrollY - y) >= 1) scrollTo({ top: y, behavior: 'instant' }); }
  function toHand() { if (mode === 'hand') return; mode = 'hand'; d.v = clamp(d.v, -VMAX, VMAX); root.classList.remove('by-scroll'); }
  function toScroll() { if (!scrolly || mode === 'scroll') return; mode = 'scroll'; if (input.auto) { input.auto = false; ui.auto(false); } sj = drive.jOf(); sv = d.v; jWas = null; root.classList.add('by-scroll'); }
  function scrub(dt) {
    const y = Math.min(scrollY, climbPx), jT = jAt(y), gap = jT - sj, leap = jWas === null ? 0 : Math.abs(jT - jWas); jWas = jT;
    if (!ride.started && y > 4) start();
    if (hold && performance.now() - hold > 1600) hold = 0;
    if (hop || hold) return drive.scrub(sj, 0, dt);
    /* one leap of the page (the End key, the scrollbar's thumb thrown along) is a cut, as a jump from the profile is; a gap that flicks have built up is not, she runs it down */
    if (leap > 250 || Math.abs(gap) > 900) { hop = true; ui.veil(true); setTimeout(() => { sj = jAt(Math.min(scrollY, climbPx)); sv = 0; drive.scrub(sj, 0, 0); steam.clear(); director.snap(); ride.near = -2; ride.spot = -2; ride.snapAir = true; if (ride.started) ride.jumped = true; hop = false; ui.veil(false); }, 240); return drive.scrub(sj, 0, dt); }
    /* she runs toward where the scroll points and slows so as to stop on it. Near her the cap is four times an engine's pace; the further ahead the scroll has gone the faster she closes, so a flick is caught in about a second */
    const far = Math.abs(gap) * 1.3, want = Math.sign(gap) * Math.min(Math.max(VCAP, far), Math.max(Math.sqrt(56 * Math.abs(gap)), far), Math.abs(gap) * 7), acc = 46 + Math.max(0, Math.max(Math.abs(want), Math.abs(sv)) - VCAP) * 3; sv += clamp(want - sv, -acc * dt, acc * dt);
    const step = sv * dt; if (Math.abs(step) >= Math.abs(gap) && step * gap > 0) { sj = jT; sv *= .5; } else sj += step; if (Math.abs(jT - sj) < .03 && Math.abs(sv) < .25) { sj = jT; sv = 0; }
    const gearWas = d.gear; drive.scrub(sj, sv, dt); if (d.gear !== gearWas && ride.started) { ride.reversals++; sound.click(true); }
    const end = sj > stopJ[LAST] - 14; if (end !== atEnd) { atEnd = end; if (ride.done && !ride.jumped) root.classList.toggle('done', end); }
  }
  function follow() { if (!scrolly || mode !== 'hand' || !ride.started || scrollY > climbPx + 1) return; const y = Math.round(yOf(drive.jOf())); if (Math.abs(y - scrollY) >= 1) { progY = y; scrollTo({ top: y, behavior: 'instant' }); } }
  function setWhistle(v) { if (v === input.whistle) return; input.whistle = v; if (v) ride.whistles++; sound.whistle(v); ui.whistle(v); }
  function punch(i, quiet) { if (ride.punched[i]) return; ride.punched[i] = true; ui.punch(i); if (!quiet) { sound.punch(); sound.bell(); } if (input.auto) ride.pause = 2.6; if (i === STATIONS.length - 1) finish(); }
  function finish() { if (ride.done) return; ride.done = true; ride.punched[STATIONS.length - 1] = true; ui.punch(STATIONS.length - 1);
    /* a ride that skipped part of the line has no figures of its own to show: the station card stands, the end card does not */
    if (ride.jumped) return;
    ui.finish({ secs: ride.t, top: ride.top, whistles: ride.whistles, reversals: ride.reversals, bumps: ride.bumps, punched: ride.punched, climbed: Math.max(0, ride.hi - ride.lo), timetable: TIMETABLE }); }
  function place(g) { drive.place(g); steam.clear(); director.snap(); ride.near = -2; ride.spot = -2; ride.snapAir = true; }
  // ----- a look from a place card: the photograph taken there, or its rails laid out straight. The eye stands still; the train goes on being driven under it.
  const LOOK = { kind: null, key: null, def: null, shot: null, posed: false, k: 0, back: null }; const pv = new THREE.Vector3();
  const project = p => { pv.set(p.x, p.y, p.z).project(engine.camera); return [(pv.x * .5 + .5) * canvas.clientWidth, (-pv.y * .5 + .5) * canvas.clientHeight]; };
  function setLook(kind) {
    const sp = ride.spot >= 0 ? SPANS[ride.spot] : null, L = sp && LOOKS[sp.key];
    if (!kind || !L || !L[kind] || !ride.started || ride.done || kind === LOOK.kind) { if (LOOK.kind) { LOOK.kind = null; LOOK.back = null; ui.look(null); sound.click(); } return; }
    const D = L[kind]; LOOK.kind = kind; LOOK.key = sp.key; LOOK.def = D; LOOK.posed = false;
    const narrow = innerWidth <= 760 && D.eyeS; LOOK.shot = { spot: narrow ? D.eyeS : D.eye, pin: narrow ? D.aimS : D.aim, pinK: 1, fov: D.fov, ap: D.ap ?? 22, still: true, frac: 1, sec: 'look' };
    ui.look(kind, L, LOOK.back !== null); Object.assign(LOOK.shot, ui.lookLens()); sound.click();
  }
  /* on a narrow page the photograph's frame is all the model is drawn in, so every drawn dot goes to it */
  const FRM = { on: false, keep: 1 };
  const hooks = { R, stations: STATIONS, scale, looks: LOOKS, look(kind) { if (!kind && LOOK.back !== null) toStory(); else setLook(kind); },
    framed(on) { if (on) { if (!FRM.on) FRM.keep = AD.scale; const r = rideEl.getBoundingClientRect(); AD.scale = Math.min(AD.top, FRM.keep * Math.sqrt(r.width * r.height / Math.max(1, canvas.clientWidth * canvas.clientHeight))); } else if (FRM.on) AD.scale = FRM.keep; FRM.on = on; resize(); },
    gesture() { wake(); },
    setReg(v) { toHand(); if (input.auto) { input.auto = false; ui.auto(false); } const was = d.reg; d.reg = v; if (v > 0) start(); if ((was === 0) !== (v === 0)) sound.click(); },
    setGear(g) { toHand(); if (input.auto) { input.auto = false; ui.auto(false); } const to = g || -d.gear; if (to === d.gear) return; d.gear = to; ride.reversals++; sound.click(true); },
    whistle(v) { setWhistle(v); },
    sound(v) { return sound.toggle(v); },
    auto(v) { toHand(); input.auto = v; ui.auto(v); if (v) { sound.click(); start(); } else d.reg = 0; },
    weather() { sound.click(); return weather.cycle(); }, weatherNow: () => weather.S.mode,
    nudge() { if (scrolly) scrollBy({ top: Math.round(innerHeight * .5), behavior: 'smooth' }); else hooks.auto(true); },
    toRide() { if (!scrolly) rideEl.scrollIntoView({ behavior: 'smooth' }); },
    jump(i) { const m = MK[i]; setLook(null); ui.veil(true); setTimeout(() => {
      /* the first station is a fresh ride; any other is a skip, and the ride stops counting as a whole one */
      if (i === 0) { place(MK[0].g + HALF); d.arrived = false; ride = fresh(); ui.reset(); }
      else { place(R.base[m.leg] + m.s + HALF); ride.jumped = true; ride.done = false; d.arrived = false; root.classList.remove('done'); }
      start(); syncScroll(); ui.veil(false); }, 270); },
    again() { setLook(null); ui.veil(true); setTimeout(() => { place(MK[0].g + HALF); d.arrived = false; ride = fresh(); ui.reset(); start(); syncScroll(); ui.veil(false); }, 270); },
  };
  const ui = createUI(hooks);
  ui.auto(input.auto);

  // ----- the fireman's turn: runs the line, stops at every platform, works the reverse
  let gearWait = 0;
  function autoDrive(dt) {
    if (ride.done) { d.reg = 0; return; }
    if (d.need) { d.reg = 0; gearWait += dt; if (gearWait > 1.2) { d.gear = d.need; ride.reversals++; sound.click(true); gearWait = 0; ride.toot = .5; setWhistle(true); } return; }
    gearWait = 0; if (ride.pause > 0) { ride.pause -= dt; d.reg = 0; if (ride.pause <= 0) { ride.toot = .7; setWhistle(true); } return; }
    /* a look is open: the fireman stands the train where the photograph's train stood, and otherwise holds her where she is */
    if (LOOK.kind) { const gap = LOOK.kind === 'then' && d.gear * R.legs[d.leg].sign > 0 ? LOOK.def.pose - d.g : -1, br = d.v * d.v / (2 * 2.6) + 1; d.reg = gap > br + 22 ? .6 : gap > br ? .3 : 0;
      /* where the photograph's place is past a dead end, she slows for the end as she does on any ride */
      if (d.reg > 0) { const lm = drive.lim(d.leg), room = d.gear * R.legs[d.leg].sign > 0 ? lm[1] - d.p : d.p - lm[0]; if (room < br + 3.5) d.reg = 0; else if (room < 60) d.reg = Math.min(d.reg, .34); }
      if (d.reg > 0) start(); return; }
    const leg = R.legs[d.leg], dir = d.gear * leg.sign, lim = drive.lim(d.leg); const room = dir > 0 ? lim[1] - d.p : d.p - lim[0];
    let want = .85, stop = Infinity;
    if (leg.sign > 0 && dir > 0) for (let i = 0; i < MK.length; i++) { if (MK[i].leg !== d.leg || ride.punched[i]) continue; const gap = MK[i].s + HALF - d.p; if (gap > -2 && gap < stop) stop = gap; }
    const brake = d.v * d.v / (2 * 2.6) + 1.5;
    if (stop < brake) want = 0; else if (stop < brake + 26) want = Math.min(want, .4);
    if (room < brake + 3) want = 0; else if (room < 60) want = Math.min(want, .34);
    d.reg = want; if (want > 0) start();
  }

  // ----- one step of the ride
  const tv = new THREE.Vector3(), tp = new THREE.Vector3(), sp3 = new THREE.Vector3();
  let lastBeat = 0, beatAcc = 0, wisp = 0, jet = 0, wjet = 0, joint = 0, cocks = 0, st = train.state;
  function sim(dt) {
    time += dt;
    if (input.auto) autoDrive(dt);
    if (ride.toot > 0) { ride.toot -= dt; if (ride.toot <= 0) setWhistle(false); }
    const wasMoving = d.moving;
    if (mode === 'scroll') scrub(dt); else drive.step(dt);
    while (d.events.length) { const e = d.events.shift(); sound.clank(e.speed || 0); if ((e.speed || 0) > 2) ride.bumps++; if (e.type === 'arrive') finish(); }
    const leg = R.legs[d.leg]; st = train.place(leg, d.p, d.theta);
    /* a scroll can move her faster than steam could: what is heard and what leaves the chimney keep to an engine's pace */
    const sp = Math.abs(d.v), spS = Math.min(sp, VMAX * 1.2), vf = Math.sign(d.v) * spS * leg.sign, dir = d.gear * leg.sign, working = d.reg > 0 && sp > .05 && Math.sign(d.v) === Math.sign(dir);
    if (ride.started && !ride.done) { if (sp > .05 || ride.t > 0) ride.t += dt; ride.top = Math.max(ride.top, sp); const a = scale.alt(d.g - leg.sign * HALF); ride.lo = Math.min(ride.lo, a); ride.hi = Math.max(ride.hi, a); }
    // the exhaust: four beats to each turn of the wheels
    beatAcc += spS * dt / WHEEL_R * 4 / (2 * Math.PI); const beat = Math.floor(beatAcc);
    if (beat !== lastBeat) { lastBeat = beat; if (sp > .05) { const power = working ? .35 + .65 * d.reg : .1;
        tv.copy(st.fwd).multiplyScalar(vf * .45); tv.y = 2.6 + 3 * power; steam.puff(st.chimney, tv, .5 + .45 * power, 2.4 + 1.8 * power, working ? .5 + .4 * power : .22, 2.4 + power);
        if (working) sound.chuff(power, spS / VMAX, beat & 3); } }
    if (sp <= .05) { wisp -= dt; if (wisp <= 0) { wisp = .3; steam.puff(st.chimney, tv.set(0, 1.1, 0), .32, 2.8, .3, 2.2); } }
    // starting away: steam from the cylinder drains, low and out to both sides
    if (!wasMoving && d.moving) cocks = 1.7;
    if (cocks > 0) { cocks -= dt; jet -= dt; if (jet <= 0) { jet = .07; const rx = st.fwd.z, rz = -st.fwd.x; for (const s of [-1, 1]) { tp.copy(st.pos).addScaledVector(st.fwd, 2.3); tp.x += rx * s * .95; tp.z += rz * s * .95; tp.y += .55; steam.puff(tp, tv.set(rx * s * 3.4, .5, rz * s * 3.4), .3, 1.1, .5, 3.2); } } }
    if (input.whistle) { wjet -= dt; if (wjet <= 0) { wjet = .045; tv.copy(st.fwd).multiplyScalar(vf * .4); tv.y = 5.5; steam.puff(st.whistle, tv, .16, .7, .7, 3.4); } }
    joint += spS * dt; if (joint > 9) { joint -= 9; sound.clack(spS / VMAX); }
    steam.step(dt);
    // stations: which one is near, and whether she has stopped at it
    const c = d.p - leg.sign * HALF; let near = -1, best = 75;
    for (let i = 0; i < MK.length; i++) if (MK[i].leg === d.leg) { const gap = Math.abs(c - MK[i].s); if (gap < best) { best = gap; near = i; } }
    let spot = -1; if (near < 0) for (let i = 0; i < SPANS.length; i++) if (d.g >= SPANS[i].g0 && d.g <= SPANS[i].g1) spot = i;
    if (near !== ride.near || spot !== ride.spot) { ride.near = near; ride.spot = spot; if (!ride.started || (near < 0 && spot < 0)) ui.card(-1); else if (near >= 0) ui.card(near, ride.punched[near]); else ui.place(SPANS[spot]); }
    /* a look belongs to its place: past the place it shuts */
    if (LOOK.kind && (ride.spot < 0 || SPANS[ride.spot].key !== LOOK.key)) setLook(null);
    /* a look asked for by a link opens once the place's card is up */
    if (LOOK.want) { if (performance.now() - LOOK.wantT > 4000) { LOOK.want = null; LOOK.back = null; } else if (ride.spot >= 0 && performance.now() - LOOK.wantT > 650) { const k = LOOK.want; LOOK.want = null; setLook(k); } }
    if (near >= 0 && best < 17 && sp <= .05 && ride.started && !ride.punched[near]) { ride.dwell += dt; if (ride.dwell > .45) punch(near); } else ride.dwell = 0;
    return spS;
  }
  // the air: mist by the stretch of line, lifting once as the page opens
  let lift = frozen ? 0 : 1, clear = 0;
  function air(dt) { const bm = biomeAt(d.g), U = engine.U, y = st.pos.y; lift = Math.max(0, lift - dt / 1.8);
    const W = weather.update(dt, { want: rainAt(d.g) * (1 - LOOK.k), quick: LOOK.k > .02, snap: frozen || ride.snapAir, thunder: s => sound.thunder(s) }); ride.snapAir = false; const m = bm.mist * (1 - .45 * W.rain) * (1 - .8 * LOOK.k) + lift * lift * .9 + W.rain * .07;
    U.uFog.value.set(.0016 + m * .012, .07, y - 24 + m * 22, .008 + m * .028); U.uFogD0.value = engine.lens.focus * Math.max(.2, 1.25 - m * .9);
    const want = q.has('clear') ? +q.get('clear') : Math.max(0, 1 - bm.mist * 4.5) * (1 - W.rain); clear += (want - clear) * (frozen ? 1 : 1 - Math.exp(-dt * .8)); U.uClear.value = clear; }
  function frame(dt, draw) {
    const sp = sim(dt); follow();
    /* a card that stands over the foot of a phone's picture: the engine is kept above it */
    if (director.S.keep || engine.camera.aspect < .9) { const up = ride.done && root.classList.contains('done') && endEl.offsetParent ? endEl : cardEl.classList.contains('on') ? cardEl : null; let c = -1;
      if (up) { const er = up.getBoundingClientRect(), cr = canvas.getBoundingClientRect(); if (er.top - cr.top > cr.height * .3) c = Math.min(.3, 1 - 2 * (er.top - cr.top) / cr.height + .2); } director.S.card = c; }
    aim(); director.update(dt, st, d, ride.near);
    air(dt); scenery.update(engine.camera);
    if (draw !== false) engine.render(st.pos, time);
    ui.update(d, st.pos.y);
    /* the weather holds off while a look is open */
    LOOK.k += ((LOOK.kind ? 1 : 0) - LOOK.k) * (1 - Math.exp(-dt * 1.4));
    if (LOOK.kind) { Object.assign(LOOK.shot, ui.lookLens()); if (LOOK.kind === 'then') LOOK.posed = Math.abs(d.g - LOOK.def.pose) < 11 && Math.abs(d.v) < .8; ui.lookFrame(dt, { p: d.p, leg: d.leg, posed: LOOK.posed, auto: input.auto, project }); }
    const bm = biomeAt(d.g); sound.update(dt, { speed: sp / VMAX, standing: sp <= .05, hill: clamp(st.pos.y / 55), mist: bm.mist, green: clamp(bm.sal + bm.tea * .7 + bm.cedar * .6), rain: weather.S.rain });
  }

  // ----- size, and a drawing scale that follows the frame gap
  const AD = { n: 0, sum: 0, cnt: 0, scale: 1, top: 1, drops: 0, last: 0, checks: 0, good: 0, rose: 0, hold: 0 };
  const deckEl = document.querySelector('.deck'), endEl = document.getElementById('end'), cardEl = document.getElementById('card');
  /* a phone held sideways is short of room: there too the engine's face is kept inside the picture */
  director.S.keep = small && typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
  function resize(reset) { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    /* the controls float over the foot of the picture: the lens is aimed at the middle of what shows above them */
    const foot = deckEl && deckEl.offsetParent && !root.classList.contains('bare') ? Math.max(0, canvas.getBoundingClientRect().bottom - deckEl.getBoundingClientRect().top) : 0;
    if (reset) { AD.scale = +(q.get('dpr') || Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5)); if (!q.has('dpr')) AD.scale = Math.min(AD.scale, Math.sqrt(2.7e6 / (w * h))); }
    if (reset) AD.top = AD.scale;
    engine.setSize(w * AD.scale, h * AD.scale, foot * AD.scale); if (scrolly) climb.style.height = (rideEl.offsetHeight + climbPx) + 'px'; }
  function adapt(gap) {
    if (q.has('noadapt') || frozen || stepped) return; AD.n++; if (AD.n <= 50 || gap > 2000) return;
    AD.sum += Math.min(gap, 400); AD.cnt++; const avg = AD.sum / AD.cnt;
    if (AD.cnt < 45 && !(AD.cnt >= 14 && avg > 60)) return;
    AD.last = avg; AD.checks++; AD.sum = 0; AD.cnt = 0;
    const floor = small ? Math.max(.3, 440 / innerHeight) : Math.max(.55, 520 / innerHeight);
    if (avg <= 19) {
      /* frames have kept to the screen's beat for a while: give back some of what was taken */
      if (avg < 17.6 && AD.scale < AD.top - .01 && AD.checks >= AD.hold) { if (++AD.good >= 6) { AD.good = 0; AD.scale = Math.min(AD.top, AD.scale * 1.12); AD.rose = AD.checks; resize(); } } else AD.good = 0;
      return; }
    AD.good = 0;
    /* a rise that did not hold is not tried again for a while */
    if (AD.rose && AD.checks - AD.rose <= 2) AD.hold = AD.checks + 40;
    if (AD.scale > floor + .01) { AD.scale = Math.max(floor, AD.scale * clamp(Math.sqrt(17 / avg) * .97, .5, .92)); resize(); }
    /* still slow: first the blur behind the glass goes, then shadows are drawn every other frame, then the lens loses its blur */
    if (avg > 24 && AD.checks > 1 && AD.drops < 3) { AD.drops++; if (AD.drops === 1) root.classList.add('lean'); else if (AD.drops === 2) engine.Q.shEvery = 2; else engine.lens.dof = 0; }
  }
  if (scrolly) { try { history.scrollRestoration = 'manual'; } catch (e) {} root.classList.add('scrolly', 'by-scroll'); layKnots();
    addEventListener('scroll', () => { const y = scrollY, isBelow = y > climbPx + 1;
      /* back up from the page below: she lands where her train is, not where the page ended */
      if (below && !isBelow) { hold = 0; syncScroll(); return; }
      /* on the way down to read, the train is held for as long as the page is still moving: a slow machine takes longer over it */
      if (hold) hold = performance.now();
      below = isBelow; if (isBelow || Math.abs(y - progY) < 2) return; progY = -9; if (mode === 'hand') toScroll(); }, { passive: true });
    /* going to read: the train stands where it is, also when a hand was driving, and the page is let go of */
    document.querySelectorAll('a[href="#line"]').forEach(a => a.addEventListener('click', () => { toScroll(); sv = 0; hold = performance.now(); })); }
  /* a finger coming down is not yet a press to a phone's browser; the finger lifting is */
  for (const t of ['pointerdown', 'pointerup', 'touchend', 'click']) rideEl.addEventListener(t, wake, true); addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key !== 'Escape' && e.key !== 'Tab') wake(); });
  resize(true); addEventListener('resize', () => resize(true));
  for (const k of ['exposure', 'aperture', 'punch', 'sat', 'bloom', 'dof']) if (q.has(k)) engine.lens[k] = +q.get(k);
  if (q.has('g')) place(+q.get('g'));
  /* a link that opens the ride at a place on the line, in metres of model: ?at=640 */
  const goAt = (g, look) => { setLook(null); let li = 0; for (let i = 0; i < R.base.length; i++) if (g >= R.base[i]) li = i; const y0 = Math.round(yOf(drive.jOf(li, g - R.base[li]))); start(); scrollTo({ top: y0, behavior: 'instant' }); sj = jAt(y0); sv = 0; jWas = null; drive.scrub(sj, 0, 0); steam.clear(); director.snap(); ride.near = -2; ride.spot = -2; ride.snapAir = true; ride.jumped = true; ride.done = false; d.arrived = false; root.classList.remove('done'); LOOK.want = look || null; LOOK.wantT = performance.now(); };
  if (q.has('at') && scrolly) requestAnimationFrame(() => goAt(+q.get('at'), q.get('look')));
  /* the same from the page below: a photograph or a button there takes the train to its place and opens the look */
  /* the way back to the page below: to where the reader was, with the train left standing where the look put her */
  const landBelow = y => { if (LOOK.kind) setLook(null); LOOK.back = null; LOOK.want = null; toScroll(); sv = 0; hold = performance.now(); scrollTo({ top: y, behavior: 'instant' }); };
  const toStory = () => { const y = LOOK.back; ui.veil(true); setTimeout(() => { if (history.state && history.state.ride) history.back(); else landBelow(y); setTimeout(() => ui.veil(false), 120); }, 240); };
  if (scrolly) { document.querySelectorAll('[data-at]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); wake(); const by = scrollY, lk = a.getAttribute('data-look'); ui.veil(true); setTimeout(() => { goAt(+a.getAttribute('data-at'), lk);
      /* a look opened from the story keeps the reader's place there: its pill, Escape and the browser's Back all return to it */
      if (lk && by > climbPx) { LOOK.back = by; try { history.replaceState({ y: by }, ''); history.pushState({ ride: 1 }, ''); } catch (err) {} } ui.veil(false); }, 270); }));
    /* a source number is followed and come back from: the place it was pressed at is kept for Back */
    document.querySelectorAll('main a[href^="#s"]').forEach(a => { if (/^#s\d+$/.test(a.getAttribute('href'))) a.addEventListener('click', () => { try { history.replaceState({ y: scrollY }, ''); } catch (err) {} }); });
    addEventListener('popstate', e => { const y = e.state && e.state.y; if (typeof y === 'number') landBelow(y); }); }

  // ----- a hand on the picture: drag to look round, tap the engine for a toot
  let drag = null;
  canvas.addEventListener('pointerdown', e => { wake(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), id: e.pointerId }; director.S.held = true; canvas.classList.add('held'); try { canvas.setPointerCapture(e.pointerId); } catch (err) {} });
  /* under a finger an up-and-down move is the scroll's: only a move that sets off across the picture swings the eye, and it never tips it */
  canvas.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (e.pointerType === 'mouse') director.drag(dx, dy);
    else { if (!drag.axis) { const ax = Math.abs(e.clientX - drag.x0), ay = Math.abs(e.clientY - drag.y0); if (ax + ay > 8) drag.axis = ax > ay * 1.2 ? 'x' : 'y'; } if (drag.axis === 'x') director.drag(dx, 0); }
    drag.x = e.clientX; drag.y = e.clientY; });
  const up = e => { if (!drag) return; const still = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6 && performance.now() - drag.t < 400; director.S.held = false; canvas.classList.remove('held'); drag = null;
    if (e.type !== 'pointerup' || !still) return; const r = canvas.getBoundingClientRect(); sp3.copy(st.pos); sp3.y += 1.6; sp3.project(engine.camera);
    const sx = r.left + (sp3.x * .5 + .5) * r.width, sy = r.top + (-sp3.y * .5 + .5) * r.height; if (Math.hypot(e.clientX - sx, e.clientY - sy) < Math.max(70, r.width * .07)) { setWhistle(true); ride.toot = .45; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  // ----- run
  let last = 0, seen = true; const gaps = [];
  const timing = () => { const a = gaps.slice().sort((x, y) => x - y); if (!a.length) return { n: 0 }; const s = a.reduce((x, y) => x + y, 0); return { n: a.length, avg: +(s / a.length).toFixed(1), p50: +a[Math.floor(a.length * .5)].toFixed(1), p95: +a[Math.floor(a.length * .95)].toFixed(1), max: +a[a.length - 1].toFixed(1) }; };
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { seen = es[0].isIntersecting; sound.away(!seen || document.hidden); }, { threshold: .02 }).observe(canvas);
  document.addEventListener('visibilitychange', () => sound.away(!seen || document.hidden));
  function loop(now) { requestAnimationFrame(loop); if (!seen || document.hidden) { last = 0; return; } const gap = last ? now - last : 16.7; last = now; if (gaps.length < 4000) gaps.push(gap); adapt(gap); frame(Math.min(.05, gap / 1000)); frames++; if (frames === 2) ui.live(); }
  function still() { resize(); frame(0); }
  if (frozen) { const v = +(q.get('v') || 0), roll = +(q.get('roll') || 0); if (v && roll) { place(d.g - v * roll * R.legs[d.leg].sign * d.gear); d.gear = q.has('rev') ? -R.legs[d.leg].sign : d.gear; d.reg = clamp(v / VMAX); d.v = v * d.gear * R.legs[d.leg].sign; ride.started = true; ui.start(); for (let i = 0; i < roll * 30; i++) { sim(1 / 30); aim(); director.update(1 / 30, st, d, ride.near); } }
    else if (q.has('started')) { ride.started = true; ui.start(); for (let i = 0; i < 40; i++) sim(1 / 30); }
    time = +(q.get('freeze') || 0); still(); ui.live(); }
  /* ?film: nothing runs by the clock; whoever is filming calls step(dt, draw) */
  else if (stepped) { resize(true); frame(0); ui.live(); }
  else requestAnimationFrame(loop);
  window.__ghoom = { hooks, setWhistle, step(dt, draw) { frame(dt, draw); frames++; }, timing, clearTiming: () => { gaps.length = 0; }, R, d, drive, ride: () => ride, engine, world, scenery, train, director, steam, sound, weather, input, AD, MK, place,
    mode: () => mode, jAt, yOf, stopJ, syncScroll,
    /* a cut, for whoever is filming: the page and the train are put at y together */
    cutTo(y) { scrollTo({ top: Math.round(y), behavior: 'instant' }); sj = jAt(y); sv = 0; drive.scrub(sj, 0, 0); steam.clear(); director.snap(); ride.near = -2; ride.spot = -2; ride.snapAir = true; },
    state: () => ({ mode, j: +drive.jOf().toFixed(1), y: Math.round(scrollY), climb: climbPx, rain: +weather.S.rain.toFixed(2), wet: +weather.S.wet.toFixed(2), lamp: +weather.S.lamp.toFixed(2), weather: weather.S.mode, woke, g: +d.g.toFixed(1), leg: d.leg, p: +d.p.toFixed(1), v: +d.v.toFixed(2), gear: d.gear, reg: +d.reg.toFixed(2), need: d.need, started: ride.started, done: ride.done, look: LOOK.kind, posed: LOOK.posed, lk: ui.lookInfo(), card: document.getElementById('card').classList.contains('on'), punched: ride.punched.map(Number).join(''), near: ride.near, whistles: ride.whistles, reversals: ride.reversals,
      frames, scale: +AD.scale.toFixed(2), gap: +AD.last.toFixed(1), drops: AD.drops, px: engine.size(), steam: steam.count(), cam: engine.camera.position.toArray().map(x => +x.toFixed(1)), pos: st.pos.toArray().map(x => +x.toFixed(1)), alt: Math.round(scale.alt(d.g - R.legs[d.leg].sign * HALF)), sound: sound.state(), nose: director.S.nose.map(x => +x.toFixed(3)), tilt: [+director.S.dA.toFixed(3), +director.S.dE.toFixed(3)], level: +sound.level().toFixed(4), shot: director.S.shot && director.S.shot.sec, lens: [+engine.lens.focus.toFixed(1), +engine.lens.aperture.toFixed(1)] }) };
  window.__stage = { ready: () => true, render: still, status: () => ({ built, trees: world.treeCount, tiles: world.tiles.length, calls: engine.renderer.info.render.calls, tris: engine.renderer.info.render.triangles, ...window.__ghoom.state() }) };
}
