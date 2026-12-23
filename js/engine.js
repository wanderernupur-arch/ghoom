// engine.js: the drawing path. One sun with one shadow map that follows the train, sky light from above and ground light
// from below, mist that thickens with distance and pools below a deck, then the lens (post.js). Built lean from the start:
// no screen-space passes before the lens, a handful of shadow taps, and every material shares one set of uniforms.
import * as THREE from 'three';
import { makePost } from './post.js';

export const QUALITY = {
  high: { sh: 4096, taps: 12, msaa: 4, dofTaps: 40, trees: 1, shEvery: 1 },
  live: { sh: 2048, taps: 6, msaa: 0, aa: 1, dofTaps: 28, trees: 1, shEvery: 1 },
  low:  { sh: 1024, taps: 4, msaa: 0, dofTaps: 16, trees: .5, shEvery: 2 },
};

export const NOISE = /* glsl */`
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;

// vertex side: world position and normal, with or without instances
export const VERT = /* glsl */`
uniform float uTime;
varying vec3 vW; varying vec3 vN;
mat4 objM(){
  #ifdef USE_INSTANCING
    return modelMatrix * instanceMatrix;
  #else
    return modelMatrix;
  #endif
}
`;

// fragment side: the sun's shadow, the light, the mist
export const LIGHT = /* glsl */`
uniform vec3 uSunDir, uSunCol, uSkyCol, uGndCol, uFogCol, uFogSun;
uniform vec4 uFog;                 // x: haze per metre, y: how fast the deck thins with height, z: deck height, w: deck density
uniform float uFogD0;              // the mist starts this far from the eye, so what is near stays clear
uniform sampler2D tSh; uniform mat4 uShM; uniform vec3 uShInfo;   // texel in uv, bias, on
uniform float uTime;
uniform float uWet, uRain, uLamp, uFlash;   // how wet things are, how hard it rains, how far the lamps are up, lightning
varying vec3 vW; varying vec3 vN;
// drops landing on a wet flat surface: rings that open and fade
float ripples(vec2 p){ float s = 0.; for (int k = 0; k < 2; k++) { float fk = float(k); vec2 q = p * (1.15 - .4 * fk) + fk * 17.3; vec2 id = floor(q), f = fract(q) - .5; float h = hash21(id + fk * 3.1);
    float t = fract(uTime * (.85 + h * .5) + h * 7.); vec2 c = (vec2(hash21(id + 1.7), hash21(id + 9.2)) - .5) * .45; float r = length(f - c);
    s += smoothstep(.045, 0., abs(r - t * .36)) * (1. - t) * (1. - t); } return s; }
vec3 envCol(vec3 R){ return mix(uGndCol * 1.4, uSkyCol * 1.5 + uFogCol * mix(.6, .22, uRain), smoothstep(-.2, .5, R.y)); }
float sunShadow(vec3 wp, vec3 N){
  if (uShInfo.z < .5) return 1.;
  vec4 sc = uShM * vec4(wp + N * .16, 1.); vec3 s = sc.xyz * .5 + .5;
  vec2 e = abs(s.xy - .5); float edge = smoothstep(.5, .45, max(e.x, e.y));
  if (edge <= 0. || s.z > 1.) return 1.;
  float phi = ign(gl_FragCoord.xy) * 6.2831853; float lit = 0.;
  for (int i = 0; i < SH_TAPS; i++) { float r = sqrt((float(i) + .5) / float(SH_TAPS)); float th = float(i) * 2.39996323 + phi;
    float z = texture2D(tSh, s.xy + vec2(cos(th), sin(th)) * r * uShInfo.x * 2.4).r; lit += step(s.z - uShInfo.y, z); }
  return mix(1., lit / float(SH_TAPS), edge);
}
float fogAmt(vec3 wp){
  vec3 v = wp - cameraPosition; float d = max(length(v) - uFogD0, 0.);
  float a = uFog.y; float y0 = clamp(a * (cameraPosition.y - uFog.z), -3., 30.), y1 = clamp(a * (wp.y - uFog.z), -3., 30.);
  float dy = y1 - y0; float integ = abs(dy) > .002 ? (exp(-y0) - exp(-y1)) / dy : exp(-y0);
  return 1. - exp(-(d * uFog.x + uFog.w * d * integ));
}
vec3 fogCol(vec3 wp){ vec3 v = normalize(wp - cameraPosition); return mix(uFogCol, uFogSun, pow(max(dot(v, uSunDir), 0.), 6.)); }
vec3 sunAmb(vec3 alb, vec3 N, float ao, float sh){
  float nl = max(dot(N, uSunDir), 0.);
  vec3 amb = (mix(uGndCol, uSkyCol, N.y * .5 + .5) + uFlash * vec3(1.5, 1.7, 2.2)) * ao;
  return alb * (uSunCol * nl * sh + amb);
}
vec3 finish(vec3 c, vec3 wp){ return mix(c, fogCol(wp), fogAmt(wp)); }
`;

export function createEngine({ canvas, quality = 'live' }) {
  const Q = { ...QUALITY[quality], name: quality };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.autoClear = true; renderer.setPixelRatio(1);
  const gl = renderer.getContext();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 5600);
  const post = makePost();

  // one set of uniforms for every material
  const U = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-.50, .60, .62).normalize() }, uSunCol: { value: new THREE.Color(3.9, 3.15, 2.2) },
    uSkyCol: { value: new THREE.Color(.50, .68, 1.02) }, uGndCol: { value: new THREE.Color(.34, .30, .18) },
    uAim: { value: new THREE.Vector3(0, -999, 0) }, uAim2: { value: new THREE.Vector3(0, -999, 0) }, uClear: { value: 0 },
    uFogCol: { value: new THREE.Color(8.2, 7.84, 5.3) }, uFogSun: { value: new THREE.Color(9.4, 8.9, 6.0) }, uFogD0: { value: 50 },
    uFog: { value: new THREE.Vector4(.0016, .05, -30, .004) },
    uWet: { value: 0 }, uRain: { value: 0 }, uLamp: { value: 0 }, uFlash: { value: 0 }, uResY: { value: 1000 },
    tSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uShInfo: { value: new THREE.Vector3(1 / Q.sh, .0016, 1) },
  };
  const defines = () => ({ SH_TAPS: Q.taps });
  function material({ vertex, fragment, uniforms = {}, ...opts }) {
    return new THREE.ShaderMaterial({ vertexShader: VERT + vertex, fragmentShader: NOISE + LIGHT + fragment, uniforms: { ...U, ...uniforms }, defines: defines(), ...opts });
  }

  // shadow: an orthographic box round the focus, snapped to its own texels so edges do not crawl
  const SH_HALF = 120;
  const shCam = new THREE.OrthographicCamera(-SH_HALF, SH_HALF, SH_HALF, -SH_HALF, 10, 760); shCam.layers.set(1);
  const shRT = new THREE.WebGLRenderTarget(Q.sh, Q.sh, { depthTexture: new THREE.DepthTexture(Q.sh, Q.sh, THREE.UnsignedIntType), depthBuffer: true });
  shRT.texture.minFilter = shRT.texture.magFilter = THREE.NearestFilter; shRT.depthTexture.minFilter = shRT.depthTexture.magFilter = THREE.NearestFilter;
  U.tSh.value = shRT.depthTexture;
  const depthMat = new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide,
    /* whatever thins away in the eye's line of sight still stands where it stood, and keeps its shadow */
    vertexShader: VERT + 'void main(){ vec4 wp = objM() * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', uniforms: { uTime: U.uTime } });
  const shFocus = new THREE.Vector3(), tmp = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  let shFrame = 0;
  function renderShadow(focus) {
    if (shFrame++ % Q.shEvery) return;
    const L = U.uSunDir.value;
    shCam.position.copy(focus).addScaledVector(L, 380); shCam.up.set(0, 1, 0); shCam.lookAt(focus); shCam.updateMatrixWorld();
    // snap: move the camera so the focus sits on a whole texel in the light's own plane
    right.setFromMatrixColumn(shCam.matrixWorld, 0); up.setFromMatrixColumn(shCam.matrixWorld, 1);
    const tex = 2 * SH_HALF / Q.sh; const fx = focus.dot(right), fy = focus.dot(up);
    shCam.position.addScaledVector(right, Math.round(fx / tex) * tex - fx).addScaledVector(up, Math.round(fy / tex) * tex - fy);
    shCam.updateMatrixWorld(); shCam.matrixWorldInverse.copy(shCam.matrixWorld).invert(); shCam.updateProjectionMatrix();
    U.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse);
    const prev = scene.overrideMaterial; scene.overrideMaterial = depthMat;
    renderer.setRenderTarget(shRT); renderer.clear(); renderer.render(scene, shCam);
    scene.overrideMaterial = prev;
  }

  let W = 0, H = 0, FOOT = -1, sceneRT = null;
  // foot: rows at the bottom that something on the page covers. The lens is aimed at the middle of what is left, and the foot is drawn as more ground.
  function setSize(w, h, foot = 0) {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); foot = Math.max(0, Math.min(Math.floor(h * .55), Math.round(foot))); if (w === W && h === H && foot === FOOT) return;
    if (w !== W || h !== H) { renderer.setSize(w, h, false);
      sceneRT?.dispose();
      sceneRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); }
    W = w; H = h; FOOT = foot;
    if (foot > 0) camera.setViewOffset(w, h - foot, 0, 0, w, h); else { camera.clearViewOffset(); camera.aspect = w / h; }
    camera.updateProjectionMatrix(); U.uResY.value = h;
  }
  const lens = { bloom: .04, threshold: 3.2, exposure: .5, dof: 1, focus: 60, aperture: 15, grain: .016, vignette: .08, seed: 0, punch: 1.22, sat: 1.18, ca: 0, aa: Q.aa || 0 };
  function render(focus, t) {
    U.uTime.value = t; lens.seed = Math.floor(t * 60);
    renderShadow(focus);
    renderer.setRenderTarget(sceneRT); renderer.setClearColor(U.uFogCol.value, 1); renderer.clear(); renderer.render(scene, camera);
    post.render(renderer, sceneRT, camera, W, H, lens);
  }
  return { THREE, renderer, gl, scene, camera, U, Q, material, setSize, render, lens, size: () => [W, H], shRT };
}

// ---- small geometry kit: merge primitives into one buffer with a colour, a finish and a sway weight on every vertex
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.w = []; this.o = []; }
  // geom: any three geometry. M: Matrix4 or null. col: [r,g,b] linear, or a function of the local position. fin: 0 matt, 1 paint, 2 brass, 3 lamp, 4 glass
  add(geom, M, col, fin = 0, sway = 0) {
    const g = geom.index ? geom.toNonIndexed() : geom; const P = g.attributes.position, N = g.attributes.normal; const v = new THREE.Vector3(), nn = new THREE.Vector3();
    const nm = M ? new THREE.Matrix3().getNormalMatrix(M) : null;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const c = typeof col === 'function' ? col(v) : col; const sw = typeof sway === 'function' ? sway(v) : sway;
      this.o.push(v.x, v.y, v.z);
      if (M) v.applyMatrix4(M); nn.fromBufferAttribute(N, i); if (nm) nn.applyMatrix3(nm).normalize();
      this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z); this.c.push(c[0], c[1], c[2]); this.m.push(fin); this.w.push(sw);
    }
    if (g !== geom) g.dispose(); return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aFin', new THREE.Float32BufferAttribute(this.m, 1)); g.setAttribute('aSw', new THREE.Float32BufferAttribute(this.w, 1));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
export const mat4 = (px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
export const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };   // sRGB hex to linear

// the material most solid things wear: vertex colour times instance colour, a finish, a little sway for leaves
export function propMaterial(engine, opts = {}) {
  return engine.material({
    vertex: /* glsl */`
      attribute vec3 aCol; attribute float aFin, aSw, aWide, aTall; varying vec3 vCol; varying float vFin; varying float vRnd;
      #ifdef STEP_ASIDE
        uniform vec3 uAim; uniform vec3 uAim2; varying float vKeep;
        /* 1 where a thing is clear of the line from the eye to a, in plan, or stands wholly under it; 0 where it stands in it */
        float sightK(vec3 o, vec3 a, float wide, float tall){ vec2 e = cameraPosition.xz, ab = a.xz - e; float tt = clamp(dot(o.xz - e, ab) / max(dot(ab, ab), 1e-3), 0., .86);
          float d = length(o.xz - (e + ab * tt)), over = mix(cameraPosition.y, a.y, tt) - o.y;
          /* it goes over a long run, and sooner near the eye, where it stands large in the picture */
          return max(smoothstep(3. + wide, 10.5 + wide * 1.5 + (1. - tt) * 6., d), smoothstep(tall * .95, tall * 1.3 + 1.5, over)); }
      #endif
      void main(){
        mat4 M = objM(); vec3 lp = position;
        #ifdef STEP_ASIDE
          // a tree or a house that stands on the eye, or between the eye and the train, thins away where it stands: it does not sink
          vec3 o = M[3].xyz; float wide = max(.5 * max(length(M[0].xyz), length(M[2].xyz)), aWide), tall = (aTall > 0. ? aTall : 12.) * length(M[1].xyz);
          vKeep = min(sightK(o, uAim, wide, tall), sightK(o, uAim2, wide, tall));
        #endif
        vec4 wp = M * vec4(lp, 1.);
        #ifdef USE_INSTANCING
          float ph = dot(instanceMatrix[3].xz, vec2(.37, .51));
        #else
          float ph = 0.;
        #endif
        /* a window keeps its own number in the sway slot, and does not sway */
        float sw = aFin > 5.5 && aFin < 6.5 ? 0. : aSw; vRnd = aSw;
        wp.x += sw * sin(uTime * 1.3 + ph + wp.y * .3) * .10; wp.z += sw * cos(uTime * 1.1 + ph * 1.3) * .08;
        vW = wp.xyz; vN = normalize(mat3(M) * normal); vCol = aCol; vFin = aFin;
        #ifdef USE_INSTANCING_COLOR
          vCol *= instanceColor;
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragment: /* glsl */`
      varying vec3 vCol; varying float vFin; varying float vRnd;
      #ifdef STEP_ASIDE
        varying float vKeep;
      #endif
      void main(){
        #ifdef STEP_ASIDE
          /* thinned through a fine screen, the same for every part of the thing, so it goes and comes back whole */
          if (vKeep < .995) { float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
            if (vKeep <= n * .98 + .012) discard; }
        #endif
        vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        int f = int(vFin + .5);
        vec3 alb = vCol, glow = vec3(0.); float gloss = 0., shin = 60., metal = 0., porous = 1., lit = 1.;
        // along a wall and up it, with no need of a map
        vec3 T = normalize(cross(vec3(0., 1., 0.), N) + vec3(1e-4, 0., 0.)); float u = dot(vW, T), v = vW.y;
        float fine = smoothstep(.5, .12, max(fwidth(u), fwidth(v)));
        if (f == 1) { gloss = .55; shin = 70.; porous = 0.; }
        else if (f == 2) { gloss = 1.; shin = 38.; metal = 1.; porous = 0.; }
        else if (f == 3) { glow = vCol * 6.; lit = 0.; }
        else if (f == 4) { gloss = .9; shin = 38.; porous = 0.; }
        else if (f == 5) { alb *= .72 + .5 * hash21(floor(vW.xz * 11.) + floor(vW.y * 9.)); }
        else if (f == 6) {                                                              // a window: glass by day, a lit room when the lamps are up
          gloss = .9; shin = 38.; porous = 0.; float on = step(1. - uLamp * .8, vRnd);
          glow = mix(vec3(1., .56, .22), vec3(1., .8, .52), fract(vRnd * 7.3)) * (2.6 + 2.6 * fract(vRnd * 3.1)) * on; }
        else if (f == 7) {                                                              // tin sheet: ribbed down the slope, lapped, rusting
          vec3 dn = vec3(0., -1., 0.) + N * N.y; float dl = length(dn); vec3 hz = dl > .05 ? cross(N, dn / dl) : vec3(1., 0., 0.); float dsl = dl > .05 ? dot(vW, dn / dl) : vW.z;
          float cu = dot(vW, hz) * 21.; float k = smoothstep(2.4, .8, fwidth(cu));
          alb *= 1. - .2 * k * (.5 - .5 * sin(cu)); N = normalize(N + hz * cos(cu) * .45 * k);
          float rust = smoothstep(.52, .86, fbm(vec2(cu * .03, dsl * .32) + 3.)); alb = mix(alb, vec3(.2, .095, .045), rust * .5);
          alb *= .88 + .12 * smoothstep(.0, .08, fract(dsl * .6));
          alb *= 1. - .24 * smoothstep(.46, .8, fbm(vec2(cu * .22, dsl * .05) + 9.)); gloss = .3; shin = 22.; porous = .3; }
        else if (f == 8) {                                                              // plaster: uneven, and streaked where the rain runs down it
          alb *= .87 + .24 * fbm(vec2(u, v) * .9); alb *= 1. - .2 * smoothstep(.5, .82, fbm(vec2(u * 2.8, v * .2 + 5.))) * fine; }
        else if (f == 9) {                                                              // dressed stone
          vec2 sc = N.y > .7 ? vW.xz * 1.1 : vec2(u * 1.25 + hash21(vec2(floor(v * 2.1), 1.)) * .7, v * 2.1); vec2 fc = fract(sc);
          float mort = smoothstep(0., .08, fc.x) * smoothstep(1., .92, fc.x) * smoothstep(0., .1, fc.y) * smoothstep(1., .9, fc.y);
          alb *= mix(1., mix(.56, 1., mort) * (.8 + .4 * hash21(floor(sc))), fine); }
        else if (f == 10) {                                                             // boards
          float bd = v * 3.3; alb *= mix(1., (.72 + .28 * smoothstep(0., .2, fract(bd))) * (.9 + .2 * hash21(vec2(floor(bd), 3.))), fine); alb *= .92 + .14 * vn(vec2(u * 9., v * 1.3)); porous = .6; }
        else if (f == 11) { alb *= .84 + .3 * fbm(vW.xz * .7); }                        // concrete and tarmac
        else if (f == 12) { glow = vCol * mix(.5, 7., uLamp); lit = 0.; }               // a lamp that comes up with the dark
        if (f == 0 && vRnd > .05) { alb *= .78 + .44 * vn(vW.xz * 2.6 + vW.y * 1.9) * (.6 + .4 * vn(vW.zy * 9.));
          /* near the eye a canopy breaks into leaves: dark between the sprays, and a torn edge against what is behind */
          float nearK = smoothstep(150., 60., dist); float spray = vn(vW.xy * 3.3 + vW.z * 2.1) * .6 + vn(vW.zy * 5.7 - vW.x * 1.9) * .4;
          float rim = 1. - abs(dot(N, V)); if (spray < (rim - .46) * 1.8 * nearK) discard;
          /* a conifer's sprays are finer and closer in tone than a broadleaf's */
          float conif = step(.3, vRnd) * step(vRnd, .8); float sp2 = mix(spray, vn(vW.xy * vec2(9., 4.) + vW.z * 6.) * .55 + vn(vW.zy * vec2(11., 5.) - vW.x * 4.) * .45, conif);
          alb *= mix(1., mix(mix(.5, .74, conif), mix(1.15, 1.1, conif), smoothstep(.22, .62, sp2)), nearK);
          float lf = vn(vW.xy * 13. + vW.z * 7.) * vn(vW.zy * 17. - vW.x * 5.); alb *= 1. + smoothstep(90., 28., dist) * (1.1 * lf - .26); }
        float flat_ = smoothstep(.9, .985, N.y);
        float pud = f == 11 ? smoothstep(.56, .7, fbm(vW.xz * .27 + 3.)) * uWet * flat_ : 0.;
        float sh = sunShadow(vW, N);
        alb *= 1. - (f == 11 ? .56 : .36) * uWet * porous;
        // leaves and cloth let a little sun through from behind
        float wrap = f == 0 ? .25 : 0.;
        float nl = max((dot(N, uSunDir) + wrap) / (1. + wrap), 0.);
        vec3 amb = mix(uGndCol, uSkyCol, N.y * .5 + .5) + uFlash * vec3(1.5, 1.7, 2.2);
        vec3 c = alb * (uSunCol * nl * sh + amb);
        // rain leaves a sheen on whatever faces the sky
        gloss = max(gloss, uWet * (f == 0 ? .22 : .5) * smoothstep(-.3, .5, N.y)); gloss = mix(gloss, 1., pud);
        if (gloss > 0.) {
          vec3 Np = normalize(mix(N, vec3(0., 1., 0.), pud));
          vec3 Hh = normalize(uSunDir + V); float sp = pow(max(dot(Np, Hh), 0.), shin) * sh;
          float fr = pow(1. - max(dot(Np, V), 0.), 4.);
          vec3 env = envCol(reflect(-V, Np));
          vec3 tint = metal > .5 ? alb * 2.2 : vec3(1.);
          c = mix(c, env * tint, (.05 + .5 * fr + .22 * pud) * gloss * (metal > .5 ? 1.6 : 1.));
          c += uSunCol * sp * gloss * tint * .6;
        }
        if (uRain > .01 && flat_ > .01 && (f == 11 || f == 9)) c += envCol(vec3(0., 1., 0.)) * ripples(vW.xz) * uRain * flat_ * (.12 + .5 * pud) * smoothstep(110., 25., dist);
        c = c * lit + glow;
        gl_FragColor = vec4(finish(c, vW), 1.);
      }`,
    ...opts });
}
export function treeMaterial(engine) { const m = propMaterial(engine); m.defines = { ...m.defines, STEP_ASIDE: 1 }; return m; }
