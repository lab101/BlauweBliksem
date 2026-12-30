import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bodyParts, AXLE, LIFT, TYRE } from './monster-body.js';
import { frameParts, wheelParts, STACK, TRACK } from './monster-frame.js';
import { MonsterMotion } from './monster-motion.js';
import { createMonsterMaterials } from './monster-materials.js';
import { saved } from './saved.js';

const plain = ([, geometry]) => {
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  part.deleteAttribute('uv');
  return part;
};

// A lifted blue pickup on giant wheels, with bolts, a roll bar with lamps and upright exhausts
function createMonsterTruck() {
  const { carState, materials, recolor } = createMonsterMaterials();
  // One mesh per material
  const geometries = (name, make) => saved(`monster truck ${name}`, () => {
    const parts = make();
    return [...new Set(parts.map(([material]) => material))].map((kind) => [kind, mergeGeometries(parts.filter(([material]) => material === kind).map(plain))]);
  });
  const assemble = (merged) => {
    const group = new THREE.Group();
    for (const [kind, geometry] of merged) {
      const part = new THREE.Mesh(geometry, materials[kind]);
      part.castShadow = part.receiveShadow = true;
      group.add(part);
    }
    return group;
  };
  const wheel = geometries('wheel', wheelParts);
  const wheels = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([side, end]) => {
    const steerPivot = new THREE.Group(), tire = assemble(wheel);
    steerPivot.position.set(side * TRACK, TYRE, end * AXLE);
    steerPivot.add(tire);
    return { steerPivot, tire, isFront: end > 0 };
  });
  const body = assemble(geometries('body', () => [...bodyParts(), ...frameParts()]));
  return {
    body, wheels, carState, recolor, motion: new MonsterMotion(body),
    lights: { headlight: [0.7, LIFT + 0.73], zFront: 2.7 },
    rear: 2.86, front: 2.98, wheelbase: AXLE * 2, wheelRadius: TYRE, track: TRACK, stacks: STACK
  };
}

export { createMonsterTruck };
