import * as THREE from 'three/webgpu';
import { abs, color, float, fwidth, length, max, min, mix, normalGeometry, positionGeometry, smoothstep, step, uniform, vec2 } from 'three/tsl';
import { metallicPaint } from './car-paint.js';
import { stickers } from './car-stickers.js';
import { wornCar } from './car-wear.js';
import { ARCH, AXLE, LIFT, TYRE } from './monster-body.js';

const BLUE = 0x0b5cff, YELLOW = 0xffd42e;
const mainColor = uniform(new THREE.Color(BLUE)), secondColor = uniform(new THREE.Color(YELLOW));

// Paint with the wheel arches cut out, the gaps of the doors and a thin yellow line
function createPaint() {
  const p = positionGeometry, x = abs(p.x), y = p.y.sub(LIFT);
  const fromAxle = length(vec2(abs(p.z).sub(AXLE), p.y.sub(TYRE)));
  const side = step(0.8, x).mul(step(y, 1));
  const doors = min(abs(p.z.sub(0.62)), abs(p.z.add(0.66)));
  const sill = max(abs(y.sub(0.5)), step(0.62, p.z).add(step(p.z, -0.66)));
  const gap = mix(1, min(doors, sill), side.mul(step(0.5, y)));
  const line = smoothstep(0.003, max(fwidth(gap), 0.0015).add(0.004), gap);
  const stripe = smoothstep(0.012, 0.009, abs(y.sub(0.88))).mul(step(0.86, x));
  const w = length(fwidth(p)), n = normalGeometry, seed = float(58 / 256);
  const worn = wornCar({ base: mix(mainColor, secondColor, stripe), p, n, w, seed, ends: [2.74, -2.72], low: LIFT + 0.4 });
  const back = stickers({ p, n, w, seed, spots: [{ on: 'back', at: [0.52, LIFT + 0.84, 0.2, 0.1], share: 1 }] });
  const paint = metallicPaint(mix(worn.color, back.color, back.cover).mul(mix(0.12, 1, line)), { side: THREE.DoubleSide });
  paint.maskNode = x.greaterThan(0.5).and(x.lessThan(0.965)).and(fromAxle.lessThan(ARCH)).not();
  return paint;
}

// carState: x lights the brake lamps, w the reverse lamps
function createMonsterMaterials() {
  const carState = uniform(new THREE.Vector4());
  const standard = (hex, roughness, metalness = 0, side = THREE.FrontSide) => new THREE.MeshStandardNodeMaterial({ color: hex, roughness, metalness, side });
  const lamp = standard(0xfff6d8, 0.1);
  lamp.emissiveNode = color(0xfff0c0).mul(1.6);
  const tail = standard(0x5a0505, 0.2);
  tail.emissiveNode = color(0xff0602).mul(mix(0.5, 3.2, carState.x));
  const reverse = standard(0xd8dade, 0.2);
  reverse.emissiveNode = color(0xffffff).mul(carState.w.mul(2.5));
  const gloss = (hex) => new THREE.MeshPhysicalNodeMaterial({ color: hex, metalness: 0.2, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 });
  const blue = gloss(BLUE), yellow = gloss(YELLOW);
  return {
    carState,
    recolor([main, second]) {
      for (const paint of [mainColor.value, blue.color]) paint.set(main);
      for (const paint of [secondColor.value, yellow.color]) paint.set(second);
    },
    materials: {
      paint: createPaint(), lamp, tail, reverse, blue, yellow,
      glass: new THREE.MeshPhysicalNodeMaterial({ color: 0x07090b, roughness: 0.04, clearcoat: 1 }),
      chrome: standard(0xd5d8db, 0.16, 1, THREE.DoubleSide),
      steel: standard(0x2b3038, 0.45, 0.6),
      black: standard(0x0b0b0d, 0.7, 0, THREE.DoubleSide),
      dark: standard(0x08090b, 0.8, 0, THREE.DoubleSide),
      liner: standard(0x060607, 0.9, 0, THREE.DoubleSide),
      amber: standard(0xff8a1c, 0.25),
      rubber: standard(0x141415, 0.9, 0, THREE.DoubleSide)
    }
  };
}

export { createMonsterMaterials };
