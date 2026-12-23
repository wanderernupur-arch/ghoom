// steam.js: the exhaust. Soft puffs that leave the chimney on each beat of the engine, rise, spread and thin; a jet from the
// whistle while it sounds; a wisp when she stands.
import * as THREE from 'three';

export function buildSteam(engine, max = 220) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), aQ = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);   // xyz size | alpha seed
  aP.setUsage(THREE.DynamicDrawUsage); aQ.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', aP); g.setAttribute('aQ', aQ); g.instanceCount = 0;
  const mat = engine.material({ transparent: true, depthWrite: false,
    vertex: `attribute vec4 aP; attribute vec2 aQ; varying vec2 vUv; varying vec2 vQ;
      void main(){ vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = aP.xyz + (r * position.x + u * position.y) * aP.w; vW = wp; vN = u; vUv = position.xy; vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
    fragment: `varying vec2 vUv; varying vec2 vQ;
      void main(){ float r = length(vUv); if (r > 1.) discard; float n = vn(vUv * 2.3 + vQ.y * 37.) * .6 + vn(vUv * 5.1 - vQ.y * 11.) * .4;
        float a = smoothstep(1., .25, r + (n - .5) * .7) * vQ.x; if (a < .004) discard;
        // lit from above: bright where the puff faces the sun, cool and darker underneath
        float up = clamp(vUv.y * .5 + .5 + dot(vUv, uSunDir.xy) * .25, 0., 1.);
        vec3 c = mix(uSkyCol * 2.6 + uFogCol * .12, uSunCol * 1.9 + uFogCol * .2, up);
        gl_FragColor = vec4(finish(c, vW), a); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 5; engine.scene.add(mesh);
  const P = []; let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  function puff(pos, vel, size, life, alpha = .8, grow = 2.6) { if (P.length >= max) P.shift(); P.push({ x: pos.x, y: pos.y, z: pos.z, vx: vel.x + (rnd() - .5) * .5, vy: vel.y + rnd() * .5, vz: vel.z + (rnd() - .5) * .5, s: size * (.8 + rnd() * .4), life: life * (.8 + rnd() * .4), age: 0, a: alpha, grow, sd: rnd() }); }
  const wind = new THREE.Vector3(.5, 0, .25);
  function step(dt) {
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.age += dt; if (p.age > p.life) { P.splice(i, 1); continue; }
      const k = Math.exp(-dt * 1.4); p.vx = p.vx * k + wind.x * (1 - k); p.vz = p.vz * k + wind.z * (1 - k); p.vy = p.vy * Math.exp(-dt * .9) + .35 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], u = p.age / p.life; aP.setXYZW(i, p.x, p.y, p.z, p.s * (1 + p.grow * Math.sqrt(u))); aQ.setXY(i, p.a * Math.min(1, u * 9) * Math.pow(1 - u, 1.4), p.sd); }
    aP.needsUpdate = true; aQ.needsUpdate = true; g.instanceCount = n;
  }
  return { mesh, puff, step, count: () => P.length, clear: () => { P.length = 0; } };
}
