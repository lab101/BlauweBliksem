import * as THREE from 'three/webgpu';
import { abs, float, fwidth, length, max, min, mix, normalGeometry, positionGeometry, smoothstep, step, uniform, vec2 } from 'three/tsl';
import { metallicPaint } from './car-paint.js';
import { wornCar } from './car-wear.js';
import { ARCH, AXLE, NOSE, TAIL, WHEEL_RADIUS } from './supercar-lines.js';

const PEARL = 0xe9e7e1;
const supercarColor = uniform(new THREE.Color(PEARL));

// Paint with the wheel arches cut out and the gaps of the doors and the bonnet drawn in
function createSupercarPaint() {
  const p = positionGeometry, x = abs(p.x);
  const fromAxle = length(vec2(abs(p.z).sub(AXLE), p.y.sub(WHEEL_RADIUS)));
  const side = step(0.68, x).mul(step(0.25, p.y));
  const front = abs(p.z.sub(0.74).add(p.y.sub(0.5).mul(0.5))), back = abs(p.z.add(0.36).add(p.y.sub(0.5).mul(0.35)));
  const sill = max(abs(p.y.sub(0.25)), step(0.8, p.z).add(step(p.z, -0.36)));
  const bonnet = max(abs(x.sub(0.45).sub(p.z.sub(1.5).mul(-0.12))), step(p.z, 1.24).add(step(2.12, p.z)).add(step(p.y, 0.42)));
  // The lid over the engine and the seam of the rear bumper
  const lid = max(abs(x.sub(0.66).add(p.z.add(1.6).mul(0.12))), step(-1.05, p.z).add(step(p.z, -2.2)).add(step(p.y, 0.8))), bumper = max(abs(p.z.add(1.9).add(p.y.sub(0.5).mul(0.2))), step(0.74, p.y).add(step(x, 0.6)));
  const gap = min(min(mix(1, min(min(front, back), sill), side), bonnet), min(lid, bumper));
  const line = smoothstep(0.003, max(fwidth(gap), 0.0015).add(0.003), gap);
  const worn = wornCar({ base: supercarColor, p, n: normalGeometry, w: length(fwidth(p)), seed: float(21 / 256), ends: [NOSE, TAIL], low: 0.17 });
  const paint = metallicPaint(worn.color.mul(mix(0.12, 1, line)), { side: THREE.DoubleSide });
  paint.maskNode = x.greaterThan(0.78).and(p.y.lessThan(0.82)).and(fromAxle.lessThan(ARCH)).not();
  return paint;
}

export { createSupercarPaint, supercarColor, PEARL };
