// route.js: the line, laid like toy track. Straights, curves, one loop that crosses over itself, one reverse, a second loop
// coming down. Plain numbers, no drawing: the terrain, the rails, the train and the page all read this.
// Plan axes: x east, z south, y up. A bearing is a compass bearing in degrees, 0 north, 90 east.

export const DS = 2;                        // metres between samples
export const TRAIN_LEN = 27;                // engine and two coaches, buffer to buffer
export const STUB = 40;
export const WHEEL_R = .36;                 // the engine's driving wheels                     // the dead end beyond each switch of the reverse

// what the ground and the air are like in each section; values are eased from the middle of one section to the next
// tilt: how steeply the hillside rises to the east. rough: height of bumps. sal, cedar, tea, town, field: 0..1 cover. mist: 0..1.
export const SECTIONS = {
  plains:     { tilt: 0,   rough: .5, sal: .08, cedar: 0,   tea: 0,   town: .5,  field: 1,   mist: 0.08 },
  forest:     { tilt: .07, rough: 2,  sal: 1,   cedar: 0,   tea: 0,   town: 0,   field: .05, mist: 0.10 },
  loop:       { tilt: .30, rough: 5,  sal: .55, cedar: 0,   tea: .30, town: 0,   field: 0,   mist: 0.12 },
  tindharia:  { tilt: .32, rough: 4,  sal: .30, cedar: 0,   tea: .40, town: .6,  field: 0,   mist: 0.13 },
  reverse:    { tilt: .40, rough: 6,  sal: .15, cedar: .05, tea: .80, town: 0,   field: 0,   mist: 0.13 },
  tea:        { tilt: .36, rough: 7,  sal: .04, cedar: .10, tea: 1,   town: 0,   field: 0,   mist: 0.15 },
  kurseong:   { tilt: .28, rough: 4,  sal: 0,   cedar: .15, tea: .40, town: 1,   field: 0,   mist: 0.2 },
  cedar:      { tilt: .34, rough: 6,  sal: 0,   cedar: 1,   tea: .15, town: .05, field: 0,   mist: 0.55 },
  ghum:       { tilt: .26, rough: 5,  sal: 0,   cedar: .80, tea: 0,   town: .6,  field: 0,   mist: .48 },
  batasia:    { tilt: .30, rough: 4,  sal: 0,   cedar: .35, tea: .10, town: .15, field: 0,   mist: .02 },
  darjeeling: { tilt: .34, rough: 4,  sal: 0,   cedar: .30, tea: 0,   town: 1,   field: 0,   mist: 0.02 },
};
let KEYS = null;       // [[g, props], ...], set once the route is laid
export function biomeAt(g) {
  const K = KEYS; if (g <= K[0][0]) return K[0][1]; if (g >= K[K.length - 1][0]) return K[K.length - 1][1];
  let i = 0; while (i < K.length - 2 && K[i + 1][0] <= g) i++;
  const [g0, a] = K[i], [g1, b] = K[i + 1]; let k = Math.min(1, Math.max(0, (g - g0) / (g1 - g0))); k = k * k * (3 - 2 * k);
  const o = {}; for (const key in a) o[key] = a[key] + (b[key] - a[key]) * k; return o;
}

const RAD = Math.PI / 180;
function turtle(x, z, y, b) {
  const pts = []; const marks = {};
  const put = (flags) => pts.push({ x, z, y, b, ...flags });
  let flags = {};
  const api = {
    pts, marks,
    set(f) { flags = { ...flags, ...f }; return api; },
    clear(...keys) { for (const k of keys) delete flags[k]; return api; },
    mark(name) { marks[name] = pts.length; return api; },
    S(len, grade = 0) { const n = Math.max(1, Math.round(len / DS)); const d = len / n;
      for (let i = 0; i < n; i++) { put(flags); x += Math.sin(b * RAD) * d; z -= Math.cos(b * RAD) * d; y += d * grade; } return api; },
    // deg > 0 turns right
    C(deg, radius, grade = 0) { const len = Math.abs(deg) * RAD * radius; const n = Math.max(2, Math.round(len / DS)); const d = len / n, db = deg / n;
      for (let i = 0; i < n; i++) { put(flags); b += db / 2; x += Math.sin(b * RAD) * d; z -= Math.cos(b * RAD) * d; y += d * grade; b += db / 2; } return api; },
    end() { put(flags); return api; },
    get state() { return { x, z, y, b }; },
  };
  return api;
}

export function buildRoute() {
  // ---- leg 0: the plains, the forest, the loop, Tindharia, into the reverse
  const A = turtle(0, 0, 0, 0);
  A.set({ sec: 'plains' }).mark('njp').set({ station: 0 }).S(90, 0).clear('station')
    .S(40, .002).C(18, 150, .003).C(-18, 150, .004).S(30, .005)
    .set({ sec: 'forest' }).mark('sukna').set({ station: 1 }).S(64, .004).clear('station')
    .C(-24, 120, .016).S(36, .02).C(40, 100, .022).S(30, .024).C(-16, 140, .026)
    .set({ sec: 'loop' }).S(64, .032).mark('loop').C(-270, 27, .034).S(58, .034).C(-90, 46, .034)
    .set({ sec: 'tindharia' }).S(16, .02).mark('tindharia').set({ station: 2 }).S(64, .004).clear('station')
    .set({ sec: 'reverse' }).C(10, 160, .03).S(96, .034).mark('sw1').set({ stub: 1 }).S(STUB, 0).clear('stub').end();
  const iS1 = A.marks.sw1, pS1 = A.pts[iS1];
  // ---- leg 1: backed up the hill. It starts on the stub, turned round.
  const B = turtle(pS1.x, pS1.z, pS1.y, pS1.b + 180 - 20);
  B.set({ sec: 'reverse' }).S(44, .046).C(20, 110, .048).S(66, .048).mark('sw2').set({ stub: 2 }).S(STUB, 0).clear('stub').end();
  const iS2 = B.marks.sw2, pS2 = B.pts[iS2];
  // ---- leg 2: forward again, through tea to Kurseong, the cedars, Ghum, Batasia, Darjeeling
  const C = turtle(pS2.x, pS2.z, pS2.y, pS2.b + 180 + 20);
  C.set({ sec: 'reverse' }).S(44, .046).C(-20, 110, .046)
    .set({ sec: 'tea' }).S(30, .04).C(-38, 110, .04).S(50, .04).C(72, 92, .04).S(44, .04).C(-52, 100, .04).S(34, .04).C(18, 130, .036)
    .set({ sec: 'kurseong' }).S(20, .02).set({ street: 1 }).S(46, .012).mark('kurseong').set({ station: 3 }).S(64, .006).clear('station').S(40, .012).clear('street')
    .set({ sec: 'cedar' }).C(-58, 96, .034).S(36, .036).C(82, 84, .036).S(50, .036).C(-30, 120, .034).S(20, .02)
    .set({ sec: 'ghum' }).mark('ghum').set({ station: 4 }).S(70, .003).clear('station').S(20, -.004)
    .set({ sec: 'batasia' }).C(-62, 100, -.022).S(56, -.026).mark('batasia').C(-270, 30, -.028).S(66, -.028).C(-28, 110, -.026)
    .set({ sec: 'darjeeling' }).S(40, -.022).C(-24, 120, -.018).C(24, 120, -.014).S(20, -.008).mark('darjeeling').set({ station: 5 }).S(70, -.002).clear('station').S(8, 0).end();

  // a leg is one piece of track the train runs along in one direction. sign +1: the engine leads.
  const rev = pts => pts.slice().reverse().map(p => ({ ...p, b: p.b + 180 }));
  const legPts = [
    A.pts,
    rev(A.pts.slice(iS1)).concat(B.pts.slice(1)),
    rev(B.pts.slice(iS2)).concat(C.pts.slice(1)),
  ];
  const legs = legPts.map((pts, li) => {
    let s = 0; const out = pts.map((p, i) => { if (i) { const q = pts[i - 1]; s += Math.hypot(p.x - q.x, p.z - q.z); } return { ...p, s, leg: li }; });
    return { pts: out, len: s, sign: li === 1 ? -1 : 1 };
  });
  // distance travelled, for the page: leg 0 as laid; the reverse adds its own climb; stubs are counted once each way
  const base = [0, legs[0].len, legs[0].len + legs[1].len];
  for (let li = 0; li < 3; li++) for (const p of legs[li].pts) p.g = base[li] + p.s;
  const total = base[2] + legs[2].len;

  // every stretch of rail once, for drawing and for shaping the ground
  const track = [
    { pts: legs[0].pts, from: 0 },
    { pts: legs[1].pts.slice(legs[1].pts.findIndex(p => p.s >= STUB - .01)), from: 1 },
    { pts: legs[2].pts.slice(legs[2].pts.findIndex(p => p.s >= STUB - .01)), from: 2 },
  ];
  const all = track.flatMap(t => t.pts);
  // where one stretch passes over another, the upper one is on a bridge
  const cell = 6, grid = new Map(); const key = (x, z) => Math.floor(x / cell) + ':' + Math.floor(z / cell);
  all.forEach((p, i) => { const k = key(p.x, p.z); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const crossings = [];
  all.forEach((p, i) => { for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const arr = grid.get((Math.floor(p.x / cell) + dx) + ':' + (Math.floor(p.z / cell) + dz)); if (!arr) continue;
    for (const j of arr) { const q = all[j]; if (p.y - q.y > 2.5 && Math.hypot(p.x - q.x, p.z - q.z) < 2.2) { p.over = 1; crossings.push({ x: p.x, z: p.z, y: p.y, low: q.y, b: p.b }); } } } });
  // widen each bridge along its own stretch
  for (const t of track) { const P = t.pts; const hit = P.map((p, i) => p.over ? i : -1).filter(i => i >= 0);
    for (const i of hit) for (let k = -7; k <= 7; k++) { const q = P[i + k]; if (q) q.bridge = Math.max(q.bridge || 0, 1 - Math.abs(k) / 8); } }
  // sections in travel order, and the keys the biome is eased between
  const order = legs.flatMap(l => l.pts).slice().sort((a, b) => a.g - b.g); const secs = [];
  for (const p of order) { const last = secs[secs.length - 1]; if (!last || last.name !== p.sec) { if (last && secs.some(s => s.name === p.sec)) { last.g1 = p.g; continue; } secs.push({ name: p.sec, g0: p.g, g1: p.g }); } else last.g1 = p.g; }
  KEYS = secs.map(s => [(s.g0 + s.g1) / 2, SECTIONS[s.name]]);
  for (const p of legs.flatMap(l => l.pts)) { const bm = biomeAt(p.g); p.bm = bm; p.tilt = bm.tilt; p.rough = bm.rough; }

  const marks = {
    njp: { leg: 0, s: 45 }, sukna: { leg: 0, s: A.pts[A.marks.sukna] ? legs[0].pts[A.marks.sukna].s + 32 : 0 },
    loop: { leg: 0, s: legs[0].pts[A.marks.loop].s }, tindharia: { leg: 0, s: legs[0].pts[A.marks.tindharia].s + 32 },
    sw1: { leg: 0, s: legs[0].pts[iS1].s }, sw2: { leg: 1, s: STUB + (B.pts.length ? legs[1].pts[(A.pts.length - iS1) + iS2 - 1].s - STUB : 0) },
  };
  const off2 = (B.pts.length - iS2) - 1;   // leg 2 index of C.pts[k] is off2 + k
  for (const name of ['kurseong', 'ghum', 'batasia', 'darjeeling']) marks[name] = { leg: 2, s: legs[2].pts[off2 + C.marks[name]].s + (name === 'batasia' ? 0 : 32) };
  for (const k in marks) marks[k].g = base[marks[k].leg] + marks[k].s;
  // the centre of each loop: the circle through three points of its curve
  const fit = (m, r) => { const leg = legs[m.leg], arc = 1.5 * Math.PI * r; const a = at(leg, m.s + 2), b = at(leg, m.s + arc / 3), c = at(leg, m.s + arc * 2 / 3);
    const d = 2 * (a.x * (b.z - c.z) + b.x * (c.z - a.z) + c.x * (a.z - b.z)); const A2 = a.x * a.x + a.z * a.z, B2 = b.x * b.x + b.z * b.z, C2 = c.x * c.x + c.z * c.z;
    const x = (A2 * (b.z - c.z) + B2 * (c.z - a.z) + C2 * (a.z - b.z)) / d, z = (A2 * (c.x - b.x) + B2 * (a.x - c.x) + C2 * (b.x - a.x)) / d; return { x, z, y: (a.y + c.y) / 2, r: Math.hypot(a.x - x, a.z - z), g0: m.g, g1: m.g + arc }; };
  const loops = { loop: fit(marks.loop, 27), batasia: fit(marks.batasia, 30) };
  return { loops, legs, track, all, total, base, marks, crossings, secs };
}

// a point on a leg at distance s along it: position, bearing, grade, and the sample it sits in
export function at(leg, s) {
  const P = leg.pts; const u = Math.min(Math.max(s, 0), leg.len - 1e-4) / DS; let i = Math.min(P.length - 2, Math.floor(u));
  // samples are near DS apart but not exactly: step to the right one
  while (i < P.length - 2 && P[i + 1].s <= s) i++; while (i > 0 && P[i].s > s) i--;
  const a = P[i], b = P[i + 1]; const k = Math.min(1, Math.max(0, (s - a.s) / Math.max(b.s - a.s, 1e-6)));
  let db = b.b - a.b; db = ((db + 540) % 360) - 180;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, b: a.b + db * k, grade: (b.y - a.y) / Math.max(b.s - a.s, 1e-6), g: a.g + (b.g - a.g) * k, i, p: a };
}

// distance travelled -> which leg and how far along it
export function locate(R, g) { g = Math.min(Math.max(g, 0), R.total - .01); const li = g >= R.base[2] ? 2 : g >= R.base[1] ? 1 : 0; return { leg: li, s: g - R.base[li] }; }
