// post.js: the lens. Takes the finished HDR frame with its depth and returns the picture: depth of field,
// bloom, tone curve, vignette and grain. Every pass reads only this frame, so a film frame is the same however it was reached.
import * as THREE from 'three';

const VS = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const DOWN = `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr, uKnee; varying vec2 vUv;
  void main() {
    vec2 o = uTexel;
    vec3 c = (texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb
            + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb) * 0.25;
    if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
    c = min(c, vec3(60.0));
    if (uThr > 0.0) { float b = max(c.r, max(c.g, c.b)); float s = clamp(b - uThr + uKnee, 0.0, 2.0 * uKnee); s = s * s / (4.0 * uKnee + 1e-4);
      c *= max(s, b - uThr) / max(b, 1e-4); }
    gl_FragColor = vec4(c, 1.0);
  }`;
const UP = `uniform sampler2D tLow, tHigh; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec2 o = uTexel; vec3 s = vec3(0.0);
    s += texture2D(tLow, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tLow, vUv + vec2(o.x, -o.y)).rgb
       + texture2D(tLow, vUv + vec2(-o.x, o.y)).rgb + texture2D(tLow, vUv + vec2(o.x, o.y)).rgb;
    s += 2.0 * (texture2D(tLow, vUv + vec2(0.0, -o.y)).rgb + texture2D(tLow, vUv + vec2(0.0, o.y)).rgb
       + texture2D(tLow, vUv + vec2(-o.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(o.x, 0.0)).rgb);
    s += 4.0 * texture2D(tLow, vUv).rgb;
    gl_FragColor = vec4(s / 16.0 + texture2D(tHigh, vUv).rgb, 1.0);
  }`;
// depth of field: a gather over a disc at half size, weighted so sharp things do not smear into soft ones
const COC = `uniform sampler2D tSrc, tDepth; uniform float uNear, uFar, uFocus, uAper, uMaxC; varying vec2 vUv;
  float viewZ(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
  void main() { float z = viewZ(texture2D(tDepth, vUv).r);
    float c = clamp(uAper * (z - uFocus) / max(z, 1e-3), -uMaxC, uMaxC);
    c = min(c, uMaxC * mix(1.0, 0.1, smoothstep(500.0, 1600.0, z)));
    /* one bad or blazing pixel must not be sprayed round a ring of dots */
    vec3 s = texture2D(tSrc, vUv).rgb; if (any(isnan(s)) || any(isinf(s))) s = vec3(0.0);
    gl_FragColor = vec4(clamp(s, vec3(0.0), vec3(10.0)), c); }`;
const BOKEH = `uniform sampler2D tCoc; uniform vec2 uTexel; uniform float uSeed; varying vec2 vUv;
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  void main() {
    vec4 c0 = texture2D(tCoc, vUv); float r0 = abs(c0.a);
    vec3 acc = c0.rgb; float wsum = 1.0; float rmax = r0;
    float phi = ign(gl_FragCoord.xy + uSeed) * 6.2831853;
    const float N = 40.0;
    for (float i = 0.0; i < N; i++) {
      float rr = sqrt((i + 0.5) / N); float th = i * 2.39996323 + phi;
      // look as far as the widest blur that could reach here
      vec2 o = vec2(cos(th), sin(th)) * rr;
      vec4 s = texture2D(tCoc, vUv + o * uTexel * 22.0);
      float rs = abs(s.a); float dist = rr * 22.0;
      // a sample covers this pixel if its own blur reaches it; a far sample cannot cover a nearer sharp pixel
      float w = smoothstep(dist - 1.0, dist + 1.0, rs);
      if (s.a > c0.a + 0.5) w *= smoothstep(dist - 1.0, dist + 1.0, r0);
      w *= 1.0 + 0.6 * smoothstep(0.75, 1.0, rr);            // a little weight to the rim, as a lens gives
      acc += s.rgb * w; wsum += w; rmax = max(rmax, rs * w);
    }
    gl_FragColor = vec4(acc / wsum, rmax);
  }`;
const FINAL = 'uniform float uPunch, uSat;\n' + THREE.ShaderChunk.tonemapping_pars_fragment.replace('uniform float toneMappingExposure;', 'const float toneMappingExposure = 1.0;')
  .replace('color = agxDefaultContrastApprox( color );', 'color = agxDefaultContrastApprox( color ); { float l0 = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = pow( max( color, vec3( 0.0 ) ), vec3( uPunch ) ); color = l0 + uSat * ( color - l0 ); color = max( color, vec3( 0.0 ) ); }') + `
  uniform sampler2D tSharp, tBokeh, tBloom;
  uniform float uBloom, uExposure, uGrain, uVig, uSeed, uDofOn, uCA, uAA;
  uniform vec3 uLift, uGain; uniform vec2 uRes; varying vec2 vUv;
  // whole-number hash: the old one, made of fractions, laid a weave over the picture
  float hash(vec2 p) { uvec2 x = uvec2(ivec2(p)); uvec2 q = 1103515245U * ((x >> 1U) ^ (x.yx)); uint n = 1103515245U * ((q.x) ^ (q.y >> 3U)); return float(n) * (1.0 / 4294967295.0); }
  /* edges smoothed where the picture is drawn without multisampling: neighbours are compared and blended along the edge, in a range squeezed so that a bright sky or a lamp does not swamp its neighbour, then let out again */
  vec3 sq(vec2 uv) { vec3 c = max(texture2D(tSharp, uv).rgb, vec3(0.0)); return c / (1.0 + max(c.r, max(c.g, c.b))); }
  float lum(vec3 c) { return sqrt(dot(c, vec3(0.299, 0.587, 0.114))); }
  vec3 smoothEdge(vec2 uv) {
    vec2 px = 1.0 / uRes; vec3 m = sq(uv); float lM = lum(m);
    float lNW = lum(sq(uv + vec2(-1.0, -1.0) * px)), lNE = lum(sq(uv + vec2(1.0, -1.0) * px)), lSW = lum(sq(uv + vec2(-1.0, 1.0) * px)), lSE = lum(sq(uv + vec2(1.0, 1.0) * px));
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE))); vec3 o = m;
    if (lMax - lMin > max(0.03, lMax * 0.1)) {
      vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
      float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
      dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), vec2(-8.0), vec2(8.0)) * px;
      vec3 a = 0.5 * (sq(uv + dir * (1.0 / 3.0 - 0.5)) + sq(uv + dir * (2.0 / 3.0 - 0.5)));
      vec3 b = a * 0.5 + 0.25 * (sq(uv - dir * 0.5) + sq(uv + dir * 0.5));
      float lB = lum(b); o = (lB < lMin || lB > lMax) ? a : b; }
    return o / max(1.0 - max(o.r, max(o.g, o.b)), 0.001); }
  vec3 pick(vec2 uv) {
    vec3 c = texture2D(tSharp, uv).rgb;
    if (uDofOn > 0.5) { vec4 b = texture2D(tBokeh, uv); c = mix(c, b.rgb, smoothstep(0.6, 3.0, b.a)); }
    return c;
  }
  void main() {
    vec2 q = vUv - 0.5; float r2 = dot(q, q);
    vec3 col = pick(vUv);
    if (uAA > 0.5) { vec3 s = smoothEdge(vUv); if (uDofOn > 0.5) { vec4 b = texture2D(tBokeh, vUv); s = mix(s, b.rgb, smoothstep(0.6, 3.0, b.a)); } col = s; }
    if (any(isnan(col)) || any(isinf(col))) col = vec3(0.02);
    if (uCA > 0.0) { col.r = pick(vUv + q * r2 * uCA).r; col.b = pick(vUv - q * r2 * uCA).b; }
    col += texture2D(tBloom, vUv).rgb * uBloom;
    col = AgXToneMapping(col * uExposure);
    col = col * uGain + uLift * (1.0 - col);
    vec2 v = q * vec2(1.0, 1.25); col *= 1.0 - uVig * dot(v, v) * 2.2;
    col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
    float g = hash(gl_FragCoord.xy + uSeed * vec2(17.0, 31.0)) + hash(gl_FragCoord.xy + uSeed * vec2(5.0, 71.0) + vec2(4099.0, 911.0)) - 1.0;
    col += g * uGrain * (0.6 + 0.8 * (1.0 - dot(col, vec3(0.333))));
    gl_FragColor = vec4(col, 1.0);
  }`;

export function makePost() {
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
  quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad);
  const qc = new THREE.Camera();
  const mat = (frag, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false });
  const U = (tex, num, extra = []) => Object.fromEntries(tex.map(k => [k, { value: null }]).concat(num.map(k => [k, { value: 0 }])).concat(extra));
  const down = mat(DOWN, U(['tSrc'], ['uThr'], [['uTexel', { value: new THREE.Vector2() }], ['uKnee', { value: 0.5 }]]));
  const up = mat(UP, U(['tLow', 'tHigh'], [], [['uTexel', { value: new THREE.Vector2() }]]));
  const coc = mat(COC, U(['tSrc', 'tDepth'], ['uNear', 'uFar', 'uFocus', 'uAper', 'uMaxC']));
  const bokeh = mat(BOKEH, U(['tCoc'], ['uSeed'], [['uTexel', { value: new THREE.Vector2() }]]));
  const fin = mat(FINAL, U(['tSharp', 'tBokeh', 'tBloom'], ['uBloom', 'uExposure', 'uGrain', 'uVig', 'uSeed', 'uDofOn', 'uPunch', 'uSat', 'uCA', 'uAA'],
    [['uLift', { value: new THREE.Vector3() }], ['uGain', { value: new THREE.Vector3(1, 1, 1) }], ['uRes', { value: new THREE.Vector2() }]]));

  const LV = 6;
  let W = 0, H = 0, cocRT = null, bokRT = null, b = [], u = [];
  const rt = (w, h, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: filter, magFilter: filter });
  function size(w, h) {
    if (w === W && h === H) return;
    W = w; H = h;
    [cocRT, bokRT, ...b, ...u].forEach(t => t?.dispose());
    cocRT = rt(w >> 1, h >> 1); bokRT = rt(w >> 1, h >> 1);
    b = Array.from({ length: LV }, (_, i) => rt(w >> (i + 1), h >> (i + 1)));
    u = Array.from({ length: LV }, (_, i) => rt(w >> (i + 1), h >> (i + 1)));
  }
  function pass(r, material, target) { quad.material = material; r.setRenderTarget(target); r.render(qs, qc); }

  // src: a render target holding the HDR frame and its depth texture.
  // p: { bloom, threshold, exposure, dof (0 off), focus (m), aperture, grain, vignette, seed, punch, sat, ca, lift, gain, out }
  function render(r, src, camera, w, h, p) {
    size(w, h);
    const dofOn = p.dof > 0 && p.aperture > 0;
    if (dofOn) {
      const c = coc.uniforms; c.tSrc.value = src.texture; c.tDepth.value = src.depthTexture; c.uNear.value = camera.near; c.uFar.value = camera.far;
      c.uFocus.value = p.focus; c.uAper.value = p.aperture * (h / 1080); c.uMaxC.value = 22;
      pass(r, coc, cocRT);
      bokeh.uniforms.tCoc.value = cocRT.texture; bokeh.uniforms.uTexel.value.set(1 / cocRT.width, 1 / cocRT.height); bokeh.uniforms.uSeed.value = p.seed % 64;
      pass(r, bokeh, bokRT);
    }
    down.uniforms.tSrc.value = src.texture; down.uniforms.uTexel.value.set(1 / w, 1 / h); down.uniforms.uThr.value = p.threshold; pass(r, down, b[0]);
    for (let i = 1; i < LV; i++) { down.uniforms.tSrc.value = b[i - 1].texture; down.uniforms.uTexel.value.set(1 / b[i - 1].width, 1 / b[i - 1].height); down.uniforms.uThr.value = 0; pass(r, down, b[i]); }
    let low = b[LV - 1];
    for (let i = LV - 2; i >= 0; i--) {
      up.uniforms.tLow.value = low.texture; up.uniforms.tHigh.value = b[i].texture; up.uniforms.uTexel.value.set(1 / low.width, 1 / low.height);
      pass(r, up, u[i]); low = u[i];
    }
    const f = fin.uniforms;
    f.tSharp.value = src.texture; f.tBokeh.value = bokRT.texture; f.tBloom.value = u[0].texture; f.uDofOn.value = dofOn ? 1 : 0;
    f.uBloom.value = p.bloom; f.uExposure.value = p.exposure; f.uGrain.value = p.grain; f.uVig.value = p.vignette; f.uSeed.value = p.seed % 89;
    f.uPunch.value = p.punch ?? 1.25; f.uSat.value = p.sat ?? 1.08; f.uCA.value = p.ca ?? 0; f.uAA.value = p.aa ?? 0; f.uRes.value.set(w, h);
    if (p.lift) f.uLift.value.copy(p.lift); if (p.gain) f.uGain.value.copy(p.gain);
    quad.material = fin;
    r.setRenderTarget(p.out || null);
    r.render(qs, qc);
  }
  return { render, pass, quad, qs, qc, VS };
}
