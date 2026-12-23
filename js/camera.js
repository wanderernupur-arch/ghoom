// camera.js: the director. Each stretch of the line has a way of being looked at: riding beside the engine, waiting for it
// on a hillside, or from the cab roof. The camera is always an orbit about the train (a bearing, a height angle, a distance,
// a lens), so shots ease into each other and a hand on the picture can swing it round.
import * as THREE from 'three';
import { at } from './route.js';

const RAD = Math.PI / 180; const lerp = (a, b, k) => a + (b - a) * k; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// the shots of the ride, and where along the line each begins
export function shotPlan(R) {
  const loopC = R.loops.loop, batC = R.loops.batasia;
  const rev = (() => { const a = at(R.legs[1], R.legs[1].len / 2); return { x: a.x, y: a.y, z: a.z }; })();
  // a spot is a place to stand; a chase is a place beside the engine: az off its nose (minus is its left), el up, d away, fov, lead back along the train
  const SHOTS = {
    plains:     [{ az: -50, el: 13, d: 31, fov: 27, lead: 5, ap: 12 }, { az: -74, el: 19, d: 46, fov: 25, lead: 7, ap: 15 }],
    forest:     [{ az: -30, el: 16, d: 36, fov: 27, lead: 6, ap: 16 }, { az: -66, el: 24, d: 44, fov: 26, lead: 8, ap: 15 }],
    loop:       [{ az: -44, el: 15, d: 36, fov: 27, lead: 6, ap: 15 }, { spot: [loopC.x - 60, loopC.y + 58, loopC.z + 52], pin: [loopC.x, loopC.y + 3, loopC.z], pinK: .55, fov: 36, ap: 16, from: loopC.g0 - 40 }, { az: -64, el: 20, d: 44, fov: 26, lead: 7, ap: 15, from: loopC.g1 + 70 }],
    tindharia:  [{ az: -58, el: 17, d: 40, fov: 26, lead: 7, ap: 14 }],
    reverse:    [{ spot: [rev.x - 84, rev.y + 40, rev.z + 26], tight: 17, ap: 18 }],
    tea:        [{ az: -72, el: 16, d: 46, fov: 25, lead: 8, ap: 15 }, { az: -24, el: 11, d: 34, fov: 27, lead: 5, ap: 15 }, { az: -112, el: 30, d: 58, fov: 25, lead: 10, ap: 17 }],
    /* the bazaar's houses stand close and tall: every look here stays above their roofs, and so do the swings between them */
    /* the eye comes round ahead of the engine out in the tea, before the first house, and then keeps to the street */
    kurseong:   [{ az: -5, el: 25, d: 38, fov: 30, lead: 3, ap: 13, keep: true, from: R.secs.find(s => s.name === 'kurseong').g0 - 95 }, { az: -31, el: 27, d: 46, fov: 26, lead: 7, ap: 13, keep: true }, { az: 9, el: 23, d: 40, fov: 28, lead: 4, ap: 13, keep: true }],
    cedar:      [{ az: -27, el: 13, d: 33, fov: 28, lead: 5, ap: 14 }, { az: -62, el: 22, d: 44, fov: 26, lead: 7, ap: 15 }],
    ghum:       [{ az: -46, el: 12, d: 34, fov: 27, lead: 6, ap: 12 }],
    batasia:    [{ az: -60, el: 14, d: 40, fov: 27, lead: 7, ap: 13 }, { spot: [batC.x + 50, batC.y + 17, batC.z + 54], pin: [batC.x, batC.y + 16, batC.z], pinK: .7, fov: 41, ap: 7, from: batC.g0 - 46 }, { az: -58, el: 13, d: 40, fov: 27, lead: 7, ap: 13, from: batC.g1 + 40 }],
    darjeeling: [{ az: -62, el: 20, d: 46, fov: 26, lead: 8, ap: 14 }, { az: -40, el: 12, d: 30, fov: 28, lead: 5, ap: 11 }, /* standing at the last platform, the eye comes round to put the snow range behind the train */ { az: -128, el: 8, d: 44, fov: 30, lead: 8, ap: 12, up: 4, from: (R.marks.darjeeling.g ?? 3201.9) + 4 }],
  };
  // where along a section each of its shots begins, as a share of the section
  const plan = []; for (const s of R.secs) { const list = SHOTS[s.name] || [{ az: -60, el: 18, d: 44, fov: 26, lead: 7, ap: 14 }]; list.forEach((sh, i) => plan.push({ g: sh.from ?? (s.g0 + (s.g1 - s.g0) * i / list.length), sec: s.name, ...sh })); }
  plan.sort((a, b) => a.g - b.g);
  return { SHOTS, plan };
}

/* the lines the ride's own eye looks along, from the eye to the train, every few metres of the line, on a wide page and an upright one,
   through each swing from one shot to the next and from either side at a station: six numbers a line, the eye and then what it looks at */
export function rideSight(R, step = 4) {
  const { plan } = shotPlan(R); const out = []; const marks = Object.values(R.marks).map(m => m.g ?? (R.base[m.leg] + m.s));
  const idx = g => { let k = 0; for (let i = 0; i < plan.length; i++) if (plan[i].g <= g + .01) k = i; return k; };
  for (let li = 0; li < R.legs.length; li++) { const leg = R.legs[li];
    for (let s = 0; s <= leg.len; s += step) { const g = R.base[li] + s, a = at(leg, s), b = a.b * RAD, fx = Math.sin(b), fz = -Math.cos(b), head = Math.atan2(fx, fz);
      const k = idx(g), sh = plan[k], prev = k > 0 && g - sh.g < 60 ? plan[k - 1] : null; const station = marks.some(m => Math.abs(m - g) < 120);
      const aims = [[a.x - fx * 6, a.y + 1.5, a.z - fz * 6], [a.x + fx * 1.5, a.y + 1.2, a.z + fz * 1.5], [a.x - fx * 15, a.y + 1.8, a.z - fz * 15], [a.x - fx * 25, a.y + 1.8, a.z - fz * 25]];
      const eyes = []; const chase = (az, el, d) => { for (const tall of [0, 1]) { const m = Math.abs(az), sg = az < 0 ? -1 : 1; const az2 = tall ? sg * (m <= 90 ? m * .56 : 180 - (180 - m) * .56) : az, dd = d * (tall ? 1.12 : 1), A = head + az2 * RAD, E = el * RAD;
          eyes.push([a.x + dd * Math.sin(A) * Math.cos(E), a.y + 1.5 + dd * Math.sin(E), a.z + dd * Math.cos(A) * Math.cos(E)]); } };
      const add = q => { if (q.spot) eyes.push([q.spot[0], q.spot[1], q.spot[2]]); else { chase(q.az, q.el, q.d); if (station && !q.keep) chase(-q.az, q.el, q.d); } };
      add(sh);
      if (prev) { add(prev); if (!prev.spot && !sh.spot) for (const t of [.25, .5, .75]) chase(prev.az + (sh.az - prev.az) * t, prev.el + (sh.el - prev.el) * t, prev.d + (sh.d - prev.d) * t); }
      for (const e of eyes) for (const t of aims) out.push(e[0], e[1], e[2], t[0], t[1], t[2]); } }
  return new Float32Array(out);
}

export function createDirector(R, world, engine, MK = [], sides = []) {
  const cam = engine.camera; const hAt = world.hAt;
  const pt = (name, off = 0) => { const m = R.marks[name], leg = R.legs[m.leg]; return at(leg, m.s + off); };
  const { SHOTS, plan } = shotPlan(R);
  const S = { A: 0, E: .3, D: 44, F: 26, ap: 14, up: 0, lift: 0, P: new THREE.Vector3(), pk: 0, T: new THREE.Vector3(), init: false, dA: 0, dE: 0, zoom: 1, held: false, idle: 9, mode: 'follow', shot: null, force: null, kx: 0, ky: 0, third: 0, floor: -.3, card: -1, keep: false, nose: [0, 0] };
  const T = new THREE.Vector3(), C = new THREE.Vector3(), v = new THREE.Vector3(), EN = new THREE.Vector3(), NS = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function pick(g) { let s = plan[0]; for (const p of plan) if (p.g <= g + .01) s = p; return s; }
  function update(dt, st, d, near = -1) {
    const sh = S.force || pick(d.g); S.shot = sh; const head = Math.atan2(st.fwd.x, st.fwd.z);
    let A, E, D, F, ap = sh.ap ?? 14;
    // an upright screen is narrow: the eye goes to the engine itself and comes round toward her nose, so it is a coach that leaves the picture
    const tall = Math.min(1, Math.max(0, (.9 - cam.aspect) / .2));
    const lead = lerp(sh.lead ?? 8, Math.min(sh.lead ?? 8, 1.2), tall);
    T.copy(st.pos).addScaledVector(st.fwd, -lead); T.y += 1.5;
    // a spot that holds a place in frame looks part way between that place and the train
    S.pk = lerp(S.pk, sh.pin ? sh.pinK : 0, S.init ? 1 - Math.exp(-dt * (sh.still ? 2.4 : 1.2)) : 1); if (sh.pin) S.P.set(sh.pin[0], sh.pin[1], sh.pin[2]); if (S.pk > .002) T.lerp(S.P, S.pk);
    if (sh.spot) { C.set(sh.spot[0], Math.max(sh.spot[1], hAt(sh.spot[0], sh.spot[2]) + 5), sh.spot[2]); v.copy(C).sub(T); D = v.length(); A = Math.atan2(v.x, v.z); E = Math.asin(v.y / D); F = sh.fov ?? Math.min(34, Math.max(15, 2 * Math.atan((sh.tight ?? 27) / D) / RAD));
      /* a still look is framed on the page: its lens is the frame's, opened out to the whole picture */
      if (sh.still) F = Math.min(100, 2 * Math.atan(Math.tan(F * RAD / 2) / (sh.frac || 1)) / RAD); }
    else { // at a station the camera stands across the line from the platform
      let az = near >= 0 && sides[near] && !sh.keep ? sides[near] * Math.abs(sh.az) : sh.az;
      if (tall > 0) { const m = Math.abs(az), s = az < 0 ? -1 : 1; az = s * (m <= 90 ? lerp(m, m * .56, tall) : lerp(m, 180 - (180 - m) * .56, tall)); }
      A = head + az * RAD; E = sh.el * RAD; D = sh.d; F = sh.fov;
      // a train seen end on runs deep into the picture: close the lens so all of it stays sharp
      ap = ap * Math.pow(D / 50, 2) * 1.75 / (1 + 2.2 * Math.abs(Math.cos(az * RAD)) * Math.cos(E)); ap = Math.min(22, Math.max(2.5, ap)); }
    // an upright screen is narrow: a wider lens from a little further off keeps the engine and a coach in it
    if (cam.aspect < .85 && !sh.still) { const k = Math.min(1, (.85 - cam.aspect) / .3); F *= 1 + .5 * k; if (!sh.spot) D *= 1 + .12 * k; }
    // a hand on the picture
    S.idle += dt; if (sh.still) { const k = Math.exp(-dt * 7); S.dA *= k; S.dE *= k; } else if (!S.held && S.idle > 1.6) { const k = Math.exp(-dt * 1.3); S.dA *= k; S.dE *= k; }
    // where less motion is asked for, a change of shot is a cut, not a swing
    if (calm && S.init && (Math.abs(wrap(A - S.A)) > .5 || Math.abs(D - S.D) > 30)) { S.init = false; S.init2 = false; }
    /* a train run fast by the scroll is kept in the picture: the eye swings and follows quicker with her speed */
    const quick = 1 + Math.max(0, Math.abs(d.v) - 42) / 45;
    const k = S.init ? 1 - Math.exp(-dt * (sh.still ? 2.4 : sh.spot ? 1.1 : 1.5) * quick) : 1;
    S.A += wrap(A - S.A) * k; S.E = lerp(S.E, E, k); S.D = lerp(S.D, D, k); S.F = lerp(S.F, F, k); S.ap = lerp(S.ap, ap, k); S.up = lerp(S.up, sh.up ?? 0, k);
    const cut = !S.init; S.T.lerp(T, S.init ? 1 - Math.exp(-dt * Math.max(7, Math.abs(d.v) / 5)) : 1); S.init = true;
    const a = S.A + S.dA, e = Math.min(1.35, Math.max(.05, S.E + S.dE)), dist = S.D * S.zoom;
    C.set(S.T.x + dist * Math.sin(a) * Math.cos(e), S.T.y + dist * Math.sin(e), S.T.z + dist * Math.cos(a) * Math.cos(e));
    // the ground never comes between the eye and the train: where a hill would, the eye rises over it
    let need = Math.max(0, hAt(C.x, C.z) + 2.4 - C.y); const dx = C.x - S.T.x, dz = C.z - S.T.z;
    /* a still look stands where it stands: it does not rise to keep the train in sight */
    if (!sh.still) for (let t = .14; t < .99; t += .085) { const h = hAt(S.T.x + dx * t, S.T.z + dz * t) + 1.3; const want = S.T.y + (h - S.T.y) / t - C.y; if (want > need) need = want; }
    // and the same for the engine herself, who rides ahead of where the eye rests
    EN.copy(st.pos).addScaledVector(st.fwd, 1.5); EN.y += 1.2; const ex = C.x - EN.x, ez = C.z - EN.z;
    if (!sh.still) for (let t = .1; t < .99; t += .085) { const h = hAt(EN.x + ex * t, EN.z + ez * t) + 1.2; const want = EN.y + (h - EN.y) / t - C.y; if (want > need) need = want; }
    S.lift += (need - S.lift) * (S.init2 ? 1 - Math.exp(-dt * (need > S.lift ? 7 : 1.1)) : 1); S.init2 = true; C.y += S.lift;
    cam.position.copy(C); cam.fov = S.F; cam.updateProjectionMatrix(); cam.lookAt(S.T.x, S.T.y + S.up, S.T.z);
    /* an upright screen is too narrow to trust the swing of the eye: the engine's face is held on the third of the picture she is heading for, and so inside it.
       It is kept off the top and the foot, where the bar and a card stand, and above a card that is up. A phone held sideways keeps her face inside the picture the same way, without the third */
    NS.copy(st.pos).addScaledVector(st.fwd, 3); NS.y += 1.5; cam.updateMatrixWorld();
    if ((tall > 0 || S.keep) && !sh.still) { const me = cam.matrixWorld.elements, hs = st.fwd.x * me[0] + st.fwd.z * me[2], want = Math.min(1, Math.max(-1, hs / .25)) / 3, lo = Math.max(tall > 0 ? -.3 : -.55, S.card);
      S.third = cut ? want : lerp(S.third, want, 1 - Math.exp(-dt * 2.4)); S.floor = cut ? lo : lerp(S.floor, lo, 1 - Math.exp(-dt * 1.5)); const tv = Math.tan(S.F * RAD / 2), th = tv * cam.aspect, top = Math.max(tall > 0 ? .42 : .55, S.floor + .1);
      for (let i = 0; i < 2; i++) { v.copy(NS).project(cam); if (Math.abs(v.z) > 1) break; const gy0 = Math.min(top, Math.max(S.floor, v.y)), gx = tall > 0 ? lerp(v.x, S.third, tall) : Math.min(.7, Math.max(-.7, v.x)), gy = tall > 0 ? lerp(v.y, gy0, tall) : gy0;
        cam.rotateOnWorldAxis(UP, Math.atan(gx * th) - Math.atan(v.x * th)); cam.rotateX(Math.atan(v.y * tv) - Math.atan(gy * tv)); cam.updateMatrixWorld(); } }
    v.copy(NS).project(cam); S.nose[0] = v.x; S.nose[1] = v.y;
    /* a still look's frame may stand off the middle of the picture: the lens is shifted, so what the look aims at falls in the middle of its frame */
    const wx = sh.still && sh.shift ? sh.shift[0] : 0, wy = sh.still && sh.shift ? sh.shift[1] : 0; S.kx = lerp(S.kx, wx, k); S.ky = lerp(S.ky, wy, k);
    if (Math.abs(S.kx) > 1e-4 || Math.abs(S.ky) > 1e-4) { const pe = cam.projectionMatrix.elements; pe[8] -= S.kx; pe[9] -= S.ky; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    engine.lens.focus = C.distanceTo(S.T); engine.lens.aperture = S.ap;
    engine.U.uAim.value.copy(S.T); engine.U.uAim2.value.copy(EN);
  }
  const drag = (dx, dy) => { if (S.shot && S.shot.still) return; S.dA -= dx * .006; S.dE = Math.min(.9, Math.max(-.5, S.dE + dy * .004)); S.idle = 0; };
  const zoom = f => { S.zoom = Math.min(1.7, Math.max(.55, S.zoom * f)); };
  return { S, update, drag, zoom, plan, SHOTS, snap() { S.init = false; S.init2 = false; } };
}
