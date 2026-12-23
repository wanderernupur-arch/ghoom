// sound.js: every sound is computed as it is needed. The exhaust beats with the wheels, four to a turn; the whistle is held
// as long as the cord is; the hills send it back.
export function createSound() {
  let ctx = null, master, an, noise, brown, echoIn, echoOut, rumble, wind, hiss, rainA, rainB, wh = null, on = true, gone = false, birdT = 2, chuffs = 0;
  const data = new Float32Array(1024);
  const bed = (buf, type, f, Q = .7) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = Q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(master); s.start(); return { g, fl }; };
  /* a browser lets sound start only inside a press it counts: asked on every press until it runs, and whoever listens is told when it does and when it stops */
  let tell = null; const say = () => { if (tell && ctx) tell(ctx.state === 'running'); };
  const kick = () => { if (ctx.state === 'running') return; try { const p = ctx.resume(); if (p && p.then) p.then(say, () => {}); } catch (e) {} };
  function boot() {
    if (ctx) { kick(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    /* an iPhone's ring switch silences a page's sound unless the page says it is playing something, as a film does */
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    ctx = new AC({ latencyHint: 'interactive' }); ctx.addEventListener('statechange', say); kick(); say();
    master = ctx.createGain(); master.gain.value = on && !gone ? .9 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .22;
    an = ctx.createAnalyser(); an.fftSize = 1024; master.connect(comp); comp.connect(an); an.connect(ctx.destination);
    const n = ctx.sampleRate * 2; noise = ctx.createBuffer(1, n, ctx.sampleRate); brown = ctx.createBuffer(1, n, ctx.sampleRate);
    const a = noise.getChannelData(0), b = brown.getChannelData(0); let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a[i] = w; last = (last + .02 * w) / 1.02; b[i] = last * 3.5; }
    echoIn = ctx.createGain(); const dl = ctx.createDelay(1.5); dl.delayTime.value = .46; const fb = ctx.createGain(); fb.gain.value = .36; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; echoOut = ctx.createGain(); echoOut.gain.value = .1;
    echoIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(echoOut); echoOut.connect(master);
    rumble = bed(brown, 'lowpass', 170); wind = bed(noise, 'bandpass', 420, .5); hiss = bed(noise, 'highpass', 5200);
    rainA = bed(noise, 'highpass', 2100, .5); rainB = bed(noise, 'bandpass', 760, .45);
    // the whistle: two reeds a minor third apart and the breath of the steam
    const g = ctx.createGain(); g.gain.value = 0; const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'triangle'; o2.type = 'square'; o1.frequency.value = 1108; o2.frequency.value = 1318;
    const g2 = ctx.createGain(); g2.gain.value = .22; const br = ctx.createBufferSource(); br.buffer = noise; br.loop = true; const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 2600; bf.Q.value = 1.2; const bg = ctx.createGain(); bg.gain.value = .5;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3800; const vib = ctx.createOscillator(); vib.frequency.value = 5.2; const vg = ctx.createGain(); vg.gain.value = 5; vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);
    o1.connect(tone); o2.connect(g2); g2.connect(tone); br.connect(bf); bf.connect(bg); bg.connect(tone); tone.connect(g); g.connect(master); g.connect(echoIn); o1.start(); o2.start(); br.start(); vib.start();
    wh = { g, o1, o2 };
  }
  const t0 = () => ctx.currentTime + .012;
  function burst(buf, type, f, Q, peak, dur, t = t0(), dest = master) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = Q; const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .006); g.gain.exponentialRampToValueAtTime(.0006, t + dur); s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * 1.6); s.stop(t + dur + .03); return g; }
  function ping(f, peak, dur, t = t0(), type = 'sine', f1 = f) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .8); const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .004); g.gain.exponentialRampToValueAtTime(.0006, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .03); return g; }
  const live = () => ctx && ctx.state === 'running';
  return {
    boot, get ctx() { return ctx; }, onState(fn) { tell = fn; },
    /* a line out, for a recorder */
    tap() { if (!ctx) return null; const out = ctx.createMediaStreamDestination(); an.connect(out); return out.stream; },
    toggle(v) { on = v ?? !on; if (ctx) master.gain.setTargetAtTime(on && !gone ? .9 : 0, ctx.currentTime, .05); return on; }, isOn: () => on,
    // the ride has left the screen (scrolled past, or the tab is hidden): the sound goes with it, and comes back with it
    away(v) { if (v === gone) return; gone = v; if (ctx) master.gain.setTargetAtTime(on && !gone ? .9 : 0, ctx.currentTime, v ? .22 : .12); },
    // one beat of the exhaust. power 0..1 is how hard she is working, speed 0..1, beat 0..3 within the turn of the wheel
    chuff(power, speed, beat) { if (!live()) return; chuffs++; const fast = Math.min(1, speed * 1.5);
      /* a beat is kept shorter than the gap to the next one (a beat every .57 m of rail), so at speed it is still a beat and not a roar */
      const dur = Math.min(.22 - fast * .15, Math.max(.026, .5655 / Math.max(.3, speed * 10.5) * .7)), peak = (.2 + .5 * power) * (beat === 0 ? 1.25 : 1) * (1 - fast * .5);
      const g = burst(noise, 'bandpass', (beat === 0 ? 560 : 700 + beat * 70) * (1 + speed * .3), .8, peak, dur); g.connect(echoIn); ping(92, peak * .55, .09, t0(), 'sine', 46); },
    clack(speed) { if (!live()) return; const t = t0(), gap = .5 / (2 + speed * 9), pk = .05 + .16 * speed; for (const k of [0, 1]) { burst(noise, 'highpass', 1700, .7, pk, .03, t + k * gap); ping(150, pk * 1.4, .05, t + k * gap, 'sine', 70); } },
    whistle(down) { if (!ctx || !wh) return; const t = ctx.currentTime; wh.g.gain.cancelScheduledValues(t); wh.g.gain.setTargetAtTime(down ? .2 : 0, t, down ? .035 : .07);
      if (down) for (const [o, f] of [[wh.o1, 1108], [wh.o2, 1318]]) { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(f * .9, t); o.frequency.exponentialRampToValueAtTime(f, t + .16); } },
    bell() { if (!live()) return; for (const k of [0, 1]) for (const [m, a] of [[1, .12], [2.0, .06], [2.76, .05], [5.4, .02]]) ping(740 * m, a, 1.5 / Math.sqrt(m), t0() + k * .55); },
    clank(speed) { if (!live()) return; const a = Math.min(1, .15 + speed / 7); burst(brown, 'lowpass', 900, .6, a * .9, .16); burst(noise, 'bandpass', 2300, 3, a * .25, .09); for (const f of [317, 529, 846]) ping(f, a * .09, .55); },
    click(deep) { if (!live()) return; burst(noise, 'highpass', deep ? 1200 : 3000, .7, .12, .025); if (deep) ping(210, .12, .08, t0(), 'sine', 120); },
    // thunder, heard a while after it is seen: a crack, then a long roll that the hills return
    thunder(delay = 1) { if (!live()) return; const t = t0() + delay; burst(noise, 'bandpass', 520, .6, .2, .22, t).connect(echoIn); const g = burst(brown, 'lowpass', 150, .5, .85, 3.6, t + .05); g.connect(echoIn); burst(brown, 'lowpass', 90, .5, .6, 5.2, t + .5); },
    punch() { if (!live()) return; const t = t0(); burst(noise, 'highpass', 2400, .7, .2, .02, t); burst(noise, 'bandpass', 900, 1.5, .3, .05, t + .07); ping(180, .2, .07, t + .07, 'sine', 90); },
    // the beds follow the ride: env = { speed 0..1, standing, hill 0..1, mist 0..1, green 0..1 (how much forest or garden is about) }
    update(dt, env) { if (!live()) return; const t = ctx.currentTime;
      rumble.g.gain.setTargetAtTime(env.speed * .5, t, .15); wind.g.gain.setTargetAtTime(.02 + env.hill * .035 + env.mist * .03 + env.speed * .03, t, .5); wind.fl.frequency.setTargetAtTime(380 + env.hill * 260, t, .8);
      hiss.g.gain.setTargetAtTime(env.standing ? .012 : .004, t, .3); const rn = env.rain || 0;
      rainA.g.gain.setTargetAtTime(rn * .075, t, .6); rainB.g.gain.setTargetAtTime(rn * .13, t, .6); rainB.fl.frequency.setTargetAtTime(700 + 160 * Math.sin(t * .37), t, .5); echoOut.gain.setTargetAtTime(.08 + env.hill * .5, t, .6);
      birdT -= dt; if (birdT <= 0) { birdT = (.5 + Math.random() * 2.6) / (.15 + env.green); if (env.green > .05 && env.speed < .9 && !(env.rain > .3)) { const n = 2 + Math.floor(Math.random() * 4), f = 2600 + Math.random() * 2400, tt = t0(); for (let i = 0; i < n; i++) ping(f * (1 + i * .04), .012 + Math.random() * .02, .07, tt + i * (.09 + Math.random() * .04), 'sine', f * (1.25 + Math.random() * .3)); } } },
    level() { if (!an) return 0; an.getFloatTimeDomainData(data); let s = 0; for (let i = 0; i < data.length; i++) s += data[i] * data[i]; return Math.sqrt(s / data.length); },
    state: () => ({ ctx: ctx ? ctx.state : 'none', on, chuffs, whistle: wh ? +wh.g.gain.value.toFixed(3) : 0 }),
  };
}
