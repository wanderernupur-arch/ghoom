// scenery.js: what people built beside the line, and what stands far off. Houses with tin roofs, a bazaar the train runs
// through, stations with their boards, the piers of the two bridges, prayer flags, the garden inside the last loop,
// the ridges across the valley and the snow range beyond them.
import * as THREE from 'three';
import { inLookView } from './content.js';
import { Builder, mat4, lin, propMaterial, treeMaterial } from './engine.js';
import { makeKit, Scatter, buildGlow } from './detail.js';
import { at } from './route.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hsh = (x, y) => { let h = (Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hsh(xi, yi), b = hsh(xi + 1, yi), c = hsh(xi, yi + 1), d = hsh(xi + 1, yi + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
const fbm = (x, y, o = 4) => { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s / n; };

const WALLS = ['#e8dcc0', '#e3b5a4', '#b9d3df', '#bfe0c8', '#ecd27a', '#efefe6', '#cdbfe0', '#e7c9a0', '#9fc3c9'].map(lin);
const ROOFS = ['#8f3b2e', '#3f7a5a', '#4a78a8', '#9a5a3a', '#8d8f92', '#2f7f86', '#a33a34', '#5a6a7a'].map(lin);
const AWN = ['#c8372d', '#e0a526', '#2f6fb3', '#2e8b57', '#d9682a', '#7a4fb0'].map(lin);
const SIDE_SET = [-1, 0, -1, 1, 0, 0];        // which side of the line the platform is on, by station: +1 is the driver's right going up; 0 leaves it to the ground

export function buildScenery(engine, R, world, stations) {
  const { hAt, ground: G } = world; const root = world.root; const prop = world.prop; const rnd = rng(21);
  // ---------- shared shapes: the kit of parts (detail.js), and lists of plain boxes by their finish
  const lean = engine.Q.name === 'low'; const kit = makeKit(lean);
  const houseMat = treeMaterial(engine); const vegMat = propMaterial(engine, { side: THREE.DoubleSide });
  const sc = new Scatter(root); const glow = []; const shopSigns = [];
  const lampAt = (x, y, z, size = 2.4, c = [1., .7, .36]) => glow.push(x, y, z, c[0], c[1], c[2], size);
  const BX = {}; const box = (x, y, z, ry, sx, sy, sz, col, fin = 0) => { const f = fin === true ? 1 : fin; (BX[f] || (BX[f] = [])).push([x, y, z, ry, sx, sy, sz, col]); };
  const STATION_SIDE = SIDE_SET.map((s, id) => { if (s) return s; const m = [R.marks.njp, R.marks.sukna, R.marks.tindharia, R.marks.kurseong, R.marks.ghum, R.marks.darjeeling][id]; const c = at(R.legs[m.leg], m.s), b = c.b * Math.PI / 180, rx = Math.cos(b), rz = Math.sin(b);
    return hAt(c.x + rx * 11, c.z + rz * 11) > hAt(c.x - rx * 11, c.z - rz * 11) ? 1 : -1; });
  const taken = new Set(); const cellKey = (x, z) => Math.round(x / 7) + ':' + Math.round(z / 7);
  const frame = p => { const b = p.b * Math.PI / 180; return { fx: Math.sin(b), fz: -Math.cos(b), rx: Math.cos(b), rz: Math.sin(b), b }; };
  // where a point of a model lands once the model is turned and set down
  const land = (x, z, yaw, lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
  const tintOf = () => { const k = .92 + rnd() * .16; return [k, k, k]; };
  function house(x, z, yaw) { const v = kit.houses[Math.floor(rnd() * kit.houses.length)]; const y = Math.min(hAt(x, z), hAt(x + Math.sin(yaw) * v.d * .5, z + Math.cos(yaw) * v.d * .5));
    sc.put('house' + v.id, v.geo, houseMat, x, y, z, yaw, 1, tintOf()); return v; }
  const person = (x, y, z, yaw, picker) => { const list = picker ? kit.pickers : kit.people; const i = Math.floor(rnd() * list.length); sc.put((picker ? 'pk' : 'pp') + i, list[i], prop, x, y, z, yaw, .95 + rnd() * .1); };
  const wb = new Builder(); const cWire = lin('#1c1c1e');
  const wire = (a, e, sag = .5, seg = 5, th = .034) => { let px = a[0], py = a[1], pz = a[2]; for (let k = 1; k <= seg; k++) { const t = k / seg; const x = a[0] + (e[0] - a[0]) * t, y = a[1] + (e[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, z = a[2] + (e[2] - a[2]) * t;
      const dx = x - px, dy = y - py, dz = z - pz, len = Math.hypot(dx, dy, dz); wb.add(new THREE.BoxGeometry(th, th, len), mat4((x + px) / 2, (y + py) / 2, (z + pz) / 2, -Math.asin(dy / len), Math.atan2(dx, dz), 0), cWire, 1); px = x; py = y; pz = z; } };

  // ---------- towns: houses in rows that step up and down the slope
  for (const t of R.track) for (let i = 0; i < t.pts.length; i += 3) { const p = t.pts[i]; const town = p.bm.town; if (town < .2 || p.stub) continue; const f = frame(p);
    for (const side of [-1, 1]) for (const [d0, prob] of [[11.5, .75], [22, .6], [33, .45], [45, .3], [58, .2]]) { if (rnd() > prob * town) continue;
      if (p.street && d0 < 15) continue; if (p.station !== undefined && d0 < 24) continue;
      const d = d0 + rnd() * 4, x = p.x + f.rx * side * d + (rnd() - .5) * 3, z = p.z + f.rz * side * d + (rnd() - .5) * 3; const o = G.cellAt(x, z); if (G.Dm[o] < Math.min(d - 3, 9.5)) continue;
      if (Math.hypot(x - R.loops.batasia.x, z - R.loops.batasia.z) < R.loops.batasia.r + 20 || Math.hypot(x - R.loops.loop.x, z - R.loops.loop.z) < R.loops.loop.r + 4) continue;
      const k = cellKey(x, z); if (taken.has(k)) continue; taken.add(k); taken.add(cellKey(x + 3.5, z)); taken.add(cellKey(x - 3.5, z)); taken.add(cellKey(x, z + 3.5)); taken.add(cellKey(x, z - 3.5));
      const yaw = Math.atan2(-side * f.rx, -side * f.rz) + (rnd() - .5) * .3; house(x, z, yaw);
      if (rnd() < .3) { const [px, pz] = land(x, z, yaw, (rnd() - .5) * 3, 4.6 + rnd() * 1.5); person(px, hAt(px, pz), pz, rnd() * 6.28); } } }
  // ---------- the bazaar: shop fronts close on both sides of the rails, awnings out over the road
  for (const t of R.track) { let acc = [0, 0], nth = 0;
    for (let i = 1; i < t.pts.length; i++) { const p = t.pts[i]; if (!p.street) continue; const f = frame(p);
      for (const side of [-1, 1]) { const si = side > 0 ? 1 : 0; if (p.station !== undefined && STATION_SIDE[p.station] === side) continue; acc[si] -= 2; if (acc[si] > 0) continue;
        const v = kit.shops[Math.floor(rnd() * kit.shops.length)]; const w = v.w, dep = v.d; acc[si] = w + .25; const d = 5.3 + dep / 2; nth++;
        const x = p.x + f.rx * side * d + f.fx * w / 2, z = p.z + f.rz * side * d + f.fz * w / 2; const yaw = Math.atan2(-side * f.rx, -side * f.rz); const y = p.y - .1;
        sc.put('shop' + v.id, v.geo, prop, x, y, z, yaw, 1, tintOf());
        for (const a of v.signs) { const [wx, wz] = land(x, z, yaw, a.x, a.z); shopSigns.push({ x: wx, y: y + a.y, z: wz, yaw, w: a.w, h: a.h }); }
        for (const bl of v.bulbs) { const [wx, wz] = land(x, z, yaw, bl[0], bl[2]); lampAt(wx, y + bl[1], wz, 3.2); }
        const mx = p.x + f.fx * w / 2, mz = p.z + f.fz * w / 2;
        if (rnd() < .5) { const u = (rnd() - .5) * w * .7; sc.put('crate', kit.crate, prop, mx + f.rx * side * 4.5 + f.fx * u, p.y + .1, mz + f.rz * side * 4.5 + f.fz * u, yaw + rnd(), .7 + rnd() * .3); }
        for (let k = 0; k < 2; k++) if (rnd() < .6) { const u = (rnd() - .5) * w * .9, o = 3.7 + rnd() * 1.2; person(mx + f.rx * side * o + f.fx * u, p.y + .1, mz + f.rz * side * o + f.fz * u, rnd() * 6.28); }
        if (rnd() < .13) { const ji = Math.floor(rnd() * kit.jeeps.length); sc.put('jeep' + ji, kit.jeeps[ji], prop, mx + f.rx * side * 3.75, p.y + .1, mz + f.rz * side * 3.75, Math.atan2(f.fx, f.fz) + (side > 0 ? 0 : Math.PI)); }
        if (nth % 5 === 0) wire([p.x + f.rx * 5.2, p.y + 5.6, p.z + f.rz * 5.2], [p.x - f.rx * 5.2 + f.fx * 2.5, p.y + 5.9, p.z - f.rz * 5.2 + f.fz * 2.5], .9, 6);
        taken.add(cellKey(x, z)); } } }

  // ---------- stations: a platform, the station house with its canopy, benches, lamps, a fence, two name boards, signals
  const signs = [];
  const station = (id) => { const m = [R.marks.njp, R.marks.sukna, R.marks.tindharia, R.marks.kurseong, R.marks.ghum, R.marks.darjeeling][id]; const leg = R.legs[m.leg]; const side = STATION_SIDE[id];
    const c = at(leg, m.s), f = frame(c); const L = 54; const conc = lin('#b9b3a4'), edge = lin('#e7c531');
    const P = (along, out, up) => [c.x + f.fx * along + f.rx * side * out, c.y + up, c.z + f.fz * along + f.rz * side * out];
    const yaw = -f.b; const face = Math.atan2(-side * f.rx, -side * f.rz);
    { const [x, y, z] = P(0, 4.3, .22); box(x, y, z, yaw, 5.4, .56, L, conc, 11); const [x2, y2, z2] = P(0, 1.74, .51); box(x2, y2, z2, yaw, .22, .03, L, edge); const [x3, y3, z3] = P(0, 1.6, .18); box(x3, y3, z3, yaw, .16, .62, L, lin('#8d8679'), 9); }
    { const [x, , z] = P(-4, 9.2, 0); sc.put('station', kit.station.geo, prop, x, c.y + .2, z, face, 1, id === 4 ? [1.03, 1, .95] : [1, 1, 1]);
      for (const l of kit.station.lamps) { const [wx, wz] = land(x, z, face, l[0], l[2]); lampAt(wx, c.y + .2 + l[1], wz, 1.7); } }
    for (const a of [9.5, 15, 21]) { const [x, y, z] = P(a, 6.2, .5); sc.put('bench', kit.bench, prop, x, y, z, face); }
    for (const a of [-23, 23]) { const [x, y, z] = P(a, 3.6, 0); for (const dx of [-1.45, 1.45]) box(x + f.fx * dx, y + 1.3, z + f.fz * dx, yaw, .12, 2.2, .12, lin('#2a2a28'), 1); signs.push({ id, pos: [x, y + 2.25, z], yaw: yaw + Math.PI / 2 }); }
    for (const a of [-21, 12, 26]) { const [x, y, z] = P(a, 6.5, .5); sc.put('lamp', kit.lamp, prop, x, y, z, face); const [gx, gz] = land(x, z, face, 0, .9); lampAt(gx, y + 3.9, gz, 3.6); }
    for (let a = -26; a <= 26; a += 2) { if (a > -13.5 && a < 5.5) continue; const [x, y, z] = P(a, 6.9, .5); sc.put('fence', kit.fence, prop, x, y, z, face); if ((a + 26) % 6 === 0) { const [px, py, pz] = P(a + .5, 6.45, .5); const pi = ((a + 26) / 6) % 3; sc.put('pot' + pi, kit.pot[pi], prop, px, py, pz, a); } }
    const np = 4 + Math.floor(rnd() * 4); for (let k = 0; k < np; k++) { const a = -24 + rnd() * 48, o = a > -13 && a < 5 ? 2.5 + rnd() * 1.0 : 2.5 + rnd() * 3.4; const [x, y, z] = P(a, o, .5); person(x, y, z, face + (rnd() - .5) * 2.4); }
    { const [x, y, z] = P(7.4, 5.7, .5); sc.put('crate', kit.crate, prop, x, y, z, yaw + .4, 1); }
    for (const a of [-L / 2 - 9, L / 2 + 9]) { const x = c.x + f.fx * a - f.rx * side * 2.8, z = c.z + f.fz * a - f.rz * side * 2.8; const dm = G.Dm[G.cellAt(x, z)]; if (dm < 2.2 || dm > 6) continue; const y = hAt(x, z);
      sc.put('signal', kit.signal, prop, x, y, z, Math.atan2(side * f.rz, -side * f.rx)); lampAt(x, y + 5.55, z, 1.5, [1., .2, .1]); }
    if (id === 2 || id === 3) { const x = c.x + f.fx * 21 - f.rx * side * 4.8, z = c.z + f.fz * 21 - f.rz * side * 4.8; if (G.Dm[G.cellAt(x, z)] > 3.6) sc.put('tank', kit.tank, prop, x, hAt(x, z), z, yaw); }
  };
  for (let id = 0; id < 6; id++) station(id);
  // the buffer stops at the two dead ends and at Darjeeling
  const stops = [[R.legs[0], R.legs[0].len - .6], [R.legs[2], .6], [R.legs[2], R.legs[2].len - .6]];
  for (const [leg, s] of stops) { const c = at(leg, s), f = frame(c); box(c.x, c.y + .75, c.z, -f.b, 1.5, .34, .26, lin('#b5271f'), true); for (const sgn of [-1, 1]) box(c.x + f.rx * sgn * .5, c.y + .45, c.z + f.rz * sgn * .5, -f.b, .14, .9, .5, lin('#2a2a28')); }

  // ---------- the bridges: stone piers either side of the track that passes beneath
  const seen = []; for (const cr of R.crossings) { if (seen.some(s => Math.hypot(s.x - cr.x, s.z - cr.z) < 12)) continue; seen.push(cr); const b = cr.b * Math.PI / 180, fx = Math.sin(b), fz = -Math.cos(b); const hgt = cr.y - cr.low + 2.4;
    for (const sgn of [-1, 1]) { const x = cr.x + fx * sgn * 6.6, z = cr.z + fz * sgn * 6.6; box(x, cr.y - .9 - hgt / 2, z, -b, 3.4, hgt, 2.4, lin('#8d8474'), 9); box(x, cr.y - .82, z, -b, 3.8, .3, 2.8, lin('#a39a88'), 9); } }

  // ---------- the garden in the last loop: rings of flower beds round a plain stone memorial
  { const cx = R.loops.batasia.x, cz = R.loops.batasia.z; const y = hAt(cx, cz);
    box(cx, y + .25, cz, 0, 7, .5, 7, lin('#b9b3a4'), 9); box(cx, y + .75, cz, 0, 4.4, .5, 4.4, lin('#a8a294'), 9); box(cx, y + 4.2, cz, Math.PI / 4, 1.5, 6.5, 1.5, lin('#c9c2b0'), 9); box(cx, y + 7.8, cz, Math.PI / 4, .9, .9, .9, lin('#c9c2b0'), 9);
    const FL = ['#d9483b', '#f0b429', '#e86aa6', '#f4f1e6', '#8a5bd0'].map(lin);
    // beds: a clipped green edge, mounded, with the flowers planted over it
    { const fb = new Builder(), jr = rng(77), heads = lean ? 9 : 22; const petal = new THREE.IcosahedronGeometry(1, 0), mound = new THREE.IcosahedronGeometry(1, 1); const LEAF = lin('#2f6a2c'), LEAF2 = lin('#3f8436');
      /* mounds set closer than they are long, so a run of them reads as one curved bed; a gap every ninth is the path through */
      for (let ring = 0; ring < 4; ring++) { const r = 8 + ring * 4.4, n = Math.floor(r * 3.5); for (let k = 0; k < n; k++) { if (k % 9 === 0) continue; const a = k / n * 6.283; const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y0 = hAt(x, z);
          const fc = FL[(ring * 2 + Math.floor(k / 9)) % FL.length]; fb.add(mound, mat4(x, y0 + .04, z, 0, -a, 0, .95, .3, 1.3), v => v.y > .2 ? LEAF2 : LEAF, 0, .06);
          for (let i = 0; i < heads; i++) { const u = jr() * 2 - 1, w = jr() * 2 - 1; if (u * u + w * w > 1) { i--; continue; } const top = .3 * Math.sqrt(Math.max(0, 1 - u * u * .8 - w * w * .8));
            const [px, pz] = land(x, z, -a, u * .8, w * 1.12); const s = .2 + jr() * .12, e = .78 + jr() * .5; const c = jr() < .12 ? [fc[0] * .5 + .5, fc[1] * .5 + .5, fc[2] * .5 + .45] : [fc[0] * e, fc[1] * e, fc[2] * e];
            fb.add(petal, mat4(px, y0 + .08 + top, pz, jr() * 3, jr() * 3, 0, s, s * .7, s), c, 0, .06); } } }
      const m = new THREE.Mesh(fb.build(), prop); m.frustumCulled = false; root.add(m); }
    // the soldier who stands beside the pillar, in bronze on a plinth
    box(cx + 3.4, y + .8, cz + 1.4, .4, 1.3, .6, 1.3, lin('#8d8778'), 9); sc.put('pp0', kit.people[0], prop, cx + 3.4, y + 1.1, cz + 1.4, 2.2, 1.5, [.4, .29, .15]);
    world.garden = { x: cx, z: cz, y }; }


  // ---------- pickers in the tea, a few to a garden
  for (const t of R.track) for (let i = 10; i < t.pts.length; i += 14) { const p = t.pts[i]; if (p.bm.tea < .45 || p.street || p.station !== undefined || p.stub) continue; if (rnd() < .4) continue; const f = frame(p); const side = rnd() < .5 ? -1 : 1; const k0 = 1 + Math.floor(rnd() * 8);
    const n = 2 + Math.floor(rnd() * 3); for (let j = 0; j < n; j++) { const d = 5.0 + (k0 + (j % 2) + .5) * 1.42, u = (j - n / 2) * 1.6 + rnd(); const x = p.x + f.rx * side * d + f.fx * u, z = p.z + f.rz * side * d + f.fz * u; if (G.Dm[G.cellAt(x, z)] < d - 1.5) continue; person(x, hAt(x, z) - .12, z, rnd() * 6.28, true); } }

  // ---------- the telegraph: a pole every forty metres or so, two wires from each to the next
  for (const t of R.track) { let prev = null, run = 0, last = null;
    for (let i = 0; i < t.pts.length; i++) { const p = t.pts[i]; if (last) run += Math.hypot(p.x - last.x, p.z - last.z); last = p; if (p.stub) { prev = null; continue; } if (run < 40) continue; run = 0;
      if (p.street || p.station !== undefined || (p.bridge || 0) > .5) { prev = null; continue; }
      const f = frame(p); const side = -1;
      const x = p.x + f.rx * side * 3.7, z = p.z + f.rz * side * 3.7; if (G.Dm[G.cellAt(x, z)] < 3.0) { prev = null; continue; }
      const y = hAt(x, z) - .2; sc.put('pole', kit.pole, prop, x, y, z, -f.b, 1, null, false);
      const ends = [-.68, .68].map(o => [x + f.rx * o, y + 6.06, z + f.rz * o]);
      if (prev && prev.side === side && Math.hypot(prev.x - x, prev.z - z) < 70) { wire(prev.ends[0], ends[0], .7); wire(prev.ends[1], ends[1], .7); }
      prev = { x, z, ends, side }; } }

  // ---------- what grows beside the rails: grass, fern, rock and flower, bamboo low down, rhododendron high up
  { const V = kit.veg; const tries = lean ? 1 : 2;
    for (const t of R.track) for (let i = 0; i < t.pts.length; i++) { const p = t.pts[i]; if (p.stub || (p.bridge || 0) > .5) continue; const f = frame(p), bm = p.bm;
      for (const side of [-1, 1]) for (let k = 0; k < tries; k++) { if (rnd() > .62) continue; const d = 2.5 + rnd() * rnd() * 13; if (p.street && d < 9) continue; if (p.station !== undefined && d < 9) continue;
        const x = p.x + f.rx * side * d + (rnd() - .5) * 2, z = p.z + f.rz * side * d + (rnd() - .5) * 2; if (G.Dm[G.cellAt(x, z)] < 2.4) continue; if (taken.has(cellKey(x, z))) continue;
        /* the rim of a bridge's cutting is too steep to seat a plant on */
        if (R.crossings.some(c => Math.hypot(x - c.x, z - c.z) < 17)) continue;
        const y = hAt(x, z) - .04; const q = rnd(), s = .8 + rnd() * .6, yawV = rnd() * 6.28; const tint = [.85 + rnd() * .3, .9 + rnd() * .2, .85 + rnd() * .3];
        /* nothing tall stands in a photograph's view */
        const put = (name, geo, sh = false, ss = s) => { if (sh && inLookView(x, z)) return; sc.put(name, geo, vegMat, x, y, z, yawV, ss, tint, sh); }; const fl = i % 4;
        if (bm.field > .5) { if (q < .5) put('dry', V.dry); else if (q < .66) put('reed', V.reed); else if (q < .78) put('fern', V.fern); else if (q < .88) put('fl' + fl, V.flower[fl]); else if (q < .93 && d > 7) put('banana', V.banana, true, s * 1.2); else if (q < .97 && d > 8) put('bamboo', V.bamboo, true); else put('rock', V.rock); }
        else if (bm.tea > .4) { if (d < 4.7) { if (q < .6) put('tuft', V.tuft); else if (q < .75) put('fl' + fl, V.flower[fl]); else if (q < .85) put('rock', V.rock); } }
        else if (bm.cedar > .4) { if (q < .42) put('fern', V.fern); else if (q < .62) put('tuft', V.tuft); else if (q < .8) put('rock', V.rock); else if (q < .93 && d > 4.5) put('rhodo', V.rhodo, true, s * .8); else put('fl1', V.flower[1]); }
        else if (bm.sal > .3) { if (q < .4) put('fern', V.fern); else if (q < .7) put('tuft', V.tuft); else if (q < .82) put('rock', V.rock); else if (q < .9 && d > 7) put('bamboo', V.bamboo, true); else put('fl' + fl, V.flower[fl]); }
        else { if (q < .5) put('tuft', V.tuft); else if (q < .7) put('fern', V.fern); else if (q < .85) put('fl' + fl, V.flower[fl]); else put('rock', V.rock); } } } }

  // ---------- flush: the plain boxes by finish, everything set out from the kit, the wires, the lamps' glow
  const M = new THREE.Matrix4(), col = new THREE.Color();
  const inst = (geo, items, mat, shadow = true) => { if (!items.length) return null; const m = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach(([x, y, z, ry, sx, sy, sz, c], i) => { M.copy(mat4(x, y, z, 0, ry, 0, sx, sy, sz)); m.setMatrixAt(i, M); col.setRGB(c[0], c[1], c[2]); m.setColorAt(i, col); });
    m.frustumCulled = false; if (shadow) m.layers.enable(1); root.add(m); return m; };
  for (const fk of Object.keys(BX)) inst(new Builder().add(new THREE.BoxGeometry(1, 1, 1), null, [1, 1, 1], +fk).build(), BX[fk], prop);
  const setOut = sc.flush();
  { const m = new THREE.Mesh(wb.build(), prop); m.frustumCulled = false; root.add(m); }
  const glowMesh = buildGlow(engine, glow); engine.scene.add(glowMesh);

  // ---------- the name boards: yellow, black letters, drawn into one picture
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const cx2 = cv.getContext('2d');
  function drawBoards() { cx2.fillStyle = '#f0c419'; cx2.fillRect(0, 0, 1024, 1024);
    stations.forEach((s, i) => { const y = i * 170; cx2.fillStyle = '#f0c419'; cx2.fillRect(0, y, 1024, 170); cx2.strokeStyle = '#16150f'; cx2.lineWidth = 8; cx2.strokeRect(10, y + 8, 1004, 154);
      cx2.fillStyle = '#16150f'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle'; let size = 92; cx2.font = '800 ' + size + 'px ' + FACE;
      const name = s.name.toUpperCase(); while (cx2.measureText(name).width > 930 && size > 40) { size -= 4; cx2.font = '800 ' + size + 'px ' + FACE; }
      cx2.fillText(name, 512, y + (s.board ? 68 : 86)); if (s.board) { cx2.fillStyle = '#b3261e'; cx2.font = '700 34px Figtree, sans-serif'; cx2.fillText(s.board, 512, y + 130); } });
    tex.needsUpdate = true; }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mkSign = tx => engine.material({ uniforms: { tMap: { value: tx } }, side: THREE.DoubleSide,
    vertex: `varying vec2 vUv; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragment: `uniform sampler2D tMap; varying vec2 vUv; void main(){ vec3 N = normalize(vN); vec2 uv = vUv; if (!gl_FrontFacing) { N = -N; uv.x = 1. - uv.x; } vec3 a = texture2D(tMap, uv).rgb; float sh = sunShadow(vW, N); gl_FragColor = vec4(finish(sunAmb(a * .9, N, 1., sh) * (1. - .25 * uWet) + a * uLamp * .5, vW), 1.); }` });
  const signMat = mkSign(tex);
  for (const s of signs) { const g = new THREE.PlaneGeometry(3.3, .55 * 3.3 * 170 / 170 * .3 * 3.3 / 3.3 + .55); const uv = g.attributes.uv; const v0 = 1 - (s.id + 1) * 170 / 1024, v1 = 1 - s.id * 170 / 1024; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) > .5 ? v1 : v0);
    const m = new THREE.Mesh(g, signMat); m.position.set(...s.pos); m.rotation.y = s.yaw; m.layers.enable(1); root.add(m); }
  // the boards over the shops: plain words, painted
  const FACE = 'Figtree, "Helvetica Neue", Arial, sans-serif';
  const WORDS = ['TEA STALL', 'MOMO', 'GENERAL STORES', 'CHAI', 'TAILOR', 'BOOKS', 'MEDICAL', 'SWEETS', 'HOTEL', 'CYCLE REPAIR', 'DARJEELING TEA', 'WOOLLENS', 'BAKERY', 'PHOTO STUDIO', 'HARDWARE', 'FRUIT AND VEG'];
  const PAL = [['#1f3f7a', '#f4f1e6'], ['#7a1f1f', '#f6d24a'], ['#1f5a3a', '#f4f1e6'], ['#f0c419', '#16150f'], ['#f4f1e6', '#b3261e'], ['#2a2a2a', '#f6d24a'], ['#c8372d', '#f4f1e6'], ['#234a52', '#f4f1e6']];
  const sv = document.createElement('canvas'); sv.width = 1024; sv.height = 1024; const g2 = sv.getContext('2d'); const stex = new THREE.CanvasTexture(sv); stex.colorSpace = THREE.SRGBColorSpace; stex.anisotropy = 4;
  function drawShops() { WORDS.forEach((wd, i) => { const x0 = (i % 2) * 512, y0 = Math.floor(i / 2) * 128; const [bg, fg] = PAL[i % PAL.length]; g2.fillStyle = bg; g2.fillRect(x0, y0, 512, 128); g2.strokeStyle = fg; g2.lineWidth = 5; g2.strokeRect(x0 + 9, y0 + 9, 494, 110); g2.fillStyle = fg; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      let size = 66; g2.font = '800 ' + size + 'px ' + FACE; while (g2.measureText(wd).width > 450 && size > 26) { size -= 3; g2.font = '800 ' + size + 'px ' + FACE; } g2.fillText(wd, x0 + 256, y0 + 68); }); stex.needsUpdate = true; }
  if (shopSigns.length) { const pos = [], nor = [], uvs = [], v3 = new THREE.Vector3();
    shopSigns.forEach((s, k) => { const i = Math.floor(hsh(k * 7 + 3, k * 13 + 1) * WORDS.length) % WORDS.length; const u0 = (i % 2) * .5, v1 = 1 - Math.floor(i / 2) * .125, v0 = v1 - .125; const T = mat4(s.x, s.y, s.z, 0, s.yaw, 0); const nx = Math.sin(s.yaw), nz = Math.cos(s.yaw);
      for (const [cx, cy, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { v3.set(cx * s.w / 2, cy * s.h / 2, 0).applyMatrix4(T); pos.push(v3.x, v3.y, v3.z); nor.push(nx, 0, nz); uvs.push(u0 + uu * .5, v0 + vv * .125); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const m = new THREE.Mesh(g, mkSign(stex)); m.frustumCulled = false; root.add(m); }
  drawBoards(); drawShops(); if (document.fonts?.load) Promise.all([document.fonts.load('800 60px Figtree'), document.fonts.ready]).then(() => { drawBoards(); drawShops(); }).catch(() => {});

  // ---------- prayer flags: five colours in order on a sagging line, strung across near the top of the climb
  { const FC = ['#2f62b5', '#f2f0e6', '#c8372d', '#3f8f4f', '#e9b824'].map(lin); const b = new Builder(); const lines = [];
    const string = (x0, y0, z0, x1, y1, z1) => { const n = Math.max(8, Math.floor(Math.hypot(x1 - x0, z1 - z0) / .62)); for (let i = 1; i < n; i++) { const k = i / n, sag = Math.sin(k * Math.PI) * 1.3; const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - sag, z = z0 + (z1 - z0) * k; const yaw = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;
        b.add(new THREE.PlaneGeometry(.46, .56, 1, 2), mat4(x, y - .3, z, 0, yaw, 0), FC[i % 5], 0, v => (.28 - v.y) * 2.2); }
      b.add(new THREE.CylinderGeometry(.05, .07, 6.2, 5), mat4(x0, y0 - 3, z0), lin('#6b5a48'), 0); b.add(new THREE.CylinderGeometry(.05, .07, 6.2, 5), mat4(x1, y1 - 3, z1), lin('#6b5a48'), 0); };
    for (const [name, offs] of [['ghum', [-62, -44, 46, 60]], ['batasia', [-40, -24, 112]], ['kurseong', [-52]]]) for (const o of offs) { const m = R.marks[name], leg = R.legs[m.leg]; const c = at(leg, m.s + o), f = frame(c);
      const a = [c.x + f.rx * 6.5, 0, c.z + f.rz * 6.5], e = [c.x - f.rx * 6.5 + f.fx * 3, 0, c.z - f.rz * 6.5 + f.fz * 3]; a[1] = Math.max(hAt(a[0], a[2]), c.y) + 6.2; e[1] = Math.max(hAt(e[0], e[2]), c.y) + 6.2; string(a[0], a[1], a[2], e[0], e[1], e[2]); }
    const m = new THREE.Mesh(b.build(), propMaterial(engine, { side: THREE.DoubleSide })); m.frustumCulled = false; root.add(m); }

  // ---------- far off: the sky, ridges across the valley, and the snow range
  const far = new THREE.Group(); engine.scene.add(far);
  const skyMat = engine.material({ side: THREE.BackSide, depthWrite: false, uniforms: {},
    vertex: `void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * wp; gl_Position.z = gl_Position.w * .9999; }`,
    fragment: `uniform float uClear; void main(){ vec3 d = normalize(vW - cameraPosition); vec3 blue = mix(vec3(.7, 1.25, 2.3), vec3(.3, .7, 1.8), smoothstep(.02, .42, d.y));
      vec3 c = mix(uFogCol, blue, smoothstep(.0, .11, d.y) * uClear);
      vec2 cp = d.xz / max(d.y + .14, .06) * 1.15 + uTime * vec2(.009, .003); float cl = fbm(cp), cl2 = fbm(cp * 2.3 + 7.);
      c = mix(c, uFogSun * 1.02, smoothstep(.62, .86, cl * .75 + cl2 * .25) * uClear * smoothstep(.03, .22, d.y) * .7);
      vec3 lid = uFogCol * mix(.42, 1.1, smoothstep(.25, .78, cl * .65 + cl2 * .35)) + uFlash * vec3(5., 5.5, 7.) * cl; c = mix(c, lid, uRain * smoothstep(-.02, .1, d.y));
      gl_FragColor = vec4(c, 1.); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4800, 24, 12), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; far.add(sky);
  const farMat = engine.material({ uniforms: {},
    vertex: `attribute vec3 aCol; varying vec3 vCol; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normal; vCol = aCol; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragment: `uniform float uClear; varying vec3 vCol; void main(){ vec3 N = normalize(vN); vec3 c = sunAmb(vCol, N, 1., 1.);
      float d = length(vW - cameraPosition); float haze = 1. - exp(-max(d - uFogD0, 0.) * mix(uFog.x, .00007, uClear));
      float low = 1. - smoothstep(-40., 150., vW.y - uFog.z) * (.25 + .75 * uClear);
      gl_FragColor = vec4(mix(c, fogCol(vW), clamp(max(haze, low), 0., 1.)), 1.); }` });
  /* the snow range keeps its own air: thinner and bluer than the valley's, so the snow stays white against the sky */
  const rangeMat = engine.material({ uniforms: {},
    vertex: `attribute vec3 aCol; varying vec3 vCol; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normal; vCol = aCol; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragment: `uniform float uClear; varying vec3 vCol; void main(){ vec3 N = normalize(vN);
      /* rock shows through the snow where the face is steep */
      float steep = smoothstep(.4, .16, N.y + (fbm(vW.xz * .011) - .5) * .3); vec3 alb = mix(vCol, vec3(.12, .16, .26), steep * smoothstep(1.2, 2.2, vCol.r) * .78);
      vec3 c = sunAmb(alb, N, 1., 1.); float d = length(vW - cameraPosition); c = max(c, alb * vec3(.3, .37, .5));
      float haze = 1. - exp(-max(d - uFogD0, 0.) * mix(uFog.x, .00011, smoothstep(.25, .8, uClear)));
      float low = 1. - smoothstep(-60., 50., vW.y - uFog.z) * (.25 + .75 * uClear);
      vec3 air = mix(fogCol(vW), vec3(.9, 1.35, 2.1), uClear * .8);
      c = mix(c, air, clamp(max(haze, low * .8), 0., 1.));
      /* the foot of the range goes into the same mist the sky has at the horizon, so it rises out of it with no edge */
      vec3 dd = normalize(vW - cameraPosition); vec3 behind = mix(uFogCol, vec3(.7, 1.25, 2.3), smoothstep(.0, .11, dd.y) * uClear);
      gl_FragColor = vec4(mix(behind, c, smoothstep(.012, .085, dd.y)), 1.); }` });
  const ridge = (x, zA, zB, base, amp, freq, seed, tone, mat = farMat) => { const pos = [], nor = [], colr = []; const N = 70, W = 5; const hgt = (u, w) => (base + amp * (fbm(u * freq + seed, seed * .7, 4) - .35) * 1.8) * (1 - w * w * .9);
    for (let j = 0; j <= W; j++) for (let i = 0; i <= N; i++) { const u = i / N, w = j / W - .5; const z = zA + (zB - zA) * u, xx = x + w * 2 * 260 + (fbm(u * 3 + seed, 1) - .5) * 240; /* a ridge has no end to see: both ends sink away below the mist */ const en = Math.min(1, u / .16, (1 - u) / .16), e2 = en * en * (3 - 2 * en); pos.push(xx, hgt(z, w * 2) * e2 - (1 - e2) * 60, z); colr.push(tone[0], tone[1], tone[2]); nor.push(0, 1, 0); }
    const idx = []; for (let j = 0; j < W; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; far.add(m); };
  const zN = Math.min(...R.all.map(p => p.z)) - 900, zS = 900;
  ridge(-720, zS, zN, 30, 120, .0016, 3, [.05, .11, .08]); ridge(-1250, zS, zN, 70, 190, .0012, 9, [.045, .10, .09]); ridge(-1900, zS, zN - 400, 130, 260, .0009, 17, [.04, .09, .10]);
  // the snow range: a small height field far to the north-west, lit by the same sun
  { const NX = 250, NZ = 48, Wd = 4600, Dp = 900, pos = [], colr = [], idx = []; const PK = [[.09, .42, .06], [.22, .5, .06], [.34, .62, .07], [.455, .84, .06], [.53, 1, .048], [.605, .74, .058], [.715, .58, .07], [.83, .48, .06], [.93, .4, .06]];
    const hF = (u, w) => { let env = .25; for (const [c, a, s] of PK) env += a * Math.exp(-Math.pow((u - c) / s, 2));
      const rid = 1 - Math.abs(fbm(u * 9 + 3, w * 3 + 1, 4) - .5) * 2; const jag = 1 - Math.abs(fbm(u * 26, w * 7 + 5, 3) - .5) * 2; const prof = Math.sin(Math.min(1, Math.max(0, w)) * Math.PI) ;
      return 610 * env * (.5 + .5 * rid * rid) * (.7 + .3 * jag) * Math.pow(prof, .8); };
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, w = j / NZ; const h = hF(u, w); pos.push((u - .5) * Wd, h, (w - .5) * Dp); const snow = sm(150, 290, h + (fbm(u * 30, w * 12) - .5) * 130); const rock = [.13, .17, .27]; colr.push(rock[0] + (2.5 - rock[0]) * snow, rock[1] + (2.5 - rock[1]) * snow, rock[2] + (2.6 - rock[2]) * snow); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, rangeMat); m.position.set(-2300, 60, world.garden.z - 2700); /* broadside to the garden, so the whole range stands along the horizon */ m.rotation.y = Math.atan2(m.position.x - world.garden.x, m.position.z - world.garden.z); m.frustumCulled = false; far.add(m); world.range = m; }
  return { far, sky, signs, drawBoards, sides: STATION_SIDE, setOut, lamps: glow.length / 7, update(camera) { sky.position.copy(camera.position); } };
}
