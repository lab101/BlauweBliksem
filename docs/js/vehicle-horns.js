import { renderHorn } from './horn-synthesis.js';

// Plates of electric horns and bells of air horns: [Hz, sharpness, level]
const FLAT = [[1950, 5, 0.7], [2750, 7, 1], [3600, 8, 0.75], [5200, 6, 0.25]]; // bright, small cars
const SNAIL = [[900, 3, 0.8], [1700, 4, 0.9], [2500, 5, 0.6], [3300, 6, 0.25]]; // rounder, better cars
const TIN = [[2500, 6, 0.6], [3400, 9, 1.1], [4700, 9, 0.7]]; // the little one under a scooter
const COACH = [[420, 2.5, 1.1], [820, 3, 1], [1450, 3.5, 0.55], [2300, 4, 0.22]];
const LONG = [[300, 2.5, 1.2], [620, 3, 1.1], [1150, 3.5, 0.65], [1900, 4, 0.28]];

const pair = (low, high, plate, body = 0.5) => [{ kind: 'disc', hz: low, plate, body }, { kind: 'disc', hz: high, plate, body, level: 0.85 }];

const HORNS = {
  scooter: { seconds: 0.24, level: 0.3, drive: 0.9, units: [{ kind: 'disc', hz: 610, plate: TIN, body: 0.3, rough: 0.03, strike: 0.00016 }] },
  sports: { seconds: 0.36, level: 0.36, units: pair(420, 510, SNAIL, 0.55) },
  supercar: { seconds: 0.34, level: 0.36, drive: 1.1, units: pair(455, 575, SNAIL, 0.5) },
  sedan: { seconds: 0.4, level: 0.36, units: pair(405, 500, FLAT) },
  taxi: { seconds: 0.42, level: 0.36, units: pair(350, 440, FLAT, 0.55) },
  police: { seconds: 0.4, level: 0.36, units: pair(340, 420, SNAIL, 0.6) },
  minivan: { seconds: 0.4, level: 0.34, units: pair(390, 465, FLAT) },
  icecream: { seconds: 0.3, level: 0.33, units: pair(520, 655, SNAIL, 0.45) },
  suv: { seconds: 0.44, level: 0.37, units: pair(335, 415, SNAIL, 0.65) },
  van: { seconds: 0.44, level: 0.36, units: pair(330, 400, FLAT, 0.6) },
  pickup: { seconds: 0.48, level: 0.38, units: pair(300, 370, SNAIL, 0.75) },
  bus: { seconds: 0.85, level: 0.42, drive: 1.3, tail: 0.16, units: [
    { kind: 'trumpet', hz: 196, bell: COACH, build: 0.045, sharp: 0.17 }, { kind: 'trumpet', hz: 247, bell: COACH, build: 0.04, sharp: 0.17, level: 0.8 }] },
  monster: { seconds: 1.15, level: 0.48, drive: 1.5, tail: 0.2, units: [
    { kind: 'trumpet', hz: 116, bell: LONG, build: 0.075, sharp: 0.13, hiss: 0.16 }, { kind: 'trumpet', hz: 146, bell: LONG, build: 0.065, sharp: 0.13, hiss: 0.14, level: 0.9 },
    { kind: 'trumpet', hz: 174, bell: LONG, build: 0.06, sharp: 0.14, level: 0.7 }] }
};
const FADE = 0.02; // s
const ECHO = 0.5; // share that bounces off the street
const RATE = 32000; // Hz, plenty for a horn

// Sounds at once on every press: a new honk takes over from the last one, whose echo rings on
function createVehicleHorn(audio) {
  const ready = new Map();
  let last = null, made = null;

  // The sound of a vehicle's horn, worked out once
  function prepare(kind) {
    const { context } = audio;
    if (!context) return null;
    if (made !== context) ready.clear();
    made = context;
    const name = HORNS[kind] ? kind : 'sedan';
    if (!ready.has(name)) {
      const samples = renderHorn(RATE, { seed: 7, ...HORNS[name] }), buffer = context.createBuffer(1, samples.length, RATE);
      buffer.getChannelData(0).set(samples);
      ready.set(name, buffer);
    }
    return ready.get(name);
  }

  // Where the next honk goes, with the one before fading out
  function open(context, mix) {
    const now = context.currentTime;
    if (last) {
      last.gain.setValueAtTime(1, now);
      last.gain.linearRampToValueAtTime(0, now + FADE);
    }
    const out = last = context.createGain();
    out.connect(mix);
    if (audio.reflections) {
      const echo = context.createGain();
      echo.gain.value = ECHO;
      out.connect(echo).connect(audio.reflections);
    }
    return out;
  }

  // special: plays another horn into the place it is given
  function honk(kind, special) {
    const { context, mix } = audio;
    if (!audio.enabled || context?.state !== 'running' || !mix) return;
    const out = open(context, mix);
    if (special) {
      special(out);
      return;
    }
    const source = context.createBufferSource(), level = context.createGain();
    source.buffer = prepare(kind);
    // No two honks are quite the same
    source.playbackRate.value = 0.995 + Math.random() * 0.01;
    level.gain.value = (HORNS[kind] ?? HORNS.sedan).level;
    source.connect(level).connect(out);
    source.start();
    source.onended = () => level.disconnect();
  }

  return { honk, prepare };
}

export { createVehicleHorn, HORNS };
