import { If, abs, color, float, fract, length, max, min, mix, select, step, vec3 } from 'three/tsl';
import { throughGlass } from './cars.js';
import { seatedPerson } from './car-occupants.js';

// Inside the cab, traced through its glass: two seats, the dashboard with a cup and a clipboard, a big wheel, the
// driver, sometimes a mate, and a bright vest on its hook
// dress: colours the driver always has (cloth, hair). glass: [lowest, highest, rearmost, foremost] of the side windows, top of the windscreen
const TRUCK = { WALL: 1.1, FLOOR: 1.15, CEILING: 2.92, BACK: 2.42, FRONT: 4.24, DASH: 1.76, SEAT: 2.72, BELT: 1.86, X: 0.56, glass: [1.76, 2.72, 2.96, 3.84, 2.79], vest: true };
const far = float(1e4);

const tracedCab = ({ WALL, FLOOR, CEILING, BACK, FRONT, DASH, SEAT, BELT, X, glass, vest: hung = false, mate = 0.5, dress = {} }) => (o, d, hash) => {
  const worn = Object.fromEntries(Object.entries(dress).map(([part, hex]) => [part, color(hex)]));
  const sgn = step(0, d).mul(2).sub(1), inv = vec3(1).div(d.add(sgn.mul(1e-5))), ahead = (t) => select(t.greaterThan(0), t, far);
  const tSide = ahead(sgn.x.mul(WALL).sub(o.x).mul(inv.x)), tUp = ahead(select(d.y.greaterThan(0), float(CEILING), float(FLOOR)).sub(o.y).mul(inv.y)), tEnd = ahead(select(d.z.greaterThan(0), float(FRONT), float(BACK)).sub(o.z).mul(inv.z));
  const best = min(tSide, min(tUp, tEnd)).toVar(), h = o.add(d.mul(best)), side = step(tSide, min(tUp, tEnd)), up = step(tUp, min(tSide, tEnd)).mul(side.oneMinus()), end = side.add(up).oneMinus();
  const windows = side.mul(step(glass[0], h.y)).mul(step(h.y, glass[1])).mul(step(glass[2], h.z)).mul(step(h.z, glass[3])).add(end.mul(step(0, d.z)).mul(step(DASH, h.y)).mul(step(h.y, glass[4])));
  const vest = float(hung ? 1 : 0).mul(step(abs(h.x.add(0.05)), 0.17).mul(step(abs(h.y.sub(2.15)), 0.3))).mul(end).mul(step(d.z, 0)), stripe = step(abs(abs(h.x.add(0.05)).sub(0.09)), 0.022);
  const lining = mix(mix(vec3(0.16, 0.155, 0.15), vec3(0.3, 0.29, 0.27), up.mul(step(0, d.y))), mix(vec3(0.95, 0.34, 0.03), vec3(0.8, 0.82, 0.75), stripe), vest);
  const col = vec3(mix(lining.mul(0.42), throughGlass(d).mul(0.85), windows)).toVar();
  const hit = (t, c) => { const nearer = step(t, best); best.assign(mix(best, t, nearer)); col.assign(mix(col, c.mul(0.42), nearer)); };
  const block = (lo, hi) => {
    const a = vec3(...lo).sub(o).mul(inv), b = vec3(...hi).sub(o).mul(inv), near = max(max(min(a.x, b.x), min(a.y, b.y)), min(a.z, b.z)), off = min(min(max(a.x, b.x), max(a.y, b.y)), max(a.z, b.z));
    return select(near.lessThan(off).and(near.greaterThan(0)), near, far);
  };
  hit(block([-WALL, DASH - 0.46, FRONT - 0.52], [WALL, DASH, FRONT]), vec3(0.035));
  hit(block([X - 0.34, DASH, FRONT - 0.48], [X + 0.34, DASH + 0.08, FRONT - 0.24]), vec3(0.022));
  hit(block([-0.62, DASH, FRONT - 0.4], [-0.4, DASH + 0.012, FRONT - 0.12]), vec3(0.75, 0.73, 0.66));
  hit(block([0.02, DASH, FRONT - 0.38], [0.09, DASH + 0.11, FRONT - 0.31]), vec3(0.85, 0.84, 0.8));
  for (const x of [X, -X]) {
    hit(block([x - 0.25, BELT - 0.51, SEAT - 0.12], [x + 0.25, BELT + 0.14, SEAT]), mix(vec3(0.06, 0.08, 0.12), vec3(0.17, 0.05, 0.04), step(0.5, fract(hash.mul(3.3)))));
    hit(block([x - 0.13, BELT + 0.17, SEAT - 0.1], [x + 0.13, BELT + 0.38, SEAT - 0.01]), vec3(0.05));
  }
  const c = vec3(X, BELT + 0.0, SEAT + 0.66), tilt = vec3(0, 0.72, -0.694), den = d.dot(tilt), t = ahead(c.sub(o).dot(tilt).div(select(abs(den).greaterThan(1e-4), den, float(1e-4)))), at = o.add(d.mul(t)).sub(c), r = length(at);
  hit(select(step(abs(r.sub(0.23)), 0.018).add(step(r, 0.07)).add(step(abs(at.x), 0.02).add(step(abs(at.y), 0.015)).mul(step(r, 0.23))).greaterThan(0.5), t, far), vec3(0.012));
  seatedPerson({ o, d, hit, x: X, y: BELT, z: SEAT, pick: fract(hash.mul(11.7)), wheel: [X, BELT, SEAT + 0.62], dress: worn });
  If(hash.greaterThan(1 - mate), () => { seatedPerson({ o, d, hit, x: -X, y: BELT, z: SEAT, pick: fract(hash.mul(17.9)) }); });
  return col;
};
const truckCabin = tracedCab(TRUCK);

export { tracedCab, truckCabin };
