// detail.js: the small things that make a model read as a place. Houses with real windows, doors, balconies and tin roofs;
// shop fronts with their boards and awnings; the station and its canopy; people, jeeps, lamps, poles and what grows by the rails.
// Every piece is built once at its true size and then set out many times.
import * as THREE from 'three';
import { Builder, mat4, lin } from './engine.js';

const HP = Math.PI / 2;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const pick = (r, a) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

const WALLS = ['#e8dcc0', '#e3b5a4', '#b9d3df', '#bfe0c8', '#ecd27a', '#efefe6', '#cdbfe0', '#e7c9a0', '#9fc3c9', '#dd9a78', '#f2e6c9'].map(lin);
const ROOFS = ['#8f3b2e', '#3f7a5a', '#4a78a8', '#9a5a3a', '#8d8f92', '#2f7f86', '#a33a34', '#5a6a7a'].map(lin);
const TRIMS = ['#f4f1e6', '#f4f1e6', '#f4f1e6', '#2f5d4a', '#7a2f25', '#23395b', '#e9dfc0'].map(lin);
const ACCENTS = ['#2f6b4f', '#2f5f9a', '#8f3b2e', '#6b4a2f', '#d9a441', '#1f5fb4', '#2f7f86'].map(lin);
const CLOTH = ['#c8372d', '#e0a526', '#2f6fb3', '#2e8b57', '#d9682a', '#7a4fb0', '#f2f0e6', '#e86aa6', '#1f8a8a'].map(lin);
const TROUSERS = ['#2b3140', '#4a4038', '#5a6068', '#2f3a34', '#6b5a48'].map(lin);
const SKIN = ['#8d5a3b', '#a8704a', '#70452c', '#bd8a63'].map(lin);
const UMB = ['#16181c', '#16181c', '#c8372d', '#2f6fb3', '#e0a526', '#7a4fb0'].map(lin);
const SIGNC = ['#1f3f7a', '#7a1f1f', '#1f5a3a', '#2a2a2a', '#8a5a14', '#234a52'].map(lin);
const STONE = lin('#8d8679'), WOOD = lin('#6b4a32'), DARK = lin('#22262a'), CONC = lin('#b3ad9f'), TERRA = lin('#b5623a'), CREAM = lin('#f4f1e6'), BRASS = lin('#c9a13a'), GLASS = [.05, .07, .09], IRON = lin('#2f5d4a');

// a pen that draws into a builder, in the frame T
function pen(b, T = null) {
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const m = mat4(x, y, z, rx, ry, rz, sx, sy, sz); return T ? T.clone().multiply(m) : m; };
  return {
    box(w, h, d, x, y, z, col, fin = 0, sw = 0, rx = 0, ry = 0, rz = 0) { b.add(new THREE.BoxGeometry(w, h, d), at(x, y, z, rx, ry, rz), col, fin, sw); return this; },
    cyl(r1, r2, h, x, y, z, col, fin = 0, seg = 8, rx = 0, ry = 0, rz = 0, sw = 0) { b.add(new THREE.CylinderGeometry(r1, r2, h, seg), at(x, y, z, rx, ry, rz), col, fin, sw); return this; },
    ball(r, x, y, z, col, fin = 0, det = 1, sx = 1, sy = 1, sz = 1, sw = 0) { b.add(new THREE.IcosahedronGeometry(r, det), at(x, y, z, 0, 0, 0, sx, sy, sz), col, fin, sw); return this; },
    geo(g, x, y, z, col, fin = 0, sw = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { b.add(g, at(x, y, z, rx, ry, rz, sx, sy, sz), col, fin, sw); return this; },
    tri(pts, col, fin = 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); b.add(g, T, col, fin); return this; },
    sub(x, y, z, ry = 0) { return pen(b, at(x, y, z, 0, ry, 0)); },
  };
}
const done = (b, wide = 0) => { const g = b.build(); if (wide) { const n = g.attributes.position.count; g.setAttribute('aWide', new THREE.Float32BufferAttribute(new Float32Array(n).fill(wide), 1)); g.computeBoundingBox(); g.setAttribute('aTall', new THREE.Float32BufferAttribute(new Float32Array(n).fill(g.boundingBox.max.y), 1)); } return g; };

// ---- parts of a house. Each is drawn on a wall pen: x along the wall, y up, z out from it
function win(pp, x, y, ww, wh, trim, accent, r, o = {}) {
  pp.box(ww + .16, wh + .16, .07, x, y, .035, trim, 1);
  pp.box(ww, wh, .03, x, y, .075, GLASS, 6, r());                                             // the glass, with its own number for the lamp
  if (!o.lean) { pp.box(.05, wh, .035, x, y, .085, trim, 1); pp.box(ww, .05, .035, x, y + wh * .14, .085, trim, 1); }
  pp.box(ww + .3, .07, .2, x, y - wh / 2 - .1, .1, trim, 1);
  if (o.shut) for (const s of [-1, 1]) pp.box(ww * .5, wh + .1, .05, x + s * (ww * .75 + .1), y, .05, accent, 10);
  if (o.hood) pp.box(ww + .4, .05, .44, x, y + wh / 2 + .22, .2, accent, 7, 0, .35);
  if (o.pots && !o.lean) for (const s of [-.24, .24]) { pp.box(.17, .14, .14, x + s, y - wh / 2, .13, TERRA, 0); pp.ball(.13, x + s, y - wh / 2 + .17, .13, pick(r, [lin('#d9483b'), lin('#f0b429'), lin('#e86aa6'), lin('#3f8f4f')]), 0, 0); }
}
function door(pp, x, y, trim, col, r, glazed) {
  pp.box(1.12, 2.18, .08, x, y + 1.09, .04, trim, 1); pp.box(.94, 2.04, .05, x, y + 1.04, .075, col, 10);
  if (glazed) pp.box(.6, .8, .03, x, y + 1.5, .1, GLASS, 6, r()); else pp.box(.7, .06, .03, x, y + 1.2, .1, mul(col, .7), 10);
  pp.box(.05, .05, .05, x + .34, y + 1.02, .12, BRASS, 2);
  if (!glazed) { pp.box(1.5, .16, .36, x, y - .08, .2, mul(STONE, 1.1), 9); pp.box(1.7, .16, .7, x, y - .24, .36, STONE, 9); }
}
function rail(pp, bw, depth, y, col, lean) {
  pp.box(bw, .06, .06, 0, y + .95, depth - .03, col, 1); for (const sx of [-1, 1]) pp.box(.06, .06, depth, sx * (bw / 2 - .03), y + .95, depth / 2, col, 1);
  if (lean) { pp.box(bw, .8, .03, 0, y + .46, depth - .03, mul(col, .9), 1); return; }
  const n = Math.max(3, Math.round(bw / .26)); for (let i = 0; i <= n; i++) pp.box(.04, .92, .04, -bw / 2 + .03 + (bw - .06) * i / n, y + .47, depth - .03, col, 1);
  for (const sx of [-1, 1]) for (let i = 1; i < 4; i++) pp.box(.04, .92, .04, sx * (bw / 2 - .03), y + .47, depth * i / 4, col, 1);
  pp.box(bw, .05, .05, 0, y + .08, depth - .03, col, 1);
}
// ---- roofs
function gable(p, w, d, top, pitch, over, ox, roofC, wall, trim, wfin) {
  const run = d / 2 + over, rise = run * pitch, a = Math.atan(pitch), len = Math.hypot(run, rise) + .06, yR = top + (d / 2) * pitch;
  for (const s of [-1, 1]) p.box(w + 2 * ox, .09, len, 0, yR - rise / 2 + .05, s * run / 2, roofC, 7, 0, s * a);
  p.box(w + 2 * ox + .08, .1, .34, 0, yR + .1, 0, mul(roofC, .8), 7);
  for (const sx of [-1, 1]) { const x = sx * w / 2;
    p.tri(sx > 0 ? [[x, top, d / 2], [x, top, -d / 2], [x, yR, 0]] : [[x, top, -d / 2], [x, top, d / 2], [x, yR, 0]], mul(wall, .86), wfin);
    for (const s of [-1, 1]) p.box(.07, .2, len, sx * (w / 2 + ox), yR - rise / 2 - .03, s * run / 2, trim, 1, 0, s * a); }
  for (const s of [-1, 1]) p.box(w + 2 * ox, .16, .06, 0, yR - rise - .02, s * run, trim, 1);
  return yR;
}
function hip(p, w, d, top, pitch, over, roofC, trim) {
  const W = w / 2 + over, D = d / 2 + over, e = top - .04, t = top + D * pitch, rl = Math.max(0, W - D);
  const A = [-W, e, D], B = [W, e, D], C = [rl, t, 0], E = [-rl, t, 0], A2 = [W, e, -D], B2 = [-W, e, -D];
  p.tri([A, B, C, A, C, E, A2, B2, E, A2, E, C, B, A2, C, B2, A, E], roofC, 7);
  p.box(2 * W, .07, 2 * D, 0, e - .06, 0, mul(trim, .8), 1);
  p.box(2 * W + .04, .16, .05, 0, e - .04, D, trim, 1); p.box(2 * W + .04, .16, .05, 0, e - .04, -D, trim, 1); p.box(.05, .16, 2 * D, W, e - .04, 0, trim, 1); p.box(.05, .16, 2 * D, -W, e - .04, 0, trim, 1);
  if (rl > 0) p.box(2 * rl + .2, .1, .3, 0, t + .03, 0, mul(roofC, .8), 7);
  return t;
}
function flatRoof(p, w, d, top, wall, r, lean) {
  p.box(w + .4, .2, d + .4, 0, top + .1, 0, CONC, 11);
  for (const s of [-1, 1]) { p.box(w + .4, .62, .14, 0, top + .5, s * (d / 2 + .13), mul(wall, .92), 8); p.box(.14, .62, d + .4, s * (w / 2 + .13), top + .5, 0, mul(wall, .92), 8); }
  const tx = (r() - .5) * (w - 2.6), tz = -d / 2 + 1.15; p.box(1.5, .1, 1.5, tx, top + .75, tz, CONC, 11); for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(.12, .55, .12, tx + sx * .6, top + .47, tz + sz * .6, CONC, 11);
  p.cyl(.62, .62, 1.15, tx, top + 1.38, tz, lin('#15171a'), 1, 12); p.cyl(.3, .62, .16, tx, top + 2.03, tz, lin('#15171a'), 1, 12);
  if (lean) return;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.cyl(.025, .025, .9, sx * (w / 2 - .1), top + 1.2, sz * (d / 2 - .1), lin('#5a3a2a'), 0, 4);
  const z = d / 2 - .9; p.cyl(.03, .03, 1.7, -w / 2 + .8, top + 1.05, z, DARK, 0, 4); p.cyl(.03, .03, 1.7, w / 2 - .8, top + 1.05, z, DARK, 0, 4);
  const n = Math.floor((w - 2) / .6); for (let i = 0; i < n; i++) if (r() < .8) p.box(.44, .6 + r() * .25, .015, -w / 2 + 1.2 + i * .6, top + 1.5, z, pick(r, CLOTH), 0, v => (.3 - v.y) * 1.3);
}
function shopFront(pp, w, y0, o, r, lean, bulbs, depth) {
  const ow = w - .9;
  pp.box(ow + .24, 2.6, .1, 0, y0 + 1.3, .02, o.trim, 1);
  if (o.shut) pp.box(ow, 2.4, .06, 0, y0 + 1.22, .08, lin('#8d9196'), 7);
  else { pp.box(ow, 2.4, .05, 0, y0 + 1.22, .055, [.014, .013, .016], 0);
    pp.box(ow - .5, .9, .5, 0, y0 + .47, .34, mul(WOOD, 1.1), 10);
    const n = lean ? 3 : 7; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * ((ow - .9) / n); const c = pick(r, CLOTH); if (r() < .5) pp.box(.3, .22 + r() * .2, .3, x, y0 + 1.04, .36, c, 0); else for (let k = 0; k < 3; k++) pp.ball(.1, x + (k - 1) * .16, y0 + 1.0, .36 + (k % 2) * .1, mul(c, 1.1), 0, 0); }
    if (!lean) for (let i = 0; i < 6; i++) pp.box(.16, .34, .04, (i - 2.5) * (ow / 7), y0 + 2.05, .2, pick(r, CLOTH), 0, v => (.17 - v.y) * .6);
    pp.ball(.08, 0, y0 + 2.32, .3, [1., .8, .5], 12, 0); bulbs.push([0, y0 + 2.32, depth / 2 + .3]); }
  pp.box(w - .5, .72, .08, 0, y0 + 2.98, .1, o.signC, 1);
  if (o.awning) { const n = 7, aw = w - .5; for (let i = 0; i < n; i++) pp.box(aw / n, .035, 1.75, (i - (n - 1) / 2) * (aw / n), y0 + 2.36, .98, i % 2 ? o.awnC : mul(CREAM, .95), 0, v => (v.z + .875) * .22, .3);
    for (const sx of [-1, 1]) pp.cyl(.02, .02, 1.9, sx * (aw / 2 - .05), y0 + 2.3, .95, DARK, 1, 4, HP + .3); }
}

function buildHouse(r, o, lean) {
  const b = new Builder(), p = pen(b); const { w, d, floors } = o; const FH = 2.85, y0 = .3, lift = o.shop ? .45 : 0, h = floors * FH + lift, top = y0 + h;
  const { wall, trim, accent, roofC } = o; const wfin = o.clap ? 10 : 8; const signs = [], bulbs = [];
  p.box(w + .36, 4.8, d + .36, 0, y0 - 2.4, 0, v => mul(STONE, .7 + .3 * sm(-.5, 2.4, v.y)), 9);        // the plinth, deep enough for any slope
  p.box(w, h, d, 0, y0 + h / 2, 0, v => { const k = v.y + h / 2; return mul(wall, (.72 + .28 * sm(0, 1.2, k)) * (1 - .2 * sm(h - .8, h, k))); }, wfin);
  if (o.clap) for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(.16, h, .16, sx * w / 2, y0 + h / 2, sz * d / 2, trim, 1);
  for (let f = 1; f < floors; f++) p.box(w + .1, .1, d + .1, 0, y0 + f * FH + lift, 0, mul(trim, .92), 1);
  const faces = [[p.sub(0, 0, d / 2, 0), w, 'front'], [p.sub(0, 0, -d / 2, Math.PI), w, 'back'], [p.sub(w / 2, 0, 0, HP), d, 'side'], [p.sub(-w / 2, 0, 0, -HP), d, 'side']];
  for (const [pp, W, kind] of faces) { if (lean && kind === 'back') continue; if (o.shop && kind === 'side') continue;
    const n = Math.max(1, Math.floor((W - .7) / (kind === 'side' ? 2.3 : 1.9))); const doorAt = kind === 'front' ? (o.doorSide ? 0 : Math.floor(n / 2)) : -1;
    for (let f = 0; f < floors; f++) { const yf = y0 + f * FH + lift + 1.55; if (o.shop && f === 0 && kind === 'front') continue;
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (W / n);
        if (f === 0 && i === doorAt && !o.shop) { door(pp, x, y0, trim, o.doorC, r); continue; }
        if (o.balcony && f === o.balcony && kind === 'front' && i === Math.floor(n / 2)) { door(pp, x, y0 + f * FH + lift, trim, o.doorC, r, true); continue; }
        if (kind === 'side' && r() < .25) continue;
        win(pp, x, yf, .86, 1.3, trim, accent, r, { lean, shut: o.shutters && kind !== 'back', hood: o.hoods && kind === 'front' && f === floors - 1, pots: o.pots && kind === 'front' && r() < .5 }); } } }
  if (o.balcony) { const yb = y0 + o.balcony * FH + lift, bw = Math.min(w - .4, w * (o.shop ? .9 : .7)), pp = faces[0][0];
    pp.box(bw, .12, 1.1, 0, yb - .04, .55, mul(WOOD, .9), 10); for (const sx of [-1, 1]) pp.box(.07, .07, 1.0, sx * (bw / 2 - .04), yb - .16, .5, mul(WOOD, .7), 10);
    rail(pp, bw, 1.1, yb + .02, accent, lean);
    if (o.verandah) { for (const sx of [-1, 1]) pp.box(.1, FH - .1, .1, sx * (bw / 2 - .05), yb + FH / 2, 1.02, trim, 1); pp.box(bw + .3, .07, 1.5, 0, yb + FH - .12, .68, roofC, 7, 0, .16); }
    if (o.washing && !lean) for (let i = 0; i < 4; i++) pp.box(.42, .62, .015, (i - 1.5) * .55, yb + .62, 1.07, pick(r, CLOTH), 0, v => (.31 - v.y) * 1.4); }
  if (o.shop) { shopFront(faces[0][0], w, y0, o, r, lean, bulbs, d); signs.push({ x: 0, y: y0 + 2.98, z: d / 2 + .15, w: w - .8, h: .56 }); }
  let peak = top;
  if (o.roof === 'gable') peak = gable(p, w, d, top, o.pitch, .5, .4, roofC, wall, trim, wfin);
  else if (o.roof === 'front') peak = gable(p.sub(0, 0, 0, HP), d, w, top, o.pitch, .5, .4, roofC, wall, trim, wfin);
  else if (o.roof === 'hip') peak = hip(p, w, d, top, o.pitch, .55, roofC, trim);
  else { flatRoof(p, w, d, top, wall, r, lean); peak = top + 2; }
  if (o.chimney && o.roof !== 'flat') { const cx = w * .22, cz = o.roof === 'front' ? 0 : -d * .12; p.box(.5, 1.7, .5, cx, peak - .35, cz, lin('#8a4a38'), 9); p.box(.62, .1, .62, cx, peak + .52, cz, mul(STONE, .9), 9); }
  return { geo: done(b, Math.hypot(w, d) * .5), w, d, h: peak, signs, bulbs };
}

function buildStation(r, lean) {
  const b = new Builder(), p = pen(b); const w = 16, d = 5, y0 = .3, h = 3.5, top = y0 + h; const wall = lin('#eadfbe'), red = lin('#7a2f25'), roofC = lin('#8f3b2e'); const lamps = [];
  p.box(w + .4, 4.8, d + .4, 0, y0 - 2.4, 0, v => mul(STONE, .7 + .3 * sm(-.5, 2.4, v.y)), 9);
  p.box(w, h, d, 0, y0 + h / 2, 0, v => { const k = v.y + h / 2; return mul(wall, (.74 + .26 * sm(0, 1.2, k)) * (1 - .2 * sm(h - .8, h, k))); }, 8);
  p.box(w + .06, .95, d + .06, 0, y0 + .47, 0, mul(red, .95), 8);                                       // a dado in the railway's red
  const front = p.sub(0, 0, d / 2, 0), back = p.sub(0, 0, -d / 2, Math.PI);
  [-6.5, -4.3, -2.2, 2.2, 4.3, 6.5].forEach((x, i) => { if (i === 1 || i === 4) door(front, x, y0, CREAM, IRON, r); else win(front, x, y0 + 1.8, .95, 1.4, CREAM, IRON, r, { lean }); });
  front.box(1.6, 1.25, .08, 0, y0 + 1.75, .04, CREAM, 1); front.box(1.4, 1.05, .04, 0, y0 + 1.75, .08, GLASS, 6, .97); front.box(1.7, .08, .42, 0, y0 + 1.1, .21, WOOD, 10);   // the booking window
  front.cyl(.36, .36, .06, 0, y0 + 2.95, .06, DARK, 1, 18, HP); front.cyl(.3, .3, .07, 0, y0 + 2.95, .065, CREAM, 1, 18, HP); front.box(.03, .22, .02, 0, y0 + 3.04, .11, DARK, 1); front.box(.16, .03, .02, .07, y0 + 2.95, .11, DARK, 1);
  for (const x of [-5.4, -2.7, 2.7, 5.4]) win(back, x, y0 + 1.8, .95, 1.4, CREAM, IRON, r, { lean });
  for (const s of [-1, 1]) win(p.sub(s * w / 2, 0, 0, s * HP), 0, y0 + 1.8, .95, 1.4, CREAM, IRON, r, { lean });
  hip(p, w, d, top, .5, .6, roofC, CREAM);
  p.box(.55, 1.6, .55, 4.6, top + 1.5, -.4, lin('#8a4a38'), 9); p.box(.68, .1, .68, 4.6, top + 2.32, -.4, mul(STONE, .9), 9);
  // the canopy over the platform: tin on iron posts, a fretted board along its edge
  const cw = w + 1.4, cz = d / 2 + 1.75, yc = top - .6; p.box(cw, .08, 3.7, 0, yc, cz, mul(roofC, .92), 7, 0, .1);
  const zf = d / 2 + 3.58, yf = yc - .2; p.box(cw, .14, .05, 0, yf, zf, CREAM, 1);
  if (!lean) { const n = Math.floor(cw / .32); for (let i = 0; i < n; i++) p.box(.2, i % 2 ? .3 : .2, .04, -cw / 2 + .16 + i * (cw - .32) / (n - 1), yf - (i % 2 ? .2 : .15), zf, CREAM, 1); }
  for (const x of [-7.8, -3.9, 0, 3.9, 7.8]) { const zp = d / 2 + 3.3; p.box(.14, yf - y0 + .2, .14, x, (yf + y0 - .2) / 2, zp, IRON, 1); p.box(.3, .1, .3, x, y0 - .05, zp, IRON, 1);
    if (!lean) for (const s of [-1, 1]) p.box(.06, .06, .8, x + s * .28, yf - .4, zp, IRON, 1, 0, 0, HP, s * .8); }
  for (const x of [-5.2, 0, 5.2]) { p.cyl(.015, .015, .5, x, yc - .3, cz, DARK, 1, 4); p.ball(.1, x, yc - .58, cz, [1., .8, .5], 12, 0); lamps.push([x, yc - .58, cz]); }
  for (const x of [-7, 7]) { front.box(1.7, .07, .42, x, y0 + .45, .32, IRON, 10); front.box(1.7, .5, .06, x, y0 + .8, .1, IRON, 10); for (const s of [-1, 1]) front.box(.07, .45, .4, x + s * .75, y0 + .22, .32, DARK, 1); }
  front.box(1.2, .9, .05, 3.2, y0 + 1.9, .04, lin('#23395b'), 1);                                       // a notice board
  return { geo: done(b), lamps, w, d };
}

function buildPerson(r, o = {}) {
  const b = new Builder(), p = pen(b); const skin = pick(r, SKIN), top = pick(r, CLOTH), bot = o.skirt ? pick(r, CLOTH) : pick(r, TROUSERS), hair = lin('#17120f');
  if (o.skirt) p.cyl(.15, .27, .86, 0, .44, 0, v => mul(bot, .8 + .2 * sm(-.4, .4, v.y)), 0, 8);
  else for (const sx of [-1, 1]) p.box(.14, .84, .16, sx * .09, .42, 0, bot, 0);
  p.box(.36, .56, .2, 0, 1.13, 0, top, 0);
  p.box(.1, .54, .11, -.235, 1.12, 0, top, 0); if (o.umb) p.box(.1, .5, .11, .235, 1.28, .1, top, 0, 0, -1.1); else p.box(.1, .54, .11, .235, 1.12, 0, top, 0);
  p.cyl(.05, .06, .1, 0, 1.45, 0, skin, 0, 6); p.ball(.125, 0, 1.6, 0, skin, 0, 1); p.ball(.133, 0, 1.635, -.022, hair, 0, 1, 1, .8, 1);
  if (o.topi) p.cyl(.1, .125, .1, 0, 1.75, 0, pick(r, CLOTH), 0, 8);
  if (o.scarf) p.box(.3, .1, .26, 0, 1.44, 0, pick(r, CLOTH), 0);
  if (o.umb) { p.cyl(.012, .012, 1.05, .26, 1.86, .2, DARK, 1, 4); p.geo(new THREE.ConeGeometry(.64, .26, 8, 1, true), .26, 2.42, .2, pick(r, UMB), 1); }
  if (o.basket) { p.cyl(.21, .13, .44, 0, 1.2, -.22, lin('#a8875a'), 0, 8); p.ball(.19, 0, 1.44, -.22, lin('#4f8a2f'), 0, 0, 1, .5, 1); p.box(.03, .04, .3, 0, 1.68, -.1, lin('#a8875a'), 0); }
  if (o.bag) p.box(.3, .26, .14, .3, .82, 0, pick(r, CLOTH), 0);
  return done(b);
}
function buildJeep(col, truck) {
  const b = new Builder(), p = pen(b); const tyre = lin('#121214');
  if (truck) { p.box(2.0, 1.45, 1.6, 0, 1.5, 2.0, col, 1); p.box(1.8, .6, .04, 0, 1.85, 2.82, GLASS, 4); p.box(2.0, .42, .1, 0, 2.5, 2.5, lin('#e0a526'), 1);
    p.box(2.1, 1.25, 3.9, 0, 1.55, -.85, lin('#2f6fb3'), 1); p.box(2.14, .16, 3.94, 0, 1.3, -.85, lin('#e0a526'), 1); p.box(2.14, .1, 3.94, 0, 2.15, -.85, lin('#c8372d'), 1); p.box(1.9, .3, 5.6, 0, .78, .1, DARK, 1);
    for (const sx of [-1, 1]) for (const z of [2.0, -1.2, -2.2]) p.cyl(.46, .46, .3, sx * .9, .46, z, tyre, 0, 12, 0, 0, HP);
    for (const sx of [-1, 1]) p.cyl(.11, .11, .05, sx * .7, 1.05, 2.82, [1., .9, .7], 12, 8, HP); return done(b); }
  p.box(1.62, .52, 3.7, 0, .73, 0, col, 1); p.box(1.5, .3, 1.1, 0, 1.1, 1.25, col, 1); p.box(1.56, .8, 2.4, 0, 1.4, -.5, col, 1);
  p.box(1.4, .5, .04, 0, 1.5, .72, GLASS, 4); for (const sx of [-1, 1]) p.box(.04, .42, 1.9, sx * .79, 1.5, -.5, GLASS, 4); p.box(1.3, .42, .04, 0, 1.5, -1.72, GLASS, 4);
  p.box(1.4, .05, 1.9, 0, 1.86, -.5, DARK, 1); p.box(.7, .32, .9, -.25, 2.04, -.2, lin('#2f6fb3'), 0); p.box(.5, .26, .6, .35, 2.01, -.9, lin('#c8372d'), 0); p.box(.6, .2, .5, .3, 1.98, .1, lin('#6b5a48'), 0);
  p.cyl(.33, .33, .2, 0, 1.1, -1.95, tyre, 0, 12, HP); p.box(1.7, .14, .1, 0, .5, 1.88, DARK, 1); p.box(1.7, .14, .1, 0, .5, -1.88, DARK, 1); p.box(.9, .3, .05, 0, .95, 1.86, DARK, 1);
  for (const sx of [-1, 1]) { for (const z of [1.15, -1.15]) p.cyl(.36, .36, .26, sx * .76, .36, z, tyre, 0, 12, 0, 0, HP); p.cyl(.1, .1, .05, sx * .58, .95, 1.87, [1., .9, .7], 12, 8, HP); }
  return done(b);
}

// ---- what grows beside the rails
function blade(w, h, bend) { const g = new THREE.PlaneGeometry(w, h, 1, 3); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = (P.getY(i) + h / 2) / h; P.setX(i, P.getX(i) * (1 - k * .85)); P.setZ(i, bend * k * k); P.setY(i, P.getY(i) + h / 2); } g.computeVertexNormals(); return g; }
function buildVeg(r) {
  const V = {}; const grad = (lo, hi, h) => v => { const k = sm(0, h, v.y); return [lo[0] + (hi[0] - lo[0]) * k, lo[1] + (hi[1] - lo[1]) * k, lo[2] + (hi[2] - lo[2]) * k]; };
  const tuft = (lo, hi, n, hh, spread) => { const b = new Builder(); for (let i = 0; i < n; i++) { const h = hh * (.6 + r() * .6), a = i * 2.4 + r(); b.add(blade(.14 + r() * .08, h, .12 + r() * .3), mat4(Math.cos(a) * spread * r(), -.03, Math.sin(a) * spread * r(), 0, a, 0), grad(lo, hi, h), 0, v => v.y / h * 1.4); } return b.build(); };
  V.tuft = tuft([.035, .09, .02], [.26, .42, .09], 7, .62, .22);
  V.dry = tuft([.12, .12, .04], [.56, .50, .20], 8, .9, .26);
  V.reed = tuft([.03, .10, .03], [.20, .40, .12], 9, 1.3, .3);
  { const b = new Builder(), p = pen(b); for (let i = 0; i < 4; i++) { const a = i * 1.7, rr = .3 + r() * .3; p.ball(.5 + r() * .25, Math.cos(a) * rr, .32, Math.sin(a) * rr, v => { const k = sm(-.5, .5, v.y); return [.025 + .07 * k, .09 + .17 * k, .02 + .03 * k]; }, 0, 1, 1, .62, 1, .35); } V.fern = b.build(); }
  { const b = new Builder(), p = pen(b); p.ball(.7, 0, .16, 0, v => { const k = sm(-.3, .6, v.y); return [.16 + .12 * k, .15 + .14 * k, .13 + .08 * k]; }, 0, 0, 1.2, .6, .9); p.ball(.4, .6, .06, .3, [.2, .19, .17], 0, 0, 1, .6, 1); V.rock = b.build(); }
  V.flower = [lin('#f0b429'), lin('#e86aa6'), lin('#f4f1e6'), lin('#d9483b')].map(fc => { const b = new Builder(), p = pen(b); for (let i = 0; i < 6; i++) { const h = .3 + r() * .25, a = i * 1.9; b.add(blade(.1, h, .1), mat4(Math.cos(a) * .12, -.02, Math.sin(a) * .12, 0, a, 0), grad([.03, .1, .02], [.2, .4, .08], h), 0, v => v.y / h); }
    for (let i = 0; i < 7; i++) { const a = i * 2.3, rr = .08 + r() * .22; p.ball(.055, Math.cos(a) * rr, .3 + r() * .22, Math.sin(a) * rr, fc, 0, 0, 1, 1, 1, .8); } return b.build(); });
  { const b = new Builder(), p = pen(b); for (let i = 0; i < 7; i++) { const a = i * 2.1, rr = .15 + r() * .5, h = 5 + r() * 3.4, lx = (r() - .5) * .25, lz = (r() - .5) * .25; p.cyl(.035, .05, h, Math.cos(a) * rr + lx * h / 2, h / 2, Math.sin(a) * rr + lz * h / 2, v => { const k = sm(-h / 2, h / 2, v.y); return [.16 + .2 * k, .26 + .22 * k, .06 + .04 * k]; }, 1, 5, lz, 0, -lx, v => sm(-h / 2, h / 2, v.y) * .6);
      p.ball(.7, Math.cos(a) * rr + lx * h, h - .2, Math.sin(a) * rr + lz * h, [.12, .3, .06], 0, 0, 1, 1.4, 1, 1.2); p.ball(.55, Math.cos(a) * rr + lx * h * .8, h * .78, Math.sin(a) * rr + lz * h * .8, [.09, .24, .05], 0, 0, 1, 1.3, 1, 1); } V.bamboo = b.build(); }
  { const b = new Builder(), p = pen(b); p.cyl(.07, .1, .9, 0, .45, 0, lin('#4d3b30'), 0, 5); p.ball(1.25, 0, 1.3, 0, v => { const k = sm(-1, 1, v.y); return [.02 + .05 * k, .075 + .12 * k, .03 + .03 * k]; }, 0, 1, 1, .8, 1, .4);
    for (let i = 0; i < 16; i++) { const a = i * 2.39996, e = .15 + r() * 1.1; p.ball(.14, Math.cos(a) * Math.cos(e) * 1.22, 1.3 + Math.sin(e) * .98, Math.sin(a) * Math.cos(e) * 1.22, pick(r, [lin('#c41f2c'), lin('#d9365a'), lin('#b3122a')]), 0, 0, 1, 1, 1, .4); } V.rhodo = b.build(); }
  { const b = new Builder(), p = pen(b); p.cyl(.1, .14, 1.9, 0, .95, 0, [.18, .3, .1], 0, 6); for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; const g = new THREE.PlaneGeometry(.55, 2.0, 1, 4); const P = g.attributes.position; for (let k = 0; k < P.count; k++) { const t = (P.getY(k) + 1) / 2; P.setZ(k, -t * t * 1.0); P.setY(k, P.getY(k) + 1 - t * t * .5); P.setX(k, P.getX(k) * (1 - Math.abs(t - .45) * .9)); } g.computeVertexNormals();
      b.add(g, mat4(0, 1.75, 0, -.5, a, 0), v => [.08 + .1 * sm(0, 2, v.y), .26 + .2 * sm(0, 2, v.y), .05], 0, v => sm(0, 2, v.y) * .8); } V.banana = b.build(); }
  return V;
}

export function makeKit(lean = false) {
  const r = rng(77); const houses = [], shops = [];
  const kinds = ['gable', 'hip', 'gable', 'front', 'flat', 'gable', 'hip', 'front'];
  for (let i = 0; i < 16; i++) { const floors = i % 4 === 0 ? 1 : i % 4 === 3 ? 3 : 2; const w = 5.2 + r() * 3.4, d = 4.6 + r() * 2.2; const roof = kinds[i % kinds.length];
    houses.push(buildHouse(r, { w, d, floors, wall: pick(r, WALLS), trim: pick(r, TRIMS), accent: pick(r, ACCENTS), roofC: pick(r, ROOFS), doorC: pick(r, ACCENTS), clap: r() < .35, roof, pitch: .5 + r() * .3,
      balcony: floors > 1 && r() < .65 ? floors - 1 : 0, verandah: r() < .5, shutters: r() < .5, hoods: r() < .3, pots: r() < .6, washing: r() < .5, chimney: r() < .45, doorSide: r() < .4 }, lean)); }
  const SW = [5.4, 6.2, 7.0, 7.6];
  for (let i = 0; i < 12; i++) { const floors = 2 + (i % 3); const w = SW[i % 4];
    const s = buildHouse(r, { w, d: 6, floors, shop: true, shut: i % 6 === 5, awning: i % 4 !== 3, wall: pick(r, WALLS), trim: pick(r, TRIMS), accent: pick(r, ACCENTS), roofC: pick(r, ROOFS), doorC: pick(r, ACCENTS), signC: pick(r, SIGNC), awnC: pick(r, CLOTH),
      clap: r() < .2, roof: r() < .55 ? 'flat' : 'gable', pitch: .45 + r() * .2, balcony: r() < .6 ? 1 : 0, verandah: r() < .4, shutters: r() < .4, hoods: false, pots: r() < .4, washing: r() < .6, chimney: false }, lean); s.id = i; shops.push(s); }
  houses.forEach((h, i) => { h.id = i; });
  const people = [], pickers = [];
  for (let i = 0; i < 12; i++) people.push(buildPerson(r, { skirt: i % 3 === 1, umb: i % 3 === 0, topi: i % 4 === 2, scarf: i % 5 === 1, bag: i % 4 === 1 }));
  for (let i = 0; i < 4; i++) pickers.push(buildPerson(r, { skirt: true, basket: true, scarf: true }));
  const jeeps = [lin('#e9e7e0'), lin('#9aa0a6'), lin('#2f5d4a'), lin('#7a2f25'), lin('#e0a526')].map(c => buildJeep(c, false)); const truck = buildJeep(lin('#d9682a'), true);
  const one = (fn, wide) => { const b = new Builder(); fn(pen(b)); return done(b, wide); };
  // a bench, a lamp on its post, a length of fence, a pot of flowers, a signal, a water tank, a telegraph pole
  const bench = one(p => { for (const z of [-.14, 0, .14]) p.box(1.7, .05, .12, 0, .46, z, IRON, 10); for (const y of [.66, .84]) p.box(1.7, .13, .04, 0, y, -.23, IRON, 10); for (const s of [-1, 1]) { p.box(.06, .46, .44, s * .75, .23, 0, DARK, 1); p.box(.06, .5, .05, s * .75, .7, -.24, DARK, 1); } });
  const lamp = one(p => { p.cyl(.05, .07, 4.1, 0, 2.05, 0, IRON, 1, 6); p.cyl(.09, .11, .3, 0, .15, 0, IRON, 1, 6); p.box(.05, .05, .95, 0, 4.05, .45, IRON, 1); p.box(.04, .04, .5, 0, 3.86, .2, IRON, 1, 0, -.75);
    p.geo(new THREE.ConeGeometry(.24, .18, 8, 1, true), 0, 4.0, .9, DARK, 1); p.ball(.1, 0, 3.9, .9, [1., .8, .5], 12, 0); });
  const fence = one(p => { for (const x of [-1, 0]) p.box(.09, 1.05, .09, x + .0, .52, 0, CREAM, 1); for (const y of [.42, .86]) p.box(2, .07, .04, 0, y, 0, CREAM, 1); for (let i = 0; i < 8; i++) p.box(.07, .9, .025, -.875 + i * .25, .5, .03, CREAM, 1); });
  const pot = [lin('#d9483b'), lin('#f0b429'), lin('#e86aa6')].map(fc => one(p => { p.cyl(.2, .14, .3, 0, .15, 0, TERRA, 0, 8); p.ball(.24, 0, .42, 0, [.06, .2, .05], 0, 0, 1, .8, 1, .3); for (let i = 0; i < 6; i++) { const a = i * 1.05; p.ball(.06, Math.cos(a) * .16, .56 + (i % 2) * .05, Math.sin(a) * .16, fc, 0, 0); } }));
  const signal = one(p => { p.box(.16, 6.2, .16, 0, 3.1, 0, v => (Math.floor((v.y + 3.1) / .78) % 2 ? [.9, .9, .86] : [.03, .03, .03]), 1); p.box(.5, .12, .5, 0, .06, 0, DARK, 1);
    p.box(1.25, .24, .05, .52, 5.6, .11, lin('#b5271f'), 1, 0, 0, 0, -.42); p.box(.12, .26, .055, .72, 5.52, .115, CREAM, 1, 0, 0, 0, -.42); p.box(.24, .34, .16, -.02, 5.55, .12, DARK, 1); p.ball(.075, -.02, 5.55, .22, [1., .25, .12], 12, 0); p.cyl(.03, .03, 1.0, 0, 6.5, 0, DARK, 1, 4); });
  const tank = one(p => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(.16, 3.6, .16, sx * .85, 1.8, sz * .85, IRON, 1); for (const s of [-1, 1]) { p.box(1.9, .08, .08, 0, 1.6, s * .85, IRON, 1); p.box(.08, .08, 1.9, s * .85, 2.6, 0, IRON, 1); }
    p.box(2.3, .14, 2.3, 0, 3.65, 0, DARK, 1); p.cyl(1.25, 1.25, 1.9, 0, 4.67, 0, lin('#7a2f25'), 7, 14); p.cyl(.2, 1.3, .32, 0, 5.78, 0, mul(lin('#7a2f25'), .8), 7, 14); p.cyl(.07, .07, 2.2, 1.5, 3.4, 0, DARK, 1, 6, 0, 0, -.9); });
  const pole = one(p => { p.cyl(.07, .1, 6.4, 0, 3.2, 0, v => mul(WOOD, .7 + .3 * sm(-3.2, 0, v.y)), 0, 6); p.box(1.5, .09, .09, 0, 5.9, 0, WOOD, 0); p.box(1.0, .08, .08, 0, 5.35, 0, WOOD, 0); for (const x of [-.68, -.3, .3, .68]) p.cyl(.035, .045, .14, x, 6.01, 0, CREAM, 1, 6); for (const x of [-.44, .44]) p.cyl(.035, .045, .14, x, 5.46, 0, CREAM, 1, 6); });
  const crate = one(p => { p.box(.9, .7, .7, 0, .35, 0, lin('#b08a4a'), 10); p.box(.7, .5, .6, .15, .95, .02, lin('#8a6a3a'), 10); p.ball(.36, -.75, .3, .1, lin('#c9b07a'), 0, 0, 1, .85, 1); p.ball(.34, -.8, .32, -.5, lin('#b9a06a'), 0, 0, 1, .85, 1); });
  return { houses, shops, station: buildStation(r, lean), people, pickers, jeeps, truck, veg: buildVeg(r), bench, lamp, fence, pot, signal, tank, pole, crate };
}

// set many copies out, in squares of ground so what is off the screen is not drawn
export class Scatter {
  constructor(root, cell = 150) { this.root = root; this.cell = cell; this.map = new Map(); this.count = 0; }
  put(name, geo, mat, x, y, z, yaw = 0, s = 1, tint = null, shadow = true, sy = s) { const key = name + ':' + Math.floor(x / this.cell) + ':' + Math.floor(z / this.cell); let e = this.map.get(key); if (!e) { e = { geo, mat, shadow, items: [] }; this.map.set(key, e); } e.items.push([x, y, z, yaw, s, sy, tint]); }
  flush() { const M = new THREE.Matrix4(), col = new THREE.Color();
    for (const e of this.map.values()) { const m = new THREE.InstancedMesh(e.geo, e.mat, e.items.length);
      e.items.forEach(([x, y, z, yaw, s, sy, tint], i) => { M.copy(mat4(x, y, z, 0, yaw, 0, s, sy, s)); m.setMatrixAt(i, M); if (tint) col.setRGB(tint[0], tint[1], tint[2]); else col.setRGB(1, 1, 1); m.setColorAt(i, col); });
      m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); if (e.shadow) m.layers.enable(1); this.root.add(m); this.count += e.items.length; }
    this.map.clear(); return this.count; }
}

// lamps seen as light: a soft round of glow at each, coming up with the dark and spreading in mist
export function buildGlow(engine, list) {
  const n = list.length / 7; const pos = new Float32Array(n * 3), g = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { pos.set(list.slice(i * 7, i * 7 + 3), i * 3); g.set([list[i * 7 + 3], list[i * 7 + 4], list[i * 7 + 5], list[i * 7 + 6]], i * 4); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aG', new THREE.BufferAttribute(g, 4));
  const mat = engine.material({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertex: `attribute vec4 aG; varying vec3 vC; uniform float uResY;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = vec3(0., 1., 0.); vec4 mv = viewMatrix * wp; mv.z += .5; gl_Position = projectionMatrix * mv; vC = aG.rgb;
        gl_PointSize = min(aG.a * projectionMatrix[1][1] * uResY * .5 / max(-mv.z, 1.), 260.); }`,
    fragment: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(1. - r, 0.), 2.4); float f = fogAmt(vW);
        gl_FragColor = vec4(vC * a * uLamp * (1. + f * 1.5) * (1. - f * .75) * 1.5, 1.); }` });
  const m = new THREE.Points(geo, mat); m.frustumCulled = false; m.renderOrder = 5; return m;
}
