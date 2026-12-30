import { ENGINES, renderEngine } from './engine-loops.js';

const RATE = 32000; // Hz
const FIRST = ['supercar', 'sports', 'sedan', 'taxi', 'suv', 'bus', 'monster', 'scooter', 'truck', 'pickup', 'police', 'van', 'motorcycle', 'icecream', 'camper'];
// Engines with loops cut from recordings (sounds/, see CREDITS.md there), one for each of their revs
const RECORDED = ['bus', 'monster', 'scooter'];

// How each engine is driven. tops: speed (m/s) at which each gear runs out of revs. change: share of the revs at which
// it shifts, gently and at full throttle. spin: how fast the revs follow. level: idling, under full load
// open: how far (Hz) the exhaust opens up under load. slip: revs the clutch lets through when pulling away
// whine: [turns per crank turn, level] of a blower. turbo: [Hz, level] of its whistle. bang: chance of a bang when lifting off
// range: [idle, highest] revs, if they are not the first and the last of its loops
// belt: no gears, the revs go up with the throttle first (scooter)
const DRIVES = {
  supercar: { tops: [21, 31, 42, 54, 68, 86], change: [0.5, 0.97], spin: 0.055, level: [0.13, 0.42], open: [1500, 12000], slip: 2600, bang: 0.75 },
  sports: { tops: [18, 28, 39, 51, 66, 84], change: [0.46, 0.94], spin: 0.075, level: [0.13, 0.4], open: [900, 6500], slip: 1900, turbo: [6800, 0.028], bang: 0.45 },
  monster: { tops: [15, 26, 40, 62], change: [0.45, 0.9], spin: 0.1, level: [0.25, 0.5], open: [2600, 9000], slip: 1500, whine: [13.2, 0.011], bang: 0.35 },
  police: { tops: [18, 29, 42, 58, 78], change: [0.42, 0.86], spin: 0.11, level: [0.13, 0.36], open: [500, 3600], slip: 1500 },
  pickup: { tops: [16, 27, 40, 56, 74], change: [0.4, 0.82], spin: 0.13, level: [0.14, 0.37], open: [450, 3000], slip: 1300 },
  suv: { tops: [16, 26, 38, 52, 70], change: [0.42, 0.84], spin: 0.12, level: [0.12, 0.34], open: [450, 3000], slip: 1400 },
  sedan: { tops: [16, 26, 38, 52, 70], change: [0.42, 0.84], spin: 0.12, level: [0.1, 0.32], open: [420, 3000], slip: 1400 },
  taxi: { tops: [15, 25, 38, 54], change: [0.44, 0.86], spin: 0.13, level: [0.14, 0.35], open: [600, 3800], slip: 1500 },
  van: { tops: [13, 22, 33, 46, 62], change: [0.45, 0.84], spin: 0.14, level: [0.16, 0.34], open: [1600, 4200], slip: 900, turbo: [5200, 0.014] },
  icecream: { tops: [12, 20, 31, 46], change: [0.46, 0.84], spin: 0.15, level: [0.17, 0.36], open: [900, 4200], slip: 1000 },
  camper: { tops: [9, 16, 25, 36], change: [0.5, 0.84], spin: 0.15, level: [0.24, 0.42], open: [1600, 5000], slip: 900 },
  bus: { range: [600, 2150], tops: [7, 12, 18, 26, 38, 54], change: [0.6, 0.86], spin: 0.3, level: [0.17, 0.4], open: [2200, 7500], slip: 650, turbo: [5600, 0.075], air: true },
  truck: { tops: [8, 14, 21, 30, 42, 58], change: [0.56, 0.88], spin: 0.26, level: [0.27, 0.46], open: [1100, 3800], slip: 600, turbo: [3300, 0.034], air: true },
  scooter: { belt: 34, spin: 0.09, level: [0.15, 0.34], open: [4200, 11000], slip: 0 },
  motorcycle: { tops: [16, 25, 35, 47, 62], change: [0.42, 0.88], spin: 0.08, level: [0.26, 0.46], open: [900, 5200], slip: 1300 }
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Every engine's loops: recorded ones are fetched, the others are worked out by a worker while the game loads
function createEngineSounds(context) {
  const ready = new Map(), waiting = new Map();
  const take = (kind, loops) => give(kind, loops.map((loop) => {
    const buffer = context.createBuffer(1, loop.length, RATE);
    buffer.getChannelData(0).set(loop);
    return buffer;
  }));
  const give = (kind, buffers) => {
    ready.set(kind, buffers);
    for (const start of waiting.get(kind) ?? []) start(buffers);
    waiting.delete(kind);
  };
  // Without a worker they are made here, a loop at a time
  const alone = async (kinds) => {
    for (const kind of kinds) {
      if (ready.has(kind)) continue;
      const loops = [];
      for (const rpm of ENGINES[kind].revs) {
        loops.push(renderEngine(RATE, ENGINES[kind], rpm));
        await new Promise((done) => setTimeout(done, 30));
      }
      take(kind, loops);
    }
  };
  const work = (kinds) => {
    let left = kinds.length;
    try {
      const worker = new Worker(new URL('./engine-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        take(data.kind, data.loops);
        if (!--left) worker.terminate();
      };
      worker.onerror = () => { worker.terminate(); alone(kinds); };
      worker.postMessage({ rate: RATE, kinds });
    } catch { alone(kinds); }
  };
  const record = async (url) => context.decodeAudioData(await (await fetch(url)).arrayBuffer());
  work(FIRST.filter((kind) => !RECORDED.includes(kind)));
  for (const kind of RECORDED) {
    Promise.all(ENGINES[kind].revs.map((_, i) => record(new URL(`../sounds/${kind}-${i}.flac`, import.meta.url))))
      .then((buffers) => give(kind, buffers), () => work([kind]));
  }
  return {
    ready,
    // Calls start(buffers) as soon as they are there; gives a way to call it off
    when(kind, start) {
      if (ready.has(kind)) { start(ready.get(kind)); return () => {}; }
      const list = waiting.get(kind) ?? waiting.set(kind, new Set()).get(kind);
      list.add(start);
      return () => list.delete(start);
    }
  };
}

// The gearbox: revs for a speed and a throttle
class Revs {
  constructor(kind) {
    const drive = DRIVES[kind], revs = ENGINES[kind].revs, [idle, redline] = drive.range ?? [revs[0], revs.at(-1)];
    Object.assign(this, { drive, idle, redline, gear: 0, rpm: idle, locked: 0, shifting: 0 });
  }

  update(speed, throttle, dt, now) {
    const { drive, idle, redline } = this;
    this.shifted = false;
    let want;
    if (drive.belt) want = speed < 0.4 && throttle < 0.05 ? idle : idle + (redline - idle) * clamp(0.22 + throttle * 0.36 + speed / drive.belt * 0.42, 0, 1);
    else {
      const { tops, change } = drive, up = redline * (change[0] + (change[1] - change[0]) * throttle), at = (gear) => speed / tops[gear] * redline;
      if (speed < 0.6) this.gear = 0;
      else if (now >= this.locked) {
        const before = this.gear;
        if (this.gear < tops.length - 1 && at(this.gear) > up) this.gear++;
        else if (this.gear > 0 && at(this.gear - 1) < up * 0.8 && at(this.gear) < up * 0.56) this.gear--;
        if (this.gear !== before) {
          this.locked = now + 0.45;
          this.shifted = this.gear > before;
          if (this.shifted) this.shifting = now + 0.13;
        }
      }
      want = Math.max(idle, at(this.gear)) + throttle * drive.slip * Math.max(0.06, 1 - speed / (tops[0] * 0.8));
    }
    want = clamp(want, idle, redline);
    this.rpm += (want - this.rpm) * (1 - Math.exp(-dt / (this.shifted ? 0.03 : want > this.rpm ? drive.spin * 1.6 : drive.spin * 2.2)));
    return this.rpm;
  }
}

function createEngineVoice(context, resources, kind, output) {
  const drive = DRIVES[kind], engine = ENGINES[kind], revs = new Revs(kind), nodes = [], sources = [];
  const own = (node) => { nodes.push(node); return node; };
  const gain = (value = 0) => { const node = own(context.createGain()); node.gain.value = value; return node; };
  const filter = (type, hz, q = 0.7) => { const node = own(context.createBiquadFilter()); node.type = type; node.frequency.value = hz; node.Q.value = q; return node; };
  const run = (node) => { own(node); node.start(); sources.push(node); return node; };
  const glide = (param, value, now, time) => { param.cancelScheduledValues(now); param.setTargetAtTime(value, now, time); };
  const mix = gain(1), muffler = filter('lowpass', drive.open[0], 0.6), exhaust = gain();
  mix.connect(output);
  muffler.connect(exhaust).connect(mix);

  // A loop for each speed that was worked out, all in step; the two around the revs are heard
  let loops = null, gone = false;
  const cancel = resources.engines.when(kind, (buffers) => {
    if (gone) return;
    const start = context.currentTime + 0.02;
    loops = buffers.map((buffer, i) => {
      const source = own(context.createBufferSource()), level = gain();
      Object.assign(source, { buffer, loop: true });
      source.playbackRate.value = revs.rpm / engine.revs[i];
      source.connect(level).connect(muffler);
      source.start(start);
      sources.push(source);
      return { source, level };
    });
  });

  // Tyres on the road
  const road = own(context.createBufferSource()), roadTone = filter('bandpass', 600, 0.35), roadLevel = gain();
  Object.assign(road, { buffer: resources.noise, loop: true });
  run(road).connect(roadTone).connect(roadLevel).connect(mix);
  let whine = null, turbo = null;
  if (drive.whine) {
    const node = own(context.createOscillator()), level = gain();
    node.type = 'triangle';
    run(node).connect(level).connect(mix);
    whine = { node, level };
  }
  if (drive.turbo) {
    const node = own(context.createOscillator()), level = gain(), air = own(context.createBufferSource()), band = filter('bandpass', 3000, 3), hiss = gain();
    Object.assign(air, { buffer: resources.noise, loop: true });
    run(node).connect(level).connect(mix);
    run(air).connect(band).connect(hiss).connect(mix);
    turbo = { node, level, band, hiss };
  }

  // A puff of noise: a bang in the exhaust, the turbo letting go, the brakes' air
  const puff = (when, { hz, q = 1, level, fade, attack = 0.002 }) => {
    const node = context.createBufferSource(), tone = context.createBiquadFilter(), loud = context.createGain();
    node.buffer = resources.noise;
    tone.type = 'bandpass'; tone.frequency.value = hz; tone.Q.value = q;
    loud.gain.setValueAtTime(0, when);
    loud.gain.linearRampToValueAtTime(level, when + attack);
    loud.gain.setTargetAtTime(0, when + attack, fade);
    node.connect(tone).connect(loud).connect(mix);
    node.start(when, Math.random() * (resources.noise.duration - 0.05));
    node.stop(when + attack + fade * 6);
    node.onended = () => { node.disconnect(); tone.disconnect(); loud.disconnect(); };
  };

  let throttle = 0, last = -1, boost = 0, stopped = true, pushed = 0;
  return {
    revs,
    update({ speed, load, doppler = 1 }, now) {
      const dt = last < 0 ? 0.1 : clamp(now - last, 0, 0.5);
      last = now;
      const before = throttle;
      throttle += (load - throttle) * (1 - Math.exp(-dt / (load > throttle ? 0.09 : 0.16)));
      const rpm = revs.update(speed, throttle, dt, now), share = (rpm - revs.idle) / (revs.redline - revs.idle);
      const cut = now < revs.shifting ? 0.35 : 1, effort = throttle * cut, pace = 0.055;
      if (loops) {
        let i = 0;
        while (i < loops.length - 2 && rpm > engine.revs[i + 1]) i++;
        const mixAt = clamp(Math.log(rpm / engine.revs[i]) / Math.log(engine.revs[i + 1] / engine.revs[i]), 0, 1);
        loops.forEach(({ source, level }, k) => {
          glide(source.playbackRate, rpm / engine.revs[k] * doppler, now, pace);
          glide(level.gain, k === i ? Math.cos(mixAt * Math.PI / 2) : k === i + 1 ? Math.sin(mixAt * Math.PI / 2) : 0, now, pace);
        });
      }
      const [idle, full] = drive.level, [closed, open] = drive.open;
      glide(exhaust.gain, (idle + (full - idle) * clamp(effort * 0.72 + share * 0.38, 0, 1)) * (cut < 1 ? 0.6 : 1), now, cut < 1 ? 0.012 : 0.06);
      glide(muffler.frequency, Math.min(14000, closed * (1 + share * 1.6) + (open - closed) * effort * (0.35 + 0.65 * share)), now, cut < 1 ? 0.012 : 0.07);
      const rolling = Math.min(1.4, speed / 28);
      glide(roadLevel.gain, rolling ** 1.3 * 0.085, now, 0.15);
      glide(roadTone.frequency, 450 + rolling * 700, now, 0.15);
      boost += (throttle * (0.25 + share * 0.75) - boost) * (1 - Math.exp(-dt / (throttle > boost ? 0.45 : 0.2)));
      if (whine) {
        glide(whine.node.frequency, rpm / 60 * drive.whine[0] * doppler, now, pace);
        glide(whine.level.gain, drive.whine[1] * (0.12 + effort * 0.88) * (0.2 + share), now, 0.06);
      }
      if (turbo) {
        const hz = drive.turbo[0] * (0.35 + boost * 0.65) * doppler;
        glide(turbo.node.frequency, hz, now, 0.08);
        glide(turbo.band.frequency, hz * 0.8, now, 0.08);
        glide(turbo.level.gain, drive.turbo[1] * boost * boost * 0.4, now, 0.08);
        glide(turbo.hiss.gain, drive.turbo[1] * boost * 2.2, now, 0.08);
      }
      // Off the throttle at high revs: bangs, and the turbo blows off. Setting off after a stop, a bus lets go its brakes
      const lifted = before > 0.5 && load < 0.2;
      if (throttle > 0.6) pushed = 1;
      if (pushed && lifted) {
        pushed = 0;
        if (drive.bang && share > 0.4 && Math.random() < drive.bang + 0.2) for (let n = 2 + Math.floor(Math.random() * 4), t = now + 0.05; n > 0; n--, t += 0.05 + Math.random() * 0.13) puff(t, { hz: 190 + Math.random() * 260, q: 0.7, level: 0.7 + Math.random() * 0.7, fade: 0.018 + Math.random() * 0.02 });
        if (kind === 'sports') puff(now, { hz: 3800, q: 0.8, level: 0.14, fade: 0.07, attack: 0.02 });
      }
      if (drive.air) {
        if (!stopped && speed < 0.25) { stopped = true; puff(now + 0.25, { hz: 4200, q: 0.5, level: 0.3, fade: 0.16, attack: 0.012 }); }
        else if (stopped && speed > 1.2) { stopped = false; puff(now, { hz: 5200, q: 0.6, level: 0.16, fade: 0.05, attack: 0.008 }); }
      }
    },
    dispose() {
      gone = true;
      cancel();
      for (const source of sources) { try { source.stop(); } catch { /* it never began */ } }
      for (const node of nodes) node.disconnect();
    }
  };
}

export { DRIVES, Revs, createEngineSounds, createEngineVoice };
