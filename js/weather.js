// weather.js: rain. Streaks that fall round the eye, a sky that closes over, light that goes grey, lamps that come up,
// ground that darkens and shines, and now and then lightning. One number runs it all: how hard it is raining, 0 to 1.
import * as THREE from 'three';

export function createWeather(engine, { count = 14000, calm = false } = {}) {
  const U = engine.U, L = engine.lens;
  const S = { rain: 0, wet: 0, lamp: 0, flash: 0, mode: 'auto', next: 9, bolt: 9 };
  let dry = null;
  const wet = { sun: new THREE.Color(.62, .68, .8), sky: new THREE.Color(.56, .64, .8), gnd: new THREE.Color(.2, .2, .19), fog: new THREE.Color(1.75, 2.02, 2.42), fogSun: new THREE.Color(2.1, 2.35, 2.7) };
  let seedN = 12345; const rnd = () => { seedN = (seedN * 1664525 + 1013904223) >>> 0; return seedN / 4294967296; };
  const N = count; const seed = new Float32Array(N * 18), corner = new Float32Array(N * 12); const C = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
  for (let i = 0; i < N; i++) { const a = Math.random(), b = Math.random(), c = Math.random(); for (let k = 0; k < 6; k++) { seed.set([a, b, c], (i * 6 + k) * 3); corner.set(C[k], (i * 6 + k) * 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3)); geo.setAttribute('aC', new THREE.BufferAttribute(corner, 2));
  const mat = engine.material({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uMid: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(2.4, .9) } },
    vertex: `attribute vec2 aC; uniform vec3 uMid; uniform vec2 uWind; uniform float uRain; varying float vA;
      void main(){ const vec3 B = vec3(58., 38., 58.);
        float sp = 15. + position.y * 8.; vec3 vel = vec3(uWind.x, -sp, uWind.y);
        vec3 p = position * B + vel * uTime; p = mod(p - uMid, B) - B * .5 + uMid;
        vec3 dir = normalize(vel); float len = .5 + position.x * .7;
        vec3 q = p - dir * len * aC.y;
        float dist = length(cameraPosition - q); vec3 side = normalize(cross(dir, cameraPosition - q));
        q += side * aC.x * max(.003, dist * .0003);
        vW = q; vN = vec3(0., 1., 0.);
        vA = step(position.z, uRain) * smoothstep(5., 18., dist) * (.55 + .45 * position.x);
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
    fragment: `varying float vA; void main(){ if (vA < .01) discard; float f = fogAmt(vW); vec3 c = mix(uSkyCol * 2.4 + uFogCol * .4, fogCol(vW), f * .7); gl_FragColor = vec4(c, vA * .17 * (1. - f * .75)); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; engine.scene.add(mesh);
  const dir = new THREE.Vector3();
  // o: { want: how hard the stretch of line says it should rain, snap: no easing, thunder: called with the seconds until it is heard }
  function update(dt, o) {
    if (!dry) dry = { sun: U.uSunCol.value.clone(), sky: U.uSkyCol.value.clone(), gnd: U.uGndCol.value.clone(), fog: U.uFogCol.value.clone(), fogSun: U.uFogSun.value.clone(), exposure: L.exposure, sat: L.sat, bloom: L.bloom, threshold: L.threshold };
    const target = S.mode === 'rain' ? 1 : S.mode === 'dry' ? 0 : o.want; const ease = r => o.snap ? 1 : 1 - Math.exp(-dt * r);
    S.rain += (target - S.rain) * ease(o.quick ? 2.2 : .5); if (Math.abs(target - S.rain) < .003) S.rain = target;
    const wT = Math.min(1, S.rain * 1.7); S.wet += (wT - S.wet) * ease(wT > S.wet ? .55 : .1);
    S.lamp += (Math.min(1, S.rain * 1.5) - S.lamp) * ease(.9);
    if (S.rain > .7 && !calm && !o.snap) { S.next -= dt; if (S.next <= 0) { S.next = 15 + rnd() * 24; S.bolt = 0; if (o.thunder) o.thunder(.6 + rnd() * 1.8); } }
    S.bolt += dt; const b = S.bolt; S.flash = b < 1 ? Math.max(Math.exp(-b * 15), b > .17 ? .7 * Math.exp(-(b - .17) * 11) : 0) * .5 : 0;
    const k = S.rain;
    U.uSunCol.value.copy(dry.sun).lerp(wet.sun, k); U.uSkyCol.value.copy(dry.sky).lerp(wet.sky, k); U.uGndCol.value.copy(dry.gnd).lerp(wet.gnd, k);
    U.uFogCol.value.copy(dry.fog).lerp(wet.fog, k); U.uFogSun.value.copy(dry.fogSun).lerp(wet.fogSun, k);
    U.uRain.value = k; U.uWet.value = S.wet; U.uLamp.value = S.lamp; U.uFlash.value = S.flash;
    L.exposure = dry.exposure * (1 + .34 * k); L.sat = dry.sat + (1.02 - dry.sat) * k; L.bloom = dry.bloom + .1 * S.lamp; L.threshold = dry.threshold - 1.1 * S.lamp;
    mesh.visible = k > .01; if (mesh.visible) { engine.camera.getWorldDirection(dir); mat.uniforms.uMid.value.copy(engine.camera.position).addScaledVector(dir, 27); }
    return S;
  }
  return { S, update, mesh, set(mode) { S.mode = mode; }, cycle() { S.mode = S.mode === 'auto' ? 'rain' : S.mode === 'rain' ? 'dry' : 'auto'; return S.mode; } };
}
