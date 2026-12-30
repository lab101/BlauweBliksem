// The sound of an engine turning at a steady speed, worked out as a loop: every cylinder pushes a burst of gas into its
// exhaust pipe, the pipe and the muffler ring with it, and valves, injectors and intake add their own noise.
const TURN = 720; // degrees in which every cylinder fires once
const LAP = 36; // such rounds in a loop, so that no two bursts next to each other are the same

const evenly = (count, banks = 1, strength = () => 1) => Array.from({ length: count }, (_, i) => [i * TURN / count, i % banks, strength(i)]);
// Uneven left and right, which makes the burble of a big American V8
const BURBLE = [0, 1, 1, 0, 1, 0, 0, 1].map((bank, i) => [i * 90, bank, [1.12, 0.86, 1.05, 0.95, 1.1, 0.84, 0.92, 1.08][i]]);

// fires: [crank angle, exhaust, strength]. pipe: metres, one for each exhaust. ring: how long a pipe rings (0..1)
// muffler: Hz above which it swallows. body: [Hz, sharpness, level] the rest of the car adds. loud: how torn it sounds
// revs: speeds (rpm) that are worked out. clatter, valves, breath: noise of injectors, valves and the intake
const ENGINES = {
  supercar: { fires: evenly(12, 2), pipes: [0.62, 0.655], ring: 0.72, muffler: 7200, body: [[980, 2.2, 0.9], [2150, 3, 0.8], [3900, 3.5, 0.5]], loud: 2.1, unsteady: 0.05, valves: 0.1, breath: 0.4, revs: [1000, 2100, 3900, 6100, 8600] },
  sports: { fires: evenly(6, 2, (i) => [1.08, 0.94, 1, 1.05, 0.92, 1.02][i]), pipes: [0.98, 1.06], ring: 0.66, muffler: 4200, body: [[260, 1.6, 0.9], [690, 2.4, 0.9], [1500, 3, 0.45]], loud: 1.8, unsteady: 0.07, valves: 0.12, breath: 0.26, revs: [900, 1800, 3200, 5000, 7400] },
  monster: { fires: BURBLE, pipes: [1.35, 1.5], ring: 0.7, muffler: 3400, body: [[74, 1.6, 1.5], [165, 2, 1.1], [420, 2.2, 0.8], [1250, 2.5, 0.35]], loud: 3.2, unsteady: 0.2, valves: 0.12, breath: 0.34, revs: [750, 1400, 2400, 3800, 5800] },
  police: { fires: BURBLE, pipes: [2.1, 2.3], ring: 0.55, muffler: 1500, body: [[92, 1.8, 1.1], [230, 2, 0.8], [610, 2.4, 0.35]], loud: 1.3, unsteady: 0.08, valves: 0.08, breath: 0.14, revs: [700, 1500, 2700, 4300, 5900] },
  pickup: { fires: BURBLE, pipes: [2.5, 2.7], ring: 0.5, muffler: 1050, body: [[70, 1.7, 1.2], [180, 2, 0.9], [480, 2.2, 0.3]], loud: 1.3, unsteady: 0.1, valves: 0.1, breath: 0.12, revs: [650, 1400, 2500, 4000, 5400] },
  suv: { fires: evenly(6, 1, (i) => [1.05, 0.95][i % 2]), pipes: [2.3], ring: 0.5, muffler: 1150, body: [[105, 1.8, 1], [280, 2.2, 0.7], [760, 2.4, 0.3]], loud: 1.1, unsteady: 0.06, valves: 0.1, breath: 0.16, revs: [700, 1500, 2700, 4200, 6000] },
  sedan: { fires: evenly(4), pipes: [2.6], ring: 0.5, muffler: 900, body: [[128, 1.8, 0.8], [330, 2.2, 0.6], [900, 2.4, 0.25]], loud: 0.9, unsteady: 0.05, valves: 0.1, breath: 0.14, revs: [800, 1700, 3000, 4500, 6200] },
  taxi: { fires: evenly(4, 1, (i) => [1.1, 0.88, 1, 0.96][i]), pipes: [2.2], ring: 0.6, muffler: 1400, body: [[118, 1.8, 0.9], [300, 2.4, 0.8], [1100, 2.6, 0.35]], loud: 1.3, unsteady: 0.13, valves: 0.24, breath: 0.16, revs: [780, 1600, 2800, 4200, 5800] },
  van: { fires: evenly(4), pipes: [2.4], ring: 0.45, muffler: 1100, body: [[98, 1.8, 1], [260, 2.2, 0.7], [1400, 2.2, 0.4]], loud: 1.2, unsteady: 0.07, clatter: 0.6, valves: 0.12, breath: 0.12, revs: [780, 1500, 2400, 3400, 4600] },
  // A small old petrol engine that never hurries
  icecream: { fires: evenly(4, 1, (i) => [1.12, 0.86, 1.04, 0.92][i]), pipes: [1.75], ring: 0.62, muffler: 1700, body: [[108, 2, 1], [270, 2.4, 0.9], [820, 2.6, 0.45]], loud: 1.5, unsteady: 0.15, valves: 0.3, breath: 0.18, revs: [720, 1400, 2400, 3600, 4900] },
  // Four cylinders in a boxer, cooled by a fan: a soft clatter, two of them through a shorter pipe
  camper: { fires: [[0, 0, 1.1], [172, 1, 0.84], [360, 0, 0.98], [548, 1, 0.88]], pipes: [1.35, 1.05], ring: 0.6, muffler: 2100, body: [[150, 2, 1], [390, 2.6, 0.9], [1300, 2.6, 0.55]], loud: 1.2, unsteady: 0.19, clatter: 0.28, valves: 0.42, breath: 0.34, revs: [760, 1500, 2400, 3400, 4400] },
  bus: { fires: evenly(6, 1, (i) => [1.06, 0.97, 1, 1.04, 0.95, 1][i]), pipes: [3.4], ring: 0.55, muffler: 780, body: [[52, 1.6, 1.4], [118, 2, 1.1], [310, 2, 0.6], [1250, 1.8, 0.35]], loud: 1.5, unsteady: 0.08, clatter: 0.75, valves: 0.08, breath: 0.16, revs: [600, 1500, 2000] },
  truck: { fires: evenly(6, 1, (i) => [1.12, 0.92, 1, 1.08, 0.9, 1][i]), pipes: [2.7], ring: 0.62, muffler: 1250, body: [[46, 1.6, 1.5], [96, 2, 1.2], [240, 2.2, 0.8], [1050, 1.8, 0.45]], loud: 2.2, unsteady: 0.12, clatter: 0.9, valves: 0.08, breath: 0.2, revs: [540, 900, 1350, 1900, 2500] },
  scooter: { fires: [[0, 0, 1]], pipes: [0.72], ring: 0.6, muffler: 2600, body: [[310, 2.4, 0.9], [820, 3, 0.9], [1900, 3, 0.5]], loud: 1.4, unsteady: 0.14, valves: 0.26, breath: 0.2, revs: [1600, 3000, 4800, 6600, 8600] },
  motorcycle: { fires: [[0, 0, 1], [315, 0, 0.93]], pipes: [1.15], ring: 0.66, muffler: 2900, body: [[86, 1.8, 1.2], [215, 2.2, 1], [640, 2.4, 0.5]], loud: 2.4, unsteady: 0.13, valves: 0.16, breath: 0.2, revs: [800, 1600, 2700, 4100, 5600] }
};

function dice(seed) {
  let state = seed >>> 0;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// A resonance, as a step for one sample after the other
function resonance(rate, hz, sharp, level) {
  const w = 2 * Math.PI * Math.min(hz, rate * 0.42) / rate, a = Math.sin(w) / (2 * sharp), n = 1 + a, b = a / n * level * 2, c1 = -2 * Math.cos(w) / n, c2 = (1 - a) / n;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = b * (x - x2) - c1 * y1 - c2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}
const smoother = (rate, hz) => { const k = 1 - Math.exp(-2 * Math.PI * hz / rate); let y = 0; return (x) => (y += (x - y) * k); };

// Samples of `engine` at `rpm`; the end runs into the start
function renderEngine(rate, engine, rpm, seed = 1) {
  const length = Math.round(LAP * 120 / rpm * rate), degree = length / LAP / TURN, roll = dice(seed), hiss = dice(seed ^ 0x5bd1e995);
  const gas = engine.pipes.map(() => new Float32Array(length)), rush = new Float32Array(length), knock = new Float32Array(length);
  const rise = 0.00025 * rate + 7 * degree, fall = 0.0008 * rate + 26 * degree, reach = Math.min(length, Math.ceil(fall * 7)), hard = 0.0011 * rate, unsteady = engine.unsteady * Math.min(1, 1400 / rpm + 0.25);
  for (let lap = 0; lap < LAP; lap++) for (const [angle, pipe, strength] of engine.fires) {
    const push = strength * (1 + (roll() - 0.5) * 2 * unsteady), from = (lap * TURN + angle + (roll() - 0.5) * 9 * unsteady) * degree, first = Math.ceil(from), into = gas[pipe];
    for (let i = 0; i < reach; i++) {
      const t = first + i - from, at = (first + i + length) % length, flow = push * (1 - Math.exp(-t / rise)) * Math.exp(-t / fall);
      into[at] += flow;
      rush[at] += flow;
      if (engine.clatter && t < hard * 8) knock[at] += push * Math.exp(-t / hard);
    }
  }
  // Pipes: the pressure runs to the open end and comes back upside down
  const pipes = engine.pipes.map((m) => ({ line: new Float32Array(Math.max(2, Math.round(2 * m / 420 * rate))), at: 0, soft: smoother(rate, 2600), before: 0 }));
  const swallow = [smoother(rate, engine.muffler), smoother(rate, engine.muffler * 1.4)], body = engine.body.map(([hz, sharp, level]) => resonance(rate, hz, sharp, level));
  const low = resonance(rate, 0.055 * rate, 0.6, 1), click = [resonance(rate, 1700, 1.6, 1), resonance(rate, 3300, 2, 0.8)], tick = resonance(rate, 5200, 1.4, 1), idle = smoother(rate, 22);
  const out = new Float32Array(length), quick = Math.min(1, rpm / engine.revs.at(-1)), noises = Float32Array.from({ length }, () => hiss() * 2 - 1);
  let power = 0;
  for (let pass = 0; pass < 2; pass++) { // (the first one only gets everything ringing)
    power = 0;
    for (let i = 0; i < length; i++) {
      let sound = 0;
      for (let k = 0; k < pipes.length; k++) {
        const pipe = pipes[k], flow = gas[k][i], pressure = (flow - pipe.before) * rate / 9000 + flow * 0.12;
        pipe.before = flow;
        const back = pipe.soft(pipe.line[pipe.at]), y = pressure - back * engine.ring;
        pipe.line[pipe.at] = y;
        pipe.at = (pipe.at + 1) % pipe.line.length;
        sound += y;
      }
      const noise = noises[i];
      sound += low(noise) * rush[i] * engine.breath * (0.35 + quick);
      let whole = sound;
      for (const ring of body) whole += ring(sound);
      whole = swallow[1](swallow[0](Math.tanh(whole * engine.loud * 0.55)));
      if (engine.clatter) { const hit = noise * knock[i]; whole += (click[0](hit) + click[1](hit)) * engine.clatter * (1.1 - quick * 0.6); }
      whole += tick(noise * Math.min(1, rush[i])) * engine.valves * 0.4;
      whole -= idle(whole);
      out[i] = whole;
      power += whole * whole;
    }
  }
  const level = 0.26 / Math.max(1e-6, Math.sqrt(power / length));
  for (let i = 0; i < length; i++) out[i] = Math.tanh(out[i] * level * 0.9) / 0.9;
  return out;
}

export { ENGINES, LAP, renderEngine };
