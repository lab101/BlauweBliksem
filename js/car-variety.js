import { abs, cos, float, floor, fract, max, min, mix, sin, smoothstep, step, vec3 } from 'three/tsl';

// What tells cars with the same body apart, all from the car's own number (0..255).
// low, high: furthest the suspension goes down and up (m); roof: how much lower and higher the windows get, as a part of
// their height; matt, old, load: share of the cars with matt paint, with rust and patches, and with something on the roof
const VARIETY = {
  sedan: { low: -0.035, high: 0.02, roof: [-0.09, 0.05], matt: 0.16, old: 0, load: 0.1, loads: ['box', 'boards', 'luggage', 'tree', 'bike', 'mattress'] },
  taxi: { low: 0, high: 0, roof: [0, 0], matt: 0, old: 0, load: 0, loads: [] },
  suv: { low: -0.04, high: 0.13, roof: [-0.13, 0.07], matt: 0.34, old: 0.6, load: 0.1, loads: ['basket', 'boards', 'box', 'canoe', 'bike', 'luggage', 'tree'] },
  minivan: { low: -0.04, high: 0.05, roof: [-0.08, 0.1], matt: 0.2, old: 0.5, load: 0.1, loads: ['sofa', 'box', 'canoe', 'luggage', 'bike', 'mattress', 'tree'] },
  pickup: { low: -0.05, high: 0.17, roof: [-0.14, 0.05], matt: 0.36, old: 0.65, load: 0.1, loads: ['basket', 'canoe', 'ladder', 'boards', 'tree'] },
  van: { low: -0.04, high: 0.07, roof: [-0.2, 0.12], matt: 0.22, old: 0.6, load: 0.1, loads: ['ladder', 'canoe', 'basket', 'mattress'] }
};
const LIFT = 0.7236, ROOF = 0.4517, LOAD = 0.618034, MATT = 0.5497, OLD = 0.2873, TINT = 0.8391, PANES = 0.3319, HUE = 0.2711, AERIAL = 0.3771, SPOILER = 0.7549;

const part = (number, k) => (number * k) % 1;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// How much higher a car stands (m)
function carLift(kind, number) {
  const { low, high } = VARIETY[kind], r = part(number, LIFT);
  return smooth(0.28, 0, r) * low + smooth(0.6, 1, r) * high;
}

// What a car carries, as names
function carriedNames(kind, number) {
  const { load, loads } = VARIETY[kind], r = part(number, LOAD);
  const list = r < load ? [loads[Math.floor(r / load * loads.length)], 'bars'] : [];
  if (list[0] === 'bike') list.push('tyres');
  if (part(number, AERIAL) > 0.55) list.push('antenna');
  if (part(number, SPOILER) > 0.84) list.push('spoiler');
  return list;
}

const roll = (number, k) => fract(number.mul(k));

// 1 for what the car with this number carries; is: gives 1 on the parts of a name
function carriedMask(kind, number, is) {
  const { load, loads } = VARIETY[kind], r = roll(number, LOAD);
  let kept = max(is('antenna').mul(step(0.55, roll(number, AERIAL))), is('spoiler').mul(step(0.84, roll(number, SPOILER))));
  if (loads.length) {
    const which = floor(r.div(load).mul(loads.length));
    loads.forEach((name, i) => { kept = max(kept, (name === 'bike' ? max(is(name), is('tyres')) : is(name)).mul(step(abs(which.sub(i)), 0.25))); });
    kept = max(kept, is('bars').mul(step(r, load)));
  }
  return kept;
}

// How far (m) a place at height y moves up, with the belt and the roof at these heights. A car's own suspension only
// counts for the traffic: the player's stands on its wheels already
function shapeShift(kind, number, y, belt, roof, onWheel, lifted) {
  const { low, high, roof: [down, up] } = VARIETY[kind];
  const r = roll(number, LIFT), h = roll(number, ROOF);
  const lift = lifted ? smoothstep(0.28, 0, r).mul(low).add(smoothstep(0.6, 1, r).mul(high)).mul(onWheel.oneMinus()) : float(0);
  const taller = smoothstep(0.3, 0, h).mul(down).add(smoothstep(0.65, 1, h).mul(up));
  return lift.add(min(max(y.sub(belt), 0), roof - belt).mul(taller));
}

// Matt: 1 without any shine, about 0.5 for satin
function mattPaint(kind, number) {
  const { matt } = VARIETY[kind], r = roll(number, MATT);
  return matt ? step(r, matt).add(step(matt, r).mul(step(r, matt * 1.5)).mul(0.45)) : float(0);
}

const agedShare = (kind, number) => {
  const { old } = VARIETY[kind], r = roll(number, OLD);
  return old ? smoothstep(old, old * 0.35, r) : float(0);
};

// The glass: how it is tinted in front and behind, and what became of the windows behind the doors
function windowStyle(kind, number, rear, privacy) {
  const r = roll(number, TINT), q = roll(number, PANES);
  const clear = vec3(0.6, 0.66, 0.64), dark = vec3(0.12, 0.13, 0.135), bronze = vec3(0.5, 0.36, 0.22), blue = vec3(0.24, 0.42, 0.62);
  let behind = privacy ? vec3(0.17, 0.19, 0.19) : clear;
  behind = mix(behind, dark, step(r, 0.3));
  behind = mix(behind, bronze, step(0.62, r).mul(step(r, 0.72)));
  behind = mix(behind, blue, step(0.72, r).mul(step(r, 0.82)));
  behind = mix(behind, clear, step(0.82, r));
  const front = mix(clear, mix(clear, behind, 0.6), step(r, 0.12).add(step(0.62, r).mul(step(r, 0.82))));
  const work = kind === 'suv' || kind === 'minivan';
  return {
    tint: mix(front, behind, rear),
    shut: work ? step(q, 0.14) : float(0), // panels in place of the glass
    barred: work ? step(0.14, q).mul(step(q, 0.28)) : float(0),
    skylight: kind === 'van' ? float(0) : step(0.6, q),
    glazed: kind === 'van' ? step(q, 0.36) : float(0) // a van with windows all along
  };
}

const paintOf = (h) => {
  const wave = cos(vec3(h, h.add(0.33), h.add(0.67)).mul(6.283)).mul(0.48).add(0.5);
  return mix(vec3(wave.x.add(wave.y).add(wave.z).div(3)), wave, 0.78).pow(2).mul(0.42).add(0.015);
};

// The colour of what is on the roof; top: height of the roof; is: gives 1 on the parts of a name
function loadPaint({ number, p, top, is }) {
  const own = paintOf(roll(number, HUE)), other = paintOf(roll(number, HUE).add(0.45)), black = vec3(0.012), steel = vec3(0.42, 0.44, 0.46);
  const above = (h) => step(top + h, p.y), right = step(0, p.x);
  const strap = step(abs(fract(p.z.mul(1.6)).sub(0.5)), 0.035);
  const bag = mix(mix(own, other, right), vec3(0.13, 0.05, 0.02), above(0.27)).mul(step(abs(fract(p.x.mul(4)).sub(0.5)), 0.05).mul(-0.6).add(1));
  const board = mix(mix(vec3(0.75, 0.72, 0.62), own, right), mix(other, vec3(0.8), right), step(abs(abs(p.x).sub(0.29)), 0.045));
  const cans = mix(own, black, step(abs(fract(p.y.mul(9)).sub(0.5)), 0.08));
  const paints = {
    box: mix(vec3(0.012, 0.013, 0.015), mix(own, vec3(0.6), step(0.5, roll(number, 0.917))), step(0.45, roll(number, 0.1931))),
    luggage: bag,
    boards: board,
    canoe: mix(own, vec3(0.55, 0.5, 0.42), step(abs(p.x), 0.025)),
    bike: own,
    tyres: black,
    mattress: mix(mix(vec3(0.62, 0.6, 0.55), own.mul(0.6).add(0.25), step(0.5, fract(p.x.mul(6)))), black, strap),
    tree: mix(vec3(0.008, 0.05, 0.015), vec3(0.03, 0.12, 0.03), sin(p.x.mul(131).add(p.y.mul(37))).mul(sin(p.z.mul(83).add(p.y.mul(149)))).mul(0.5).add(0.5)),
    ladder: mix(steel, vec3(0.62, 0.27, 0.03), right),
    sofa: own.mul(0.7),
    basket: mix(black, cans, above(0.03).mul(step(abs(p.x.add(0.255)), 0.2)))
  };
  return { paints, black, own };
}

export { VARIETY, carLift, carriedNames, carriedMask, shapeShift, mattPaint, agedShare, windowStyle, loadPaint };
