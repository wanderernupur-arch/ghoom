// train.js: one small saddle-tank engine and two coaches, built from boxes and cylinders, set on the track by their axles.
// Local axes of a vehicle: z towards its front, y up, origin on the rail top at its middle.
import * as THREE from 'three';
import { Builder, mat4, lin, propMaterial } from './engine.js';
import { buildGlow } from './detail.js';
import { at, TRAIN_LEN, WHEEL_R } from './route.js';

export { WHEEL_R };
export const RAIL_TOP = .25;
const HP = Math.PI / 2;
const zc = (r1, r2, len, seg = 14) => new THREE.CylinderGeometry(r1, r2, len, seg);     // made upright; turn with rx = HP to lie along z
export const LIVERY = { blue: '#1f5fb4', blueDark: '#17488c', black: '#17181b', red: '#b5271f', brass: '#c9a13a', steel: '#8f8f8c', roof: '#2b2c2f', coal: '#0b0b0d', cream: '#e9dfc0', coachRoof: '#c4c2b8', glass: '#0f1a22' };

function engineBody(L) {
  const b = new Builder(); const blue = lin(L.blue), blueD = lin(L.blueDark), black = lin(L.black), red = lin(L.red), brass = lin(L.brass), steel = lin(L.steel);
  b.add(new THREE.BoxGeometry(1.9, .1, 5.5), mat4(0, .78, 0), black, 1);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(.06, .34, 5.2), mat4(s * .93, .58, 0), blueD, 1);
  for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(1.95, .36, .14), mat4(0, .6, s * 2.82), red, 1); b.add(new THREE.BoxGeometry(.26, .2, .34), mat4(0, .55, s * 3.0), black, 1); }
  for (const s of [-1, 1]) { b.add(zc(.21, .21, .66, 12), mat4(s * .78, .5, 1.95, HP), black, 1); b.add(zc(.215, .215, .05, 12), mat4(s * .78, .5, 2.29, HP), steel, 2); }
  b.add(zc(.5, .5, 3.2, 18), mat4(0, 1.5, .55, HP), blue, 1);                                       // the boiler
  for (const z of [-.7, 2.0]) b.add(zc(.512, .512, .045, 18), mat4(0, 1.5, z, HP), brass, 2);
  b.add(new THREE.BoxGeometry(1.44, .62, 2.0), mat4(0, 1.62, .75), blue, 1);                         // the saddle tank, with a round back
  b.add(zc(.72, .72, 2.0, 18), mat4(0, 1.9, .75, HP, 0, 0, 1, 1, .6), blue, 1);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(.02, .15, .7), mat4(s * .73, 1.7, .75), brass, 2);
  b.add(zc(.13, .13, .05, 12), mat4(0, 2.35, 1.45), brass, 2);
  b.add(zc(.54, .54, .64, 18), mat4(0, 1.5, 2.36, HP), black, 1);                                    // the smokebox and its door
  b.add(zc(.44, .5, .07, 18), mat4(0, 1.5, 2.71, HP), lin('#22242a'), 1);
  for (const y of [1.38, 1.62]) b.add(new THREE.BoxGeometry(.78, .035, .02), mat4(-.06, y, 2.755), steel, 2);
  b.add(zc(.035, .035, .07, 8), mat4(0, 1.5, 2.78, HP), brass, 2);
  b.add(new THREE.BoxGeometry(.74, .5, .62), mat4(0, 1.02, 2.3), black, 1);
  b.add(zc(.15, .19, .98, 14), mat4(0, 2.5, 2.36), black, 1); b.add(zc(.2, .17, .07, 14), mat4(0, 2.99, 2.36), black, 1);   // the chimney
  b.add(zc(.17, .17, .24, 14), mat4(0, 2.18, 2.86, HP), black, 1); b.add(zc(.14, .14, .02, 14), mat4(0, 2.18, 2.985, HP), [1.0, .85, .5], 3);   // the lamp
  b.add(new THREE.BoxGeometry(.05, .2, .3), mat4(0, 2.0, 2.8), black, 1);
  b.add(new THREE.SphereGeometry(.27, 14, 10), mat4(0, 2.5, .95), brass, 2); b.add(zc(.25, .27, .24, 14), mat4(0, 2.38, .95), brass, 2);     // the dome
  b.add(zc(.045, .045, .34, 8), mat4(.22, 2.46, .1), brass, 2); b.add(zc(.045, .045, .34, 8), mat4(-.22, 2.46, .1), brass, 2);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(.3, .32, .42), mat4(s * .72, 1.0, 1.4), blue, 1);
  b.add(new THREE.BoxGeometry(1.34, .42, .72), mat4(0, 2.12, -.58), blueD, 1);                       // the coal, in front of the cab
  const R = (i) => (Math.sin(i * 127.1) * 43758.5453) % 1;
  for (let i = 0; i < 16; i++) b.add(new THREE.IcosahedronGeometry(.13 + Math.abs(R(i)) * .07, 0), mat4(-.5 + (i % 4) * .33 + R(i + 9) * .06, 2.36 + Math.abs(R(i + 3)) * .06, -.82 + Math.floor(i / 4) * .17, i, i * 2, 0), lin(L.coal), 1);
  // the cab: a front sheet with two round glasses, half-height sides, four posts and a roof
  b.add(new THREE.BoxGeometry(1.86, 1.92, .06), mat4(0, 1.79, -.98), blue, 1);
  for (const s of [-1, 1]) { b.add(zc(.17, .17, .08, 14), mat4(s * .5, 2.32, -.98, HP), lin(L.glass), 4); b.add(new THREE.TorusGeometry(.18, .025, 6, 16), mat4(s * .5, 2.32, -.945), brass, 2); }
  for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(.06, .86, 1.72), mat4(s * .9, 1.26, -1.85), blue, 1); b.add(new THREE.BoxGeometry(.02, .24, .5), mat4(s * .935, 1.36, -1.85), brass, 2);
    b.add(new THREE.BoxGeometry(.06, 1.08, .08), mat4(s * .9, 2.2, -2.67), blue, 1); b.add(new THREE.BoxGeometry(.3, .04, .26), mat4(s * .96, .45, -1.2), black, 1); }
  b.add(new THREE.BoxGeometry(1.86, .86, .06), mat4(0, 1.26, -2.7), blue, 1);
  b.add(new THREE.BoxGeometry(2.04, .07, 2.14), mat4(0, 2.78, -1.84), lin(L.roof), 1); b.add(zc(1.02, 1.02, 2.14, 14), mat4(0, 2.76, -1.84, HP, 0, 0, 1, 1, .12), lin(L.roof), 1);
  b.add(zc(.34, .34, .05, 12), mat4(0, 1.22, -1.02, HP), [1.0, .42, .10], 3);                         // the fire, seen through the cab
  b.add(zc(.035, .035, .26, 8), mat4(-.3, 2.94, -1.1), brass, 2);                                     // the whistle
  for (const s of [-1, 1]) b.add(zc(.02, .02, 2.3, 6), mat4(s * .76, 2.06, .75, HP), steel, 2);
  /* the crew: the driver at the right-hand side looking forward, the fireman across from him */
  for (const [s, shirt, cap] of [[1, '#2a4f86', '#1b2a44'], [-1, '#6b5a48', '#8f3b2e']]) { b.add(new THREE.BoxGeometry(.34, .52, .22), mat4(s * .56, 1.92, -1.75 - (s < 0 ? .4 : 0)), lin(shirt), 0); b.add(new THREE.IcosahedronGeometry(.125, 1), mat4(s * .58, 2.34, -1.73 - (s < 0 ? .4 : 0)), lin('#8d5a3b'), 0); b.add(zc(.13, .135, .07, 8), mat4(s * .58, 2.44, -1.73 - (s < 0 ? .4 : 0)), lin(cap), 0); b.add(new THREE.BoxGeometry(.1, .4, .1), mat4(s * .78, 1.9, -1.6 - (s < 0 ? .4 : 0), -.5), lin(shirt), 0); }
  for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(.34, .05, .3), mat4(s * .98, .42, 2.5), black, 1); b.add(zc(.018, .018, 1.1, 6), mat4(s * .93, 1.75, -1.0), brass, 2); b.add(zc(.03, .03, 2.6, 6), mat4(s * .58, 1.02, .6, HP), brass, 2); }
  return b.build();
}
function axle(L) {     // two wheels, the axle, and outside cranks a quarter turn apart
  const b = new Builder(); const black = lin(L.black), steel = lin(L.steel), red = lin(L.red);
  for (const s of [-1, 1]) { b.add(zc(WHEEL_R, WHEEL_R, .11, 20), mat4(s * .33, 0, 0, 0, 0, HP), v => Math.hypot(v.x, v.z) > WHEEL_R * .86 ? steel : black, 1);
    const a = s > 0 ? 0 : HP;   // crank angle: the pin starts forward on the right, up on the left
    b.add(zc(.16, .16, .07, 12), mat4(s * .62, 0, 0, 0, 0, HP), red, 1);
    b.add(new THREE.BoxGeometry(.06, .13, .3), mat4(s * .64, Math.sin(a) * .075, Math.cos(a) * .075, -a), red, 1);
    b.add(zc(.04, .04, .1, 8), mat4(s * .68, Math.sin(a) * .15, Math.cos(a) * .15, 0, 0, HP), steel, 2); }
  b.add(zc(.06, .06, 1.3, 8), mat4(0, 0, 0, 0, 0, HP), black, 1);
  return b.build();
}
function coachBody(L) {
  const b = new Builder(); const blue = lin(L.blue), black = lin(L.black), cream = lin(L.cream), glass = lin(L.glass);
  b.add(new THREE.BoxGeometry(2.0, 1.78, 8.1), mat4(0, 1.56, 0), blue, 1);
  b.add(new THREE.BoxGeometry(2.02, .07, 8.12), mat4(0, 1.36, 0), cream, 1); b.add(new THREE.BoxGeometry(2.02, .05, 8.12), mat4(0, 2.3, 0), cream, 1);
  for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) { b.add(new THREE.BoxGeometry(.03, .54, .62), mat4(s * 1.005, 1.84, -2.8 + i * .8), glass, 6, .3 + ((i * 7 + (s > 0 ? 3 : 0)) % 10) / 15); b.add(new THREE.BoxGeometry(.036, .035, .66), mat4(s * 1.006, 1.555, -2.8 + i * .8), cream, 1); }
    b.add(new THREE.BoxGeometry(.05, .05, 7.0), mat4(s * 1.03, .95, 0), black, 1); for (const z of [-3.62, 3.62]) { b.add(new THREE.BoxGeometry(.3, .05, .5), mat4(s * 1.08, .52, z), black, 1); b.add(new THREE.BoxGeometry(.03, .5, .03), mat4(s * 1.03, 1.5, z + .34), lin(L.brass), 2); }
    for (const z of [-3.62, 3.62]) { b.add(new THREE.BoxGeometry(.03, 1.5, .6), mat4(s * 1.005, 1.52, z), lin(L.blueDark), 1); b.add(new THREE.BoxGeometry(.035, .4, .36), mat4(s * 1.007, 1.9, z), glass, 4); } }
  b.add(new THREE.CylinderGeometry(1.08, 1.08, 8.5, 16), mat4(0, 2.42, 0, HP, 0, 0, 1, 1, .34), lin(L.coachRoof), 1);
  for (let i = 0; i < 4; i++) b.add(new THREE.BoxGeometry(.3, .09, .5), mat4(0, 2.82, -2.7 + i * 1.8), lin('#8f8f8c'), 1);
  b.add(new THREE.BoxGeometry(1.72, .22, 7.9), mat4(0, .6, 0), black, 1);
  for (const z of [-2.7, 2.7]) { b.add(new THREE.BoxGeometry(1.15, .26, 1.7), mat4(0, .36, z), black, 1); for (const dz of [-.55, .55]) b.add(zc(.26, .26, 1.0, 12), mat4(0, .26, z + dz, 0, 0, HP), lin('#232428'), 1); }
  for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(1.9, .3, .12), mat4(0, .62, s * 4.12), lin(L.red), 1); b.add(new THREE.BoxGeometry(.24, .18, .3), mat4(0, .56, s * 4.3), black, 1); }
  return b.build();
}

export function buildTrain(engine, R, livery = LIVERY) {
  const mat = propMaterial(engine); const group = new THREE.Group(); engine.scene.add(group);
  const mk = g => { const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.layers.enable(1); group.add(m); return m; };
  const loco = mk(engineBody(livery)); const ax = [mk(axle(livery)), mk(axle(livery))];
  const rodG = new Builder().add(new THREE.BoxGeometry(.045, .1, 1.9), null, lin(livery.steel), 2).build(); const rods = [mk(rodG), mk(rodG)];
  const mainG = new Builder().add(new THREE.BoxGeometry(.04, .09, 1), null, lin(livery.steel), 2).build(); const mains = [mk(mainG), mk(mainG)];
  const coaches = [mk(coachBody(livery)), mk(coachBody(livery))];
  /* the headlamp as light: a glow at the glass and a beam ahead, both asleep by day */
  const lampGlow = buildGlow(engine, [0, 0, 0, 1., .86, .6, 5.5, 0, 0, 0, 1., .25, .12, 1.6]); engine.scene.add(lampGlow);
  const beamG = new THREE.ConeGeometry(2.7, 17, 20, 1, true); beamG.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 8.5).multiply(new THREE.Matrix4().makeRotationX(-HP)));
  const beam = new THREE.Mesh(beamG, engine.material({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertex: `varying float vK; void main(){ vK = position.z / 17.; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragment: `varying float vK; void main(){ vec3 V = normalize(cameraPosition - vW); float e = pow(abs(dot(normalize(vN), V)), 1.6); float a = pow(max(1. - vK, 0.), 2.2) * e * uLamp * (.2 + .5 * uRain + .5 * fogAmt(vW)); gl_FragColor = vec4(vec3(1., .86, .6) * a * 1.3, 1.); }` }));
  beam.matrixAutoUpdate = false; beam.frustumCulled = false; beam.renderOrder = 4; engine.scene.add(beam); const LM = new THREE.Matrix4().makeTranslation(0, 2.18, 3.0), gp = lampGlow.geometry.attributes.position;
  // distances back from the engine's front buffer to each vehicle's middle, and half the spread of its axles
  const V = [{ m: loco, back: 3.0, half: .85 }, { m: coaches[0], back: 6.3 + 4.45, half: 2.7 }, { m: coaches[1], back: 6.3 + 8.9 + .35 + 4.45, half: 2.7 }];
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Matrix4(), L = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  const frameAt = (leg, c, half, sign, out) => { const a = at(leg, c + half * sign), b = at(leg, c - half * sign);
    Z.set(a.x - b.x, a.y - b.y, a.z - b.z).normalize(); X.crossVectors(up, Z).normalize(); Y.crossVectors(Z, X);
    P.set((a.x + b.x) / 2, (a.y + b.y) / 2 + RAIL_TOP, (a.z + b.z) / 2); return out.makeBasis(X, Y, Z).setPosition(P); };
  const st = { pos: new THREE.Vector3(), fwd: new THREE.Vector3(), chimney: new THREE.Vector3(), whistle: new THREE.Vector3(), mid: new THREE.Vector3(), tail: new THREE.Vector3() };
  // leg: the leg the train is on. p: where the engine's front buffer is along it. theta: how far the wheels have turned.
  function place(leg, p, theta) {
    const sign = leg.sign;
    for (const v of V) { frameAt(leg, p - sign * v.back, v.half, sign, M); v.m.matrix.copy(M); }
    const E = loco.matrix;
    for (let i = 0; i < 2; i++) { const z = i ? -.85 : .85; L.makeRotationX(theta).setPosition(0, WHEEL_R, z); ax[i].matrix.multiplyMatrices(E, L); }
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, a = theta + (s > 0 ? 0 : -HP);
      // crank pins travel in a circle; the coupling rod joins the two, staying level
      L.makeTranslation(s * .7, WHEEL_R + pinY(a), pinZ(a)); rods[i].matrix.multiplyMatrices(E, L);
      // the main rod: from the crosshead, which slides, back to the pin on the rear axle
      const ry = WHEEL_R + pinY(a), rz = -.85 + pinZ(a); const cy = .5, dy = cy - ry, len = 2.3, dz = Math.sqrt(len * len - dy * dy), cz = rz + dz;
      L.makeRotationX(-Math.atan2(dy, dz)).scale(X.set(1, 1, len)).setPosition(s * .74, (ry + cy) / 2, (rz + cz) / 2); mains[i].matrix.multiplyMatrices(E, L); }
    st.pos.setFromMatrixPosition(E); st.fwd.setFromMatrixColumn(E, 2);
    st.chimney.set(0, 3.05, 2.36).applyMatrix4(E); st.whistle.set(-.3, 3.1, -1.1).applyMatrix4(E);
    st.mid.setFromMatrixPosition(coaches[0].matrix); st.tail.setFromMatrixPosition(coaches[1].matrix);
    beam.matrix.multiplyMatrices(E, LM); P.set(0, 2.18, 3.05).applyMatrix4(E); gp.setXYZ(0, P.x, P.y, P.z); P.set(0, 1.5, -4.2).applyMatrix4(coaches[1].matrix); gp.setXYZ(1, P.x, P.y, P.z); gp.needsUpdate = true;
    return st;
  }
  // a crank pin after the wheel has turned by a about +x, from a start at (y, z) = (0, .15): y = -.15 sin a, z = .15 cos a
  function pinY(a) { return -.15 * Math.sin(a); }
  function pinZ(a) { return .15 * Math.cos(a); }
  return { group, place, state: st, length: TRAIN_LEN, loco, coaches, mat };
}
