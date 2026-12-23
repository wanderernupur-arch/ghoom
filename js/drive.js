// drive.js: the footplate. A regulator, a reverser, and a train that obeys them along the legs of the route.
// The reverse is worked as on the line: run into the dead end, change gear, back up the next leg, change gear again.
import { TRAIN_LEN, WHEEL_R, at } from './route.js';

export const VMAX = 10.5;
const ZONE = 9;        // this close to a dead end, a standing train is taken to have reached it
export function createDrive(R, start = { leg: 0, p: 62 }) {
  const L = TRAIN_LEN;
  const d = { leg: start.leg, p: start.p, v: 0, gear: 1, reg: 0, theta: 0, dist: 0, g: 0, need: 0, atBuffer: 0, grade: 0, moving: false, t: 0, last: 0, lean: false, arrived: false, events: [] };
  const lim = li => R.legs[li].sign > 0 ? [L + .5, R.legs[li].len - .5] : [.5, R.legs[li].len - L - .5];
  const emit = (type, more = {}) => d.events.push({ type, t: d.t, ...more });
  // the train has reached the dead end at the high (+1) or low (-1) end of its leg: the points are set for the other leg
  function meet(end, speed) {
    const li = d.leg; d.v = 0; d.last = 0;
    if (end > 0) { if (li === 2) { if (!d.arrived) { d.arrived = true; emit('arrive', { speed }); } return; } d.leg = li + 1; d.p = R.legs[li].len - d.p; }
    else { if (li === 0) { emit('buffer', { speed, at: 'start' }); return; } d.leg = li - 1; d.p = R.legs[li - 1].len - d.p; }
    const [lo, hi] = lim(d.leg); d.p = Math.min(hi, Math.max(lo, d.p));
    emit('buffer', { speed, from: li, to: d.leg });
  }
  function step(dt) {
    d.t += dt; const leg = R.legs[d.leg]; const dir = d.gear * leg.sign; const here = at(leg, d.p); d.grade = here.grade;
    const climb = Math.max(-.06, Math.min(.06, here.grade * dir));
    const want = d.reg * VMAX * (1 - climb * 3.2) * dir;
    const speeding = Math.abs(want) > Math.abs(d.v) && (want * d.v >= 0);
    const rate = speeding ? (.9 + d.reg * 1.5) : (d.reg === 0 ? 3.0 : 2.0);
    d.v += Math.max(-rate * dt, Math.min(rate * dt, want - d.v));
    if (d.v > .02) d.last = 1; else if (d.v < -.02) d.last = -1;
    const [lo, hi] = lim(d.leg); const p = d.p + d.v * dt; d.atBuffer = 0;
    // a train already standing against a dead end only leans on it; one that runs into it has arrived there
    if (p >= hi) { const sp = d.v; d.p = hi; if (sp > .02 && !d.lean) { meet(1, sp); d.lean = true; } else { d.atBuffer = 1; d.v = Math.min(d.v, 0); d.lean = true; } }
    else if (p <= lo) { const sp = -d.v; d.p = lo; if (sp > .02 && !d.lean) { meet(-1, sp); d.lean = true; } else { d.atBuffer = -1; d.v = Math.max(d.v, 0); d.lean = true; } }
    else { d.p = p; d.lean = false; if (Math.abs(d.v) < .05) { if (d.last > 0 && p > hi - ZONE) { meet(1, 0); d.lean = true; } else if (d.last < 0 && p < lo + ZONE && d.leg > 0) { meet(-1, 0); d.lean = true; } } }
    const lg = R.legs[d.leg]; const [lo2, hi2] = lim(d.leg);
    // which gear leads away from a dead end the train is standing at
    d.need = 0; if (Math.abs(d.v) < .05) { if (d.p >= hi2 - ZONE - .6 && d.leg < 2) d.need = -lg.sign; else if (d.p <= lo2 + ZONE + .6 && !(d.leg === 0 && d.p > lo2 + 1)) d.need = lg.sign; if (d.need === d.gear) d.need = 0; }
    d.theta += d.v * lg.sign * dt / WHEEL_R; d.dist += Math.abs(d.v) * dt; d.g = R.base[d.leg] + d.p; d.moving = Math.abs(d.v) > .05;
    return d;
  }
  function place(g) { const li = g >= R.base[2] ? 2 : g >= R.base[1] ? 1 : 0; const [lo, hi] = lim(li); d.leg = li; d.p = Math.min(hi, Math.max(lo, g - R.base[li])); d.v = 0; d.reg = 0; d.gear = R.legs[li].sign; d.need = 0; d.last = 0; d.lean = false; d.arrived = false; d.g = R.base[li] + d.p; }
  d.g = R.base[d.leg] + d.p;
  // the journey: metres travelled up the line from its low end, through both dead ends of the reverse
  const LO = [0, 1, 2].map(i => lim(i)[0]), HI = [0, 1, 2].map(i => lim(i)[1]); const OFF = [0, HI[0] - LO[0], HI[0] - LO[0] + HI[1] - LO[1]]; const JMAX = OFF[2] + HI[2] - LO[2];
  const jOf = (li = d.leg, p = d.p) => OFF[li] + Math.min(HI[li], Math.max(LO[li], p)) - LO[li];
  // the scroll's hand: the train is put where the page says, moving as fast as the page is; the levers follow
  function scrub(j, v, dt) { j = Math.min(JMAX, Math.max(0, j)); const li = j >= OFF[2] ? 2 : j >= OFF[1] ? 1 : 0, was = d.leg, lg = R.legs[li], sp = Math.abs(v);
    d.t += dt; d.leg = li; d.p = LO[li] + j - OFF[li]; d.v = v; d.need = 0; d.atBuffer = 0; d.lean = false; d.arrived = false;
    if (sp > .05) { d.gear = (v > 0 ? 1 : -1) * lg.sign; d.last = v > 0 ? 1 : -1; } else if (li !== was) d.gear = lg.sign;
    d.reg = sp < .05 ? 0 : Math.round(Math.min(1, .2 + .8 * sp / VMAX) * 20) / 20; d.grade = at(lg, d.p).grade;
    d.theta += v * lg.sign * dt / WHEEL_R; d.dist += sp * dt; d.g = R.base[li] + d.p; d.moving = sp > .05;
    if (li !== was) emit('buffer', { speed: .5, from: was, to: li, scrub: true }); return d; }
  return { d, step, place, lim, jOf, scrub, JMAX };
}
