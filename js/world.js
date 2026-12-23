// world.js: the hillside, shaped to the line; the track on it; and what grows beside it.
// The ground is a height field made from the route: every sample of track says "the land here is at my height and rises to
// the east at my tilt", and the field is those statements blended by distance. So the track is never buried and never floats.
import * as THREE from 'three';
import { inLookView } from './content.js';
import { rideSight } from './camera.js';
import { Builder, mat4, lin, propMaterial, treeMaterial } from './engine.js';

const CELL = 3, TILE = 40;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hsh = (x, y) => { let h = (Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hsh(xi, yi), b = hsh(xi + 1, yi), c = hsh(xi, yi + 1), d = hsh(xi + 1, yi + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
const fbm = (x, y, o = 4) => { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s / n; };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function buildGround(R) {
  const A = R.all; let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const p of A) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const x0 = minX - 300, z0 = minZ - 260, nx = Math.ceil((maxX + 260 - x0) / CELL) + 1, nz = Math.ceil((maxZ + 260 - z0) / CELL) + 1, n = nx * nz;
  const Hn = new Float32Array(n), Wn = new Float32Array(n), Hf = new Float32Array(n), Wf = new Float32Array(n), Dm = new Float32Array(n).fill(1e9), In = new Int32Array(n).fill(-1);
  /* a station stands on a shelf cut wide enough for its house and yard */
  const plane = (p, e) => { const fl = p.station !== undefined ? 19 : 3.2; const es = e > fl ? Math.min(e - fl, 150) : e < -fl ? Math.max(e + fl, -170) : 0; return p.y + p.tilt * es - (p.bridge > .5 ? 6.5 : 0); };
  // far: every twelfth sample, a wide soft reach
  for (let i = 0; i < A.length; i += 12) { const p = A[i]; const R0 = 150, cx = Math.round((p.x - x0) / CELL), cz = Math.round((p.z - z0) / CELL);
    for (let j = Math.max(0, cz - R0); j <= Math.min(nz - 1, cz + R0); j++) { const dz = z0 + j * CELL - p.z;
      for (let k = Math.max(0, cx - R0); k <= Math.min(nx - 1, cx + R0); k++) { const dx = x0 + k * CELL - p.x; const d2 = dx * dx + dz * dz; if (d2 > 202500) continue;
        const w = 1 / ((d2 + 700) * (d2 + 700)); const o = j * nx + k; Hf[o] += w * plane(p, dx); Wf[o] += w; } } }
  // near: every sample, a short sharp reach; also who is nearest
  for (let i = 0; i < A.length; i++) { const p = A[i]; const br = p.bridge > .5; const R0 = 16, cx = Math.round((p.x - x0) / CELL), cz = Math.round((p.z - z0) / CELL);
    for (let j = Math.max(0, cz - R0); j <= Math.min(nz - 1, cz + R0); j++) { const dz = z0 + j * CELL - p.z;
      for (let k = Math.max(0, cx - R0); k <= Math.min(nx - 1, cx + R0); k++) { const dx = x0 + k * CELL - p.x; const d2 = dx * dx + dz * dz; if (d2 > 2304) continue;
        const o = j * nx + k; if (!br) { const w = 1 / ((d2 + 3) * (d2 + 3)); Hn[o] += w * plane(p, dx); Wn[o] += w; const d = Math.sqrt(d2); if (d < Dm[o]) { Dm[o] = d; In[o] = i; } } } } }
  // cells far from any track still need to know which stretch they belong to: take it from the far pass's strongest sample
  const H = new Float32Array(n);
  for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++) { const o = j * nx + k; const x = x0 + k * CELL, z = z0 + j * CELL;
    let dm = Dm[o], ix = In[o];
    if (ix < 0) { let best = 1e18; for (let i = 0; i < A.length; i += 24) { const p = A[i]; const d2 = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d2 < best) { best = d2; ix = i; } } dm = Math.sqrt(best); Dm[o] = dm; In[o] = ix; }
    const p = A[ix]; const hf = Wf[o] > 0 ? Hf[o] / Wf[o] : plane(p, x - p.x); const kN = Wn[o] > 0 ? 1 - sm(16, 44, dm) : 0;
    let h = hf * (1 - kN) + (Wn[o] > 0 ? Hn[o] / Wn[o] : 0) * kN;
    const hilly = sm(.02, .2, p.tilt);
    h += p.rough * (fbm(x * .021, z * .021) - .5) * 2.2 * sm(5, 48, dm);
    h += 22 * (fbm(x * .0042 + 9, z * .0042 + 3, 3) - .42) * sm(60, 240, dm) * hilly;
    h += .35 * (vnoise(x * .11, z * .11) - .5) * sm(3, 12, dm);
    if (dm < 7) { const t = sm(2.6, 7, dm); h = (p.y - .34) * (1 - t) + h * t; }
    H[o] = h; }
  const hAt = (x, z) => { const fx = Math.min(nx - 1.001, Math.max(0, (x - x0) / CELL)), fz = Math.min(nz - 1.001, Math.max(0, (z - z0) / CELL)); const k = Math.floor(fx), j = Math.floor(fz), a = fx - k, b = fz - j; const o = j * nx + k;
    return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + nx] * (1 - a) + H[o + nx + 1] * a) * b; };
  const cellAt = (x, z) => Math.min(nz - 1, Math.max(0, Math.round((z - z0) / CELL))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x - x0) / CELL)));
  const nAt = (x, z, out) => { const e = CELL; const dx = hAt(x + e, z) - hAt(x - e, z), dz = hAt(x, z + e) - hAt(x, z - e); const l = Math.hypot(dx, 2 * e, dz); out[0] = -dx / l; out[1] = 2 * e / l; out[2] = -dz / l; return out; };
  return { H, Dm, In, nx, nz, x0, z0, hAt, nAt, cellAt, A };
}

export function buildWorld(engine, R) {
  const G = buildGround(R); const { H, Dm, In, nx, nz, x0, z0, hAt, A } = G;
  const root = new THREE.Group(); engine.scene.add(root);
  const Q = engine.Q;

  // ---------- the ground, in tiles
  const groundMat = engine.material({
    vertex: /* glsl */`
      attribute vec3 aCol; attribute vec4 aCov; attribute float aAo; varying vec3 vCol; varying vec4 vCov; varying float vAo;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normal; vCol = aCol; vCov = aCov; vAo = aAo; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragment: /* glsl */`
      varying vec3 vCol; varying vec4 vCov; varying float vAo;
      void main(){
        vec3 N = normalize(vN);
        float n1 = vn(vW.xz * .35), n2 = vn(vW.xz * 1.9 + 31.), n3 = fbm(vW.xz * .045);
        vec3 alb = vCol * (.80 + .40 * n1) * (.92 + .16 * n2);
        // paddy and stubble on the plain: a patchwork, each patch its own tone and its own furrow
        if (vCov.w > .01) { vec2 q = vW.xz / 17. + vec2(n3 * .8, 0.); vec2 id = floor(q); float r = hash21(id), r2 = hash21(id + 7.7);
          vec3 fc = r < .4 ? vec3(.30, .42, .10) : (r < .7 ? vec3(.46, .44, .16) : vec3(.36, .30, .17));
          vec2 f = fract(q); float edge = smoothstep(.0, .05, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)));
          float fur = .86 + .14 * sin((r2 > .5 ? vW.x : vW.z) * 3.1);
          alb = mix(alb, mix(vec3(.30, .26, .16), fc * fur * (.8 + .4 * r2), edge), vCov.w * .9); }
        // tea: rows that follow the contour, each with a round back
        float tea = smoothstep(.22, .42, vCov.x * (.5 + n3)) * smoothstep(.55, .72, N.y);
        float ph = vW.y * 5.2 + n1 * 1.1; float row = sin(ph);
        vec3 teaC = mix(vec3(.035, .12, .03), vec3(.19, .36, .055), smoothstep(-.5, .9, row)) * (.85 + .3 * n2);
        teaC = mix(teaC, vec3(.30, .25, .15), smoothstep(-.80, -1., row) * .7);
        alb = mix(alb, teaC, tea);
        vec3 up = vec3(0., 1., 0.); vec3 tdir = normalize(up - N * N.y + 1e-4);
        vec3 Nn = normalize(N + tdir * cos(ph) * .55 * tea);
        // bare rock where it is steep
        float rock = smoothstep(.74, .58, N.y) * (1. - vCov.w) * (1. - .85 * tea);
        vec3 rockC = mix(vec3(.30, .27, .23), vec3(.20, .18, .16), vn(vec2(vW.y * 1.4 + n1 * 2., n3 * 9.)));
        alb = mix(alb, rockC, rock * .3);
        // trodden earth and tarmac in a town
        alb = mix(alb, vec3(.21, .20, .185) * (.85 + .3 * n2), vCov.z);
        float dist = length(cameraPosition - vW); float nearK = smoothstep(120., 22., dist);
        /* close to, the ground has grain: blades and grit */
        float open = (1. - tea) * (1. - vCov.z) * (1. - vCov.w);
        /* patches of dry and green, tufts that stand darker, and close to, blades and grit */
        alb = mix(alb, alb * vec3(1.2, 1.04, .7), smoothstep(.38, .7, n3) * open * .6);
        alb *= 1. - .34 * smoothstep(.62, .86, vn(vW.xz * 2.7 + 5.)) * open * smoothstep(260., 40., dist);
        alb *= 1. + nearK * (.36 * (vn(vW.xz * 7.1) - .5) + .26 * (hash21(floor(vW.xz * 23.)) - .5) * (1. - tea));
        float flat_ = smoothstep(.93, .99, N.y); float pud = smoothstep(.6, .72, fbm(vW.xz * .2 + 11.)) * uWet * flat_ * max(vCov.z, .3 * (1. - tea));
        alb *= 1. - .34 * uWet;
        float sh = sunShadow(vW, N);
        vec3 c = sunAmb(alb, Nn, vAo, sh);
        if (uWet > .01) { vec3 V = normalize(cameraPosition - vW); vec3 Np = normalize(mix(Nn, vec3(0., 1., 0.), pud)); float fr = pow(1. - max(dot(Np, V), 0.), 4.);
          c = mix(c, envCol(reflect(-V, Np)), clamp((.04 + .5 * fr) * (uWet * (.08 + .2 * vCov.z) + pud * .8), 0., .8));
          c += envCol(vec3(0., 1., 0.)) * ripples(vW.xz) * uRain * flat_ * (.1 + .5 * pud) * nearK * (1. - tea); }
        gl_FragColor = vec4(finish(c, vW), 1.);
      }` });
  const cGrassPlain = lin('#a39a52'), cForest = lin('#42512c'), cHill = lin('#7a9440'), cCloud = lin('#3f6238');
  const tiles = [];
  for (let tz = 0; tz < nz - 1; tz += TILE) for (let tx = 0; tx < nx - 1; tx += TILE) {
    const w = Math.min(TILE, nx - 1 - tx), d = Math.min(TILE, nz - 1 - tz); let near = 1e9;
    for (let j = 0; j <= d; j += 8) for (let k = 0; k <= w; k += 8) near = Math.min(near, Dm[(tz + j) * nx + tx + k]);
    if (near > 330) continue;
    const pos = new Float32Array((w + 1) * (d + 1) * 3), nor = new Float32Array(pos.length), col = new Float32Array(pos.length), cov = new Float32Array((w + 1) * (d + 1) * 4), ao = new Float32Array((w + 1) * (d + 1));
    let v = 0;
    for (let j = 0; j <= d; j++) for (let k = 0; k <= w; k++, v++) { const gx = tx + k, gz = tz + j, o = gz * nx + gx; const h = H[o];
      pos[v * 3] = x0 + gx * CELL; pos[v * 3 + 1] = h; pos[v * 3 + 2] = z0 + gz * CELL;
      const hl = H[gz * nx + Math.max(gx - 1, 0)], hr = H[gz * nx + Math.min(gx + 1, nx - 1)], hu = H[Math.max(gz - 1, 0) * nx + gx], hd = H[Math.min(gz + 1, nz - 1) * nx + gx];
      const ddx = hr - hl, ddz = hd - hu, l = Math.hypot(ddx, 2 * CELL, ddz); nor[v * 3] = -ddx / l; nor[v * 3 + 1] = 2 * CELL / l; nor[v * 3 + 2] = -ddz / l;
      // how open to the sky: lower than the ground round about means darker
      let occ = 0; for (const [ox, oz] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]]) { const o2 = Math.min(nz - 1, Math.max(0, gz + oz)) * nx + Math.min(nx - 1, Math.max(0, gx + ox)); occ += Math.max(0, (H[o2] - h) / (CELL * 4.5)); }
      ao[v] = Math.max(.35, 1 - occ * .22);
      const p = A[In[o]], bm = p.bm, dm = Dm[o];
      const wF = bm.field, wS = Math.min(1, bm.sal) * (1 - wF), wC = Math.min(1, bm.cedar) * (1 - wF) * (1 - wS);
      const wH = Math.max(0, 1 - wF - wS - wC);
      for (let c = 0; c < 3; c++) col[v * 3 + c] = cGrassPlain[c] * wF + cForest[c] * wS + cCloud[c] * wC + cHill[c] * wH;
      cov[v * 4] = bm.tea * sm(5, 13, dm) * (1 - sm(150, 230, dm)); cov[v * 4 + 1] = 0;
      cov[v * 4 + 2] = Math.max(bm.town * (1 - sm(9, 40, dm)) * .85, p.street ? 1 - sm(4, 9, dm) : 0); cov[v * 4 + 3] = bm.field * sm(4, 10, dm); }
    const idx = new Uint32Array(w * d * 6); let q = 0;
    for (let j = 0; j < d; j++) for (let k = 0; k < w; k++) { const a = j * (w + 1) + k, b = a + 1, c = a + w + 1, e = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = e; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aCov', new THREE.BufferAttribute(cov, 4)); g.setAttribute('aAo', new THREE.BufferAttribute(ao, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, groundMat); m.layers.enable(1); m.matrixAutoUpdate = false; root.add(m); tiles.push(m);
  }

  // ---------- the track: ballast, two rails, sleepers
  const prop = propMaterial(engine);
  const tb = { p: [], n: [], c: [], f: [] };
  const quad = (a, b, c, d, col, fin) => { // a-b at one sample, d-c at the next
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx_ = uy * vz - uz * vy, ny_ = uz * vx - ux * vz, nz_ = ux * vy - uy * vx; const l = Math.hypot(nx_, ny_, nz_) || 1; nx_ /= l; ny_ /= l; nz_ /= l; if (ny_ < 0 && Math.abs(ny_) > .3) { nx_ = -nx_; ny_ = -ny_; nz_ = -nz_; }
    for (const P of [a, b, c, a, c, d]) { tb.p.push(P[0], P[1], P[2]); tb.n.push(nx_, ny_, nz_); tb.c.push(col[0], col[1], col[2]); tb.f.push(fin); } };
  const cBallast = lin('#8a7f70'), cBallast2 = lin('#6e6457'), cRail = lin('#3a3632'), cRailTop = lin('#b9b4aa'), cTar = lin('#3b3936'), cGirder = lin('#7a2f25');
  const RAIL = .305;
  const frame = (p, q) => { const b = p.b * Math.PI / 180; const fx = Math.sin(b), fz = -Math.cos(b); return { rx: -fz, rz: fx, fx, fz }; };
  const off = (p, f, side, up) => [p.x + f.rx * side, p.y + up, p.z + f.rz * side];
  const sleepers = [];
  for (const t of R.track) { const P = t.pts;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], fa = frame(a), fb = frame(b); const br = Math.max(a.bridge || 0, b.bridge || 0) > .5;
      if (a.street) { quad(off(a, fa, -5, .10), off(a, fa, 5, .10), off(b, fb, 5, .10), off(b, fb, -5, .10), cTar, 11); }
      else if (br) { for (const s of [-1, 1]) { quad(off(a, fa, s * 1.05, .22), off(a, fa, s * 1.05, -.95), off(b, fb, s * 1.05, -.95), off(b, fb, s * 1.05, .22), cGirder, 1); quad(off(a, fa, s * .85, -.95), off(a, fa, s * 1.05, -.95), off(b, fb, s * 1.05, -.95), off(b, fb, s * .85, -.95), cGirder, 1);
          /* a girder is seen from either bank: its plate is drawn facing both ways */
          quad(off(b, fb, s * 1.05, .22), off(b, fb, s * 1.05, -.95), off(a, fa, s * 1.05, -.95), off(a, fa, s * 1.05, .22), cGirder, 1); }
        /* and from the line that passes beneath */
        quad(off(b, fb, -1.05, -.95), off(b, fb, 1.05, -.95), off(a, fa, 1.05, -.95), off(a, fa, -1.05, -.95), cGirder, 1);
        quad(off(a, fa, -1.05, -.02), off(a, fa, 1.05, -.02), off(b, fb, 1.05, -.02), off(b, fb, -1.05, -.02), lin('#4a4037'), 0); }
      else { const c1 = cBallast, c2 = cBallast2;
        quad(off(a, fa, -1.2, .05), off(a, fa, 1.2, .05), off(b, fb, 1.2, .05), off(b, fb, -1.2, .05), c1, 5);
        quad(off(a, fa, -1.95, -.42), off(a, fa, -1.2, .05), off(b, fb, -1.2, .05), off(b, fb, -1.95, -.42), c2, 5);
        quad(off(a, fa, 1.2, .05), off(a, fa, 1.95, -.42), off(b, fb, 1.95, -.42), off(b, fb, 1.2, .05), c2, 5); }
      for (const s of [-1, 1]) { const x1 = s * RAIL - .035, x2 = s * RAIL + .035, y0 = a.street ? .08 : .12, y1 = a.street ? .135 : .25;
        quad(off(a, fa, x1, y1), off(a, fa, x2, y1), off(b, fb, x2, y1), off(b, fb, x1, y1), cRailTop, 2);
        quad(off(a, fa, x1, y0), off(a, fa, x1, y1), off(b, fb, x1, y1), off(b, fb, x1, y0), cRail, 0);
        quad(off(a, fa, x2, y1), off(a, fa, x2, y0), off(b, fb, x2, y0), off(b, fb, x2, y1), cRail, 0); }
      if (!a.street) { const len = Math.hypot(b.x - a.x, b.z - a.z); for (let u = (i % 2) * .4; u < len; u += .8) { const k = u / len; sleepers.push([a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + .085, a.z + (b.z - a.z) * k, a.b + (((b.b - a.b + 540) % 360) - 180) * k]); } }
    } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tb.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(tb.n, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(tb.c, 3));
    g.setAttribute('aFin', new THREE.Float32BufferAttribute(tb.f, 1)); g.setAttribute('aSw', new THREE.Float32BufferAttribute(new Float32Array(tb.f.length), 1));
    const m = new THREE.Mesh(g, prop); m.frustumCulled = false; m.layers.enable(1); root.add(m); }
  { const sb = new Builder().add(new THREE.BoxGeometry(1.5, .11, .22), null, lin('#4b3a2c'), 0).build(); const m = new THREE.InstancedMesh(sb, prop, sleepers.length); const M = new THREE.Matrix4();
    sleepers.forEach((s, i) => { M.copy(mat4(s[0], s[1], s[2], 0, -s[3] * Math.PI / 180)); m.setMatrixAt(i, M); }); m.frustumCulled = false; root.add(m); }

  // ---------- trees, by what grows where
  const kinds = {};
  // a canopy is a handful of uneven clumps: each a ball pushed out of round, which keeps a ball's smooth light
  const lump = (r, seed, amp = .2) => { const g = new THREE.IcosahedronGeometry(r, 1); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r;
      const n = 1 + amp * (Math.sin(x * 3.1 + seed) * Math.cos(z * 3.7 + seed * 1.7) + .7 * Math.sin(y * 4.3 + seed * 2.3) * Math.cos(x * 2.2 - seed));
      P.setXYZ(i, x * n * r, y * n * r * (y < 0 ? .72 : 1), z * n * r); } return g; };
  const leafy = (r, dark, light, tint = 1) => v => { const k = sm(-.9, .9, v.y / r); return [(dark[0] + (light[0] - dark[0]) * k) * tint, (dark[1] + (light[1] - dark[1]) * k) * tint, dark[2] + (light[2] - dark[2]) * k]; };
  const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
  const limb = (b, x0, y0, z0, x1, y1, z1, r, col) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz);
    b.add(new THREE.CylinderGeometry(r * .55, r, len, 5, 1, true), new THREE.Matrix4().compose(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(dx / len, dy / len, dz / len)), ONE), col, 0); };
  const jit = (a, c) => { const s = Math.sin(a * 127.1 + c * 311.7) * 43758.5453; return s - Math.floor(s); };
  { // sal: a tall straight trunk, a fork, and a high uneven crown
    const b = new Builder(), bark = lin('#5f5142'); b.add(new THREE.CylinderGeometry(.14, .30, 7.6, 6, 1, true), mat4(0, 3.8, 0), bark, 0);
    limb(b, 0, 7.2, 0, 1.3, 9.4, .5, .12, bark); limb(b, 0, 6.9, 0, -1.2, 9.0, -.8, .11, bark); limb(b, 0, 7.4, 0, .1, 10.6, -.2, .12, bark);
    const D = [.02, .068, .016], Lt = [.115, .245, .046];
    [[0, 10.2, 0, 2.3, .8, 1], [1.7, 9.1, .7, 1.7, .78, 1.12], [-1.5, 9.3, -1.1, 1.8, .8, .9], [.4, 11.7, -.4, 1.5, .8, 1.1], [-.5, 8.6, 1.6, 1.5, .74, 1], [1.0, 10.4, -1.5, 1.3, .8, .92]]
      .forEach(([x, y, z, r, sy, t], i) => b.add(lump(r, i * 1.9 + .4), mat4(x, y, z, 0, i * 1.3, 0, 1, sy, 1), leafy(r, D, Lt, t), 0, 1));
    kinds.sal = b.build(); }
  { // cryptomeria: a dark spire of drooping skirts, each one a ring of boughs
    const b = new Builder(); b.add(new THREE.CylinderGeometry(.14, .34, 6, 6, 1, true), mat4(0, 3, 0), lin('#4d3b30'), 0);
    const skirt = (r, h, n, seed) => { const g = new THREE.ConeGeometry(r, h, n * 2, 1, true); const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { if (P.getY(i) > 0) continue; const x = P.getX(i), z = P.getZ(i); const k = Math.round((Math.atan2(z, x) / 6.2832 + .5) * n * 2);
        const tip = k % 2 === 0; const out = tip ? 1 + .14 * Math.sin(k * 2.7 + seed) : .56 + .1 * Math.sin(k * 1.3 + seed);
        P.setXYZ(i, x * out, P.getY(i) + (tip ? -h * (.12 + .1 * Math.abs(Math.sin(k * 1.9 + seed))) : h * .16), z * out); }
      g.computeVertexNormals(); return g; };
    const TIERS = 8; for (let i = 0; i < TIERS; i++) { const t = i / (TIERS - 1); const r = 2.7 * Math.pow(1 - t, .85) + .42, h = 3.5 - t * 1.3, y = 2.6 + t * 11.2, e = .85 + .3 * jit(i, 5);
      b.add(skirt(r, h, 6, i * 2.1), mat4((jit(i, 1) - .5) * .25, y + h / 2 - 1.1, (jit(i, 2) - .5) * .25, 0, i * .93, 0), v => { const k = sm(.5, -.6, v.y / h); return [(.010 + .034 * k) * e, (.048 + .112 * k) * e, (.036 + .05 * k) * e]; }, 0, .6); }
    kinds.cedar = b.build(); }
  { // the shade tree of a tea garden: thin, forked, with a flat top
    const b = new Builder(), bark = lin('#7a6a58'); b.add(new THREE.CylinderGeometry(.08, .16, 4.6, 5, 1, true), mat4(0, 2.3, 0), bark, 0);
    limb(b, 0, 4.4, 0, 1.5, 5.6, .7, .08, bark); limb(b, 0, 4.3, 0, -1.4, 5.7, -.8, .08, bark); limb(b, 0, 4.5, 0, .2, 6.0, .1, .08, bark);
    const D = [.085, .19, .034], Lt = [.24, .46, .085];
    [[0, 6.0, 0, 2.6, 1], [1.7, 5.6, .8, 1.9, 1.1], [-1.5, 5.7, -.9, 2.0, .92], [.5, 5.9, -1.7, 1.5, 1.05], [-.6, 5.6, 1.7, 1.5, 1]]
      .forEach(([x, y, z, r, t], i) => b.add(lump(r, i * 2.3 + 1.1, .16), mat4(x, y, z, 0, i * 1.1, 0, 1, .30, 1), leafy(r, D, Lt, t), 0, 1));
    kinds.shade = b.build(); }
  { // a round broadleaf for the plain and the towns
    const b = new Builder(), bark = lin('#5d4c3c'); b.add(new THREE.CylinderGeometry(.13, .24, 2.8, 6, 1, true), mat4(0, 1.4, 0), bark, 0);
    limb(b, 0, 2.6, 0, 1.0, 3.7, .4, .1, bark); limb(b, 0, 2.5, 0, -.9, 3.8, -.6, .1, bark);
    const D = [.04, .135, .026], Lt = [.16, .37, .062];
    [[0, 4.4, 0, 2.0, .86, 1], [1.3, 3.7, .5, 1.5, .84, 1.1], [-1.1, 3.9, -.8, 1.6, .86, .92], [.3, 3.5, 1.3, 1.25, .8, 1.06], [-.4, 5.2, -.3, 1.3, .84, 1.12], [.9, 4.6, -1.1, 1.2, .84, .95]]
      .forEach(([x, y, z, r, sy, t], i) => b.add(lump(r, i * 1.7 + 2.2), mat4(x, y, z, 0, i * 1.3, 0, 1, sy, 1), leafy(r, D, Lt, t), 0, 1));
    kinds.round = b.build(); }
  { // a tea bush for the rows nearest the line
    /* a rounded, plucked-flat cushion: the normals stay a ball's, so a row of them shades as one hedge and never as facets */
    const b = new Builder(); const g0 = new THREE.IcosahedronGeometry(1, 2); const P0 = g0.attributes.position, N0 = g0.attributes.normal; for (let i = 0; i < P0.count; i++) { const x = P0.getX(i), y = P0.getY(i), z = P0.getZ(i); const k = 1 + .13 * (vnoise(x * 2.3 + 4, z * 2.3 + y * 1.7) - .5) * 2; N0.setXYZ(i, x, Math.max(y, .25), z); P0.setXYZ(i, x * k, Math.min(y * k, .58 + .05 * vnoise(x * 3.1, z * 3.1)), z * k); }
    b.add(g0, mat4(0, .30, 0, 0, 0, 0, .62, .62, 1.28), v => { const k = sm(-.6, .55, v.y); return [.022 + .15 * k, .085 + .27 * k, .02 + .03 * k]; }, 0, .06);
    kinds.bush = b.build(); }
  /* each kind knows its own height, so a tree the eye looks clean over is left standing */
  for (const k of ['sal', 'cedar', 'shade', 'round']) { kinds[k].computeBoundingBox(); kinds[k].setAttribute('aTall', new THREE.Float32BufferAttribute(new Float32Array(kinds[k].attributes.position.count).fill(kinds[k].boundingBox.max.y), 1)); }
  /* the ride's own eye looks along these lines to the train: no conifer and no shade tree is planted in one, so none has to thin away as she passes */
  const inSight = (() => { const S = rideSight(R), cells = new Map(), cs = 14;
    for (let i = 0; i < S.length; i += 6) { const ex = S[i], ez = S[i + 2], tx = S[i + 3], tz = S[i + 5], n = Math.max(1, Math.ceil(Math.hypot(tx - ex, tz - ez) / 7)); const seen = new Set();
      for (let k = 0; k <= n; k++) { const cx = Math.floor((ex + (tx - ex) * k / n) / cs), cz = Math.floor((ez + (tz - ez) * k / n) / cs);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const key = (cx + dx) + ':' + (cz + dz); if (seen.has(key)) continue; seen.add(key); (cells.get(key) || cells.set(key, []).get(key)).push(i); } } }
    return (px, pz, top, wide) => { const list = cells.get(Math.floor(px / cs) + ':' + Math.floor(pz / cs)); if (!list) return false;
      for (const i of list) { const ex = S[i], ey = S[i + 1], ez = S[i + 2], ax = S[i + 3] - ex, ay = S[i + 4] - ey, az = S[i + 5] - ez; const tt = Math.min(.97, Math.max(0, ((px - ex) * ax + (pz - ez) * az) / (ax * ax + az * az)));
        if (Math.hypot(px - ex - ax * tt, pz - ez - az * tt) < wide + 3 && top > ey + ay * tt - 1) return true; }
      return false; }; })();
  const topOf = k => kinds[k].boundingBox.max.y;
  const lists = new Map(); const put = (kind, x, z, s, tint) => { const key = kind + ':' + Math.floor(x / 150) + ':' + Math.floor(z / 150); (lists.get(key) || lists.set(key, { kind, items: [] }).get(key)).items.push([x, z, s, tint]); };
  const rnd = rng(7); const nrm = [0, 1, 0]; const LA = R.loops.loop, LB = R.loops.batasia;
  const STEP = 4.6; const xa = x0 + 6, xb = x0 + (nx - 2) * CELL, za = z0 + 6, zb = z0 + (nz - 2) * CELL;
  for (let z = za; z < zb; z += STEP) for (let x = xa; x < xb; x += STEP) { const r0 = rnd(), r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd();
    const px = x + (r0 - .5) * STEP * .9, pz = z + (r1 - .5) * STEP * .9; const o = G.cellAt(px, pz); const dm = Dm[o]; if (dm > 190 || dm < 4.2) continue;
    const p = A[In[o]], bm = p.bm; G.nAt(px, pz, nrm); if (nrm[1] < .62) continue; if (p.street && dm < 12) continue; if (p.station !== undefined && dm < 27) continue;
    if (Math.hypot(px - LB.x, pz - LB.z) < LB.r + 16 || Math.hypot(px - LA.x, pz - LA.z) < LA.r - 4) continue;
    /* where a photograph's camera stood, the ground in front of it is open: no tree in its view this side of the line */
    if (inLookView(px, pz)) continue;
    /* the first platform: nothing stands between the cover's eye (on a wide, an upright and a phone screen) and the train */
    { const cv = R._cover || (R._cover = (() => { const m = R.marks.njp, P = R.legs[0].pts, near = s => P.reduce((q, p) => (Math.abs(p.s - s) < Math.abs(q.s - s) ? p : q), P[0]), o = near(m.s + 10.5), n = near(m.s + 16.5);
        const l = Math.hypot(n.x - o.x, n.z - o.z), fx = (n.x - o.x) / l, fz = (n.z - o.z) / l, at2 = (side, fwd) => [o.x - fz * side + fx * fwd, o.z + fx * side + fz * fwd];
        return { o, eyes: [at2(33.6, 14), at2(28.6, 24.6), at2(23, 35)], train: [5, -3, -11, -19, -27].map(t => at2(0, t)) }; })());
      if (Math.hypot(px - cv.o.x, pz - cv.o.z) < 70) { let hit = false;
        for (const e of cv.eyes) for (const t of cv.train) { const ex = t[0] - e[0], ez = t[1] - e[1], tt = Math.min(1, Math.max(0, ((px - e[0]) * ex + (pz - e[1]) * ez) / (ex * ex + ez * ez))); if (Math.hypot(px - e[0] - ex * tt, pz - e[1] - ez * tt) < 4.6) hit = true; }
        if (hit) continue; } }
    { const ex = 56, ez = 60, tt = Math.min(1, Math.max(0, ((px - LB.x) * ex + (pz - LB.z) * ez) / (ex * ex + ez * ez))); if (Math.hypot(px - LB.x - ex * tt, pz - LB.z - ez * tt) < 24) continue; }      // and the view of it from the south-east      // the garden in the last loop, and the inside of the first, stay open
    const far = 1 - sm(90, 190, dm) * .75; const clump = fbm(px * .03 + 5, pz * .03, 2);
    const inTea = bm.tea * sm(.34, .52, fbm(px * .045, pz * .045) + bm.tea * .22) * sm(5, 13, dm);
    const dens = Q.trees * far;
    if (r2 < bm.sal * .62 * dens * (1 - inTea * .95) * sm(.28, .5, clump + .2)) { if (dm > 5.2) put('sal', px, pz, .8 + r3 * .55, r4); continue; }
    if (r2 < bm.cedar * .58 * dens * (1 - inTea * .9) * sm(.25, .5, clump + .22)) { const s = .7 + r3 * .7; if (dm > 5 && !(dm < 90 && inSight(px, pz, hAt(px, pz) + topOf('cedar') * s * 1.15, 3 * s))) put('cedar', px, pz, s, r4); continue; }
    if (inTea > .5 && r2 < .028 * dens) { const s = .8 + r3 * .5; if (!(dm < 90 && inSight(px, pz, hAt(px, pz) + topOf('shade') * s * 1.15, 3.4 * s))) put('shade', px, pz, s, r4); continue; }
    if (r2 < (bm.field * .016 + bm.town * .05) * dens) { if (dm > 6) put('round', px, pz, .8 + r3 * .6, r4); continue; }
  }
  // tea in rows, each a fixed step out from the line: the line follows the contour, so the rows do
  const ROWS = Math.round(16 * (Q.name === 'low' ? .5 : 1));
  for (const t of R.track) for (let i = 0; i < t.pts.length; i++) { const p = t.pts[i]; if (p.bm.tea < .25 || p.street || p.station !== undefined || p.stub) continue; const b = p.b * Math.PI / 180, rx = Math.cos(b), rz = Math.sin(b);
    for (const side of [-1, 1]) for (let k = 0; k < ROWS; k++) { const d = 5.0 + k * 1.42; const px = p.x + rx * side * d, pz = p.z + rz * side * d;
      const o = G.cellAt(px, pz); if (Dm[o] < d - 1.3 || Dm[o] < 4.4) continue; G.nAt(px, pz, nrm); if (nrm[1] < .7) continue;
      if (sm(.22, .42, p.bm.tea * sm(5, 13, d) * (.5 + fbm(px * .045, pz * .045))) < .5) continue;
      if (hsh(i * 3 + k, side + 5) < .035) continue;                    // a gap now and then, where a path crosses
      put('bush', px, pz, .92 + hsh(i, k * 7 + side) * .2, b + (hsh(i + 3, k) - .5) * .12); } }
  const M = new THREE.Matrix4(), col = new THREE.Color(); let treeCount = 0;
  const treeMat = treeMaterial(engine);
  for (const { kind, items } of lists.values()) { const m = new THREE.InstancedMesh(kinds[kind], kind === 'bush' ? prop : treeMat, items.length);
    items.forEach(([x, z, s, tint], i) => { const y = hAt(x, z) - .15; const bush = kind === 'bush'; const sy = bush ? s : s * (.9 + (tint % 1) * .25); M.copy(mat4(x, y, z, 0, bush ? -tint : tint * 6.283, 0, s, sy, s)); m.setMatrixAt(i, M);
      const h1 = hsh(x * 7 | 0, z * 7 | 0), h2 = hsh(z * 5 | 0, x * 3 | 0); const v = .78 + h1 * .40; col.setRGB(v * (.86 + h2 * .34), v, v * (.80 + (1 - h2) * .34)); m.setColorAt(i, col); });
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); if (kind !== 'bush') m.layers.enable(1); root.add(m); treeCount += items.length; }

  return { root, ground: G, hAt, tiles, prop, treeMat, treeCount, groundMat };
}
