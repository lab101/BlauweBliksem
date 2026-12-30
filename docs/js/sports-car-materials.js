import * as THREE from 'three/webgpu';
import { abs, color, float, fwidth, length, max, min, mix, normalGeometry, positionGeometry, smoothstep, step, uniform, vec2 } from 'three/tsl';
import { metallicPaint } from './car-paint.js';
import { streetMirror } from './street-mirror.js';
import { wornCar } from './car-wear.js';
import { ARCH } from './sports-car-body.js';
import { AXLE, WHEEL_RADIUS } from './sports-car-wheel.js';

const bodyColor = uniform(new THREE.Color(0xb80d0d));
const SEED = 54 / 256;

// Paint with the wheel arches cut out and the door and bonnet gaps drawn in.
function createPaint() {
  const p = positionGeometry;
  const x = abs(p.x);
  const fromAxle = length(vec2(abs(p.z).sub(AXLE), p.y.sub(WHEEL_RADIUS)));
  const side = step(0.74, x).mul(step(0.27, p.y));
  const front = abs(p.z.sub(0.62).add(float(0.8).sub(p.y).mul(0.12)));
  const back = abs(p.z.add(0.5).sub(float(0.8).sub(p.y).mul(0.25)));
  const sill = max(abs(p.y.sub(0.27)), step(0.62, p.z).add(step(p.z, -0.4)));
  const bonnet = max(abs(x.sub(0.5).sub(p.z.mul(0.03))), step(p.z, 0.9).add(step(2.0, p.z)).add(step(p.y, 0.45)));
  const gap = min(mix(1.0, min(min(front, back), sill), side), bonnet);
  const line = smoothstep(0.003, max(fwidth(gap), 0.0015).add(0.003), gap);

  const w = length(fwidth(p)), n = normalGeometry, seed = float(SEED);
  const worn = wornCar({ base: bodyColor, p, n, w, seed, ends: [2.28, -2.22], low: 0.2 });
  const paint = metallicPaint(worn.color.mul(mix(0.12, 1.0, line)), { side: THREE.DoubleSide });
  paint.maskNode = x.greaterThan(0.5).and(p.y.lessThan(0.85)).and(fromAxle.lessThan(ARCH)).not();
  return paint;
}

// carState: x lights the brake lamps, w the reverse lamps (see updateCar in controllers.js).
function createSportsCarMaterials(paint = createPaint()) {
  const glass = new THREE.MeshPhysicalNodeMaterial({ color: 0x07090b, roughness: 0.04, clearcoat: 1 });
  glass.aoNode = streetMirror();
  const carState = uniform(new THREE.Vector4());
  const standard = (hex, roughness, metalness = 0, side = THREE.FrontSide) => (
    new THREE.MeshStandardNodeMaterial({ color: hex, roughness, metalness, side })
  );
  const lamp = standard(0xffffff, 0.08);
  lamp.emissiveNode = color(0xdfeaff).mul(1.6);
  const tail = standard(0x5a0505, 0.2);
  tail.emissiveNode = color(0xff0602).mul(mix(0.5, 3.2, carState.x));
  const reverse = standard(0xd8dade, 0.2);
  reverse.emissiveNode = color(0xffffff).mul(carState.w.mul(2.5));
  return {
    carState,
    materials: {
      paint,
      glass,
      carbon: standard(0x111214, 0.5, 0.2),
      black: standard(0x050506, 0.85),
      liner: standard(0x050506, 0.85, 0, THREE.BackSide),
      rubber: standard(0x141415, 0.92),
      alloy: standard(0x8f949a, 0.28, 1, THREE.DoubleSide),
      disc: standard(0x77797c, 0.35, 1),
      caliper: standard(0xd9a514, 0.4),
      chrome: standard(0xd5d8db, 0.15, 1),
      hook: standard(0xd01818, 0.5),
      lamp,
      tail,
      reverse
    }
  };
}

export { createSportsCarMaterials, bodyColor };
