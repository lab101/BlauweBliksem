import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './motorcycle-model.js';
import { pizzaBox } from './pizza-model.js';
import { createScooterMaterials } from './scooter-materials.js';
import { bodywork, handlebar, pizzaTrunk, fork, wheel, WHEEL, FRONT, REAR, TRUNK } from './scooter-model.js';
import { ScooterMotion, PIVOT } from './scooter-motion.js';
import { rider, GRIP } from './scooter-rider.js';

const MOST = 5; // pizzas

const painted = ([, geometry, hex]) => (hex === null ? geometry : paint(geometry, hex));

// A red delivery scooter with its driver, a box at the back and room for the pizzas on top. It leans into the turns.
function createPizzaScooter() {
  const { carState, materials, recolor } = createScooterMaterials();
  const mesh = (geometry, material) => {
    const part = new THREE.Mesh(geometry, materials[material]);
    part.castShadow = part.receiveShadow = true;
    return part;
  };
  // One mesh per material
  const assemble = (parts) => {
    const group = new THREE.Group(), kinds = new Set(parts.map(([material]) => material));
    for (const kind of kinds) group.add(mesh(mergeGeometries(parts.filter(([material]) => material === kind).map(painted)), kind));
    return group;
  };

  const fixed = [...bodywork(), ...pizzaTrunk()], steered = handlebar(), person = rider();
  const hull = mergeGeometries([...fixed, ...steered].map(painted));
  const body = assemble(fixed);
  const bars = assemble(steered.map(([material, geometry, hex]) => [material, geometry.translate(...PIVOT.map((v) => -v)), hex]));
  bars.position.set(...PIVOT);
  const head = assemble(person.head), badge = assemble(person.badge);
  body.add(bars, mesh(person.clothes, 'cloth'), head, badge);
  const { seat } = person;
  const driver = {
    pose({ bars: { quaternion }, ...how }) {
      seat.grips.forEach((grip, i) => grip.set(i ? -GRIP.x : GRIP.x, GRIP.y - PIVOT[1], GRIP.z - PIVOT[2]).applyQuaternion(quaternion).add(bars.position));
      person.pose(how);
      head.position.copy(seat.neck);
      head.quaternion.copy(seat.head);
      badge.position.copy(seat.chest);
      badge.quaternion.copy(seat.back);
    }
  };
  driver.pose({ bars });

  const stack = new THREE.Group(), boxShape = pizzaBox();
  for (let i = 0; i < MOST; i++) {
    const pizza = mesh(boxShape, 'matt');
    pizza.position.set(0, TRUNK.y + TRUNK.height / 2 + 0.036 + i * 0.075, TRUNK.z);
    pizza.rotation.y = (i % 3 - 1) * 0.12;
    stack.add(pizza);
  }
  body.add(stack);

  const wheels = [FRONT, REAR].map((z) => {
    const steerPivot = new THREE.Group(), tire = assemble(wheel());
    steerPivot.position.set(0, WHEEL, z);
    steerPivot.add(tire);
    if (z > 0) steerPivot.add(assemble(fork()));
    return { steerPivot, tire, isFront: z > 0 };
  });
  return {
    body, wheels, stack, headMesh: head, leans: true, carState, recolor, motion: new ScooterMotion({ body, bars, driver }),
    hull: { geometry: hull, wheels: [[0.03, FRONT, WHEEL, 0.06], [0.03, REAR, WHEEL, 0.06]] },
    lights: { headlight: [0.05, 0.985], zFront: 0.56 },
    rear: 1.02, front: 0.92, wheelbase: FRONT - REAR, wheelRadius: WHEEL, track: 0.02
  };
}

export { createPizzaScooter };
