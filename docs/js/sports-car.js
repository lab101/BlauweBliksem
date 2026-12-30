import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bodyParts } from './sports-car-body.js';
import { createSportsCarMaterials } from './sports-car-materials.js';
import { AXLE, WHEEL_RADIUS, wheelParts } from './sports-car-wheel.js';

const TRACK_WIDTH = 0.82;

// One geometry per material, so the whole car takes few draw calls.
function mergeParts(parts) {
  const byMaterial = new Map();
  for (const [material, part] of parts) {
    const geometry = part.index ? part.toNonIndexed() : part;
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    }
    if (!byMaterial.has(material)) byMaterial.set(material, []);
    byMaterial.get(material).push(geometry);
  }
  return [...byMaterial].map(([material, geometries]) => [material, mergeGeometries(geometries)]);
}

// A body to put on the suspension and four wheels that steer and spin, one mesh for each material
function assembleCar({ bodyParts, wheelParts, materials, carState, track, axle, radius }) {
  const assemble = (parts) => {
    const group = new THREE.Group();
    for (const [material, geometry] of parts) group.add(new THREE.Mesh(geometry, materials[material]));
    return group;
  };

  const wheels = [[-1, axle], [1, axle], [-1, -axle], [1, -axle]].map(([side, z]) => {
    const { spin, caliper } = wheelParts(side, z > 0);
    const steerPivot = new THREE.Group();
    steerPivot.position.set(side * track, radius, z);
    const tire = assemble(mergeParts(spin));
    steerPivot.add(tire, new THREE.Mesh(caliper, materials.caliper));
    return { steerPivot, tire, isFront: z > 0 };
  });
  return { body: assemble(mergeParts(bodyParts())), wheels, carState, materials };
}

// The player's sports car
const createSportsCar = () => ({
  ...assembleCar({ bodyParts, wheelParts, track: TRACK_WIDTH, axle: AXLE, radius: WHEEL_RADIUS, ...createSportsCarMaterials() }),
  lights: { headlight: [0.655, 0.62], zFront: 2.1 }
});

export { assembleCar, createSportsCar };
