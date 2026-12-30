import * as THREE from 'three/webgpu';
import { BODY_SPECS, buildCarGeometry, buildLightbarGeometry, buildSteerableWheelGeo, carStyleCode, createCarWheelMaterial, createLightbarMaterial, createLoftedCarMaterial } from './cars.js';
import { createContactShadowMaterial } from './tsl-materials.js';

const spec = BODY_SPECS.sedan;

// Draws all police cars at once: body, light bar, wheels and shadow
function createPoliceFleet(scene, capacity) {
  const style = carStyleCode({ livery: 1, trim: 2, wheel: 3 });
  const white = new THREE.Color(0xf6f9fc);
  const shell = buildCarGeometry(spec, false, 0);
  const paint = new Float32Array(capacity * 3), lamps = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  for (let i = 0; i < capacity; i++) {
    white.toArray(paint, i * 3);
    lamps.array[i * 4 + 3] = style;
  }
  shell.setAttribute('paintColor', new THREE.InstancedBufferAttribute(paint, 3));
  shell.setAttribute('carState', lamps);
  const around = new THREE.Sphere(new THREE.Vector3(), 12);
  const instanced = (geometry, material, count, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.array.fill(0);
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.boundingSphere = around;
    scene.add(mesh);
    return mesh;
  };
  const wheelMaterial = createCarWheelMaterial({ style, wheelRadius: spec.wheelRadius });
  const bodies = instanced(shell, createLoftedCarMaterial(spec), capacity);
  const bars = instanced(buildLightbarGeometry(spec), createLightbarMaterial(), capacity);
  const wheels = [-1, 1].map((side) => instanced(buildSteerableWheelGeo(spec, side), wheelMaterial, capacity * 2));
  const shadows = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), createContactShadowMaterial(), capacity, false);
  shadows.renderOrder = 998;

  const root = new THREE.Object3D(), part = new THREE.Object3D(), matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  root.rotation.order = part.rotation.order = 'YXZ';
  let warmup = 3;

  function draw(cars) {
    around.makeEmpty();
    for (const car of cars) around.expandByPoint(point.set(car.x, car.y, car.z));
    around.radius = Math.max(0, around.radius) + 5;
    cars.forEach((car, i) => {
      root.position.set(car.x, car.y, car.z);
      root.rotation.set(car.footing.pitch, car.heading, car.footing.roll);
      root.scale.set(1, 1, 1);
      root.updateMatrix();
      part.scale.set(1, 1, 1);
      part.position.set(0, 0, 0);
      part.rotation.set(car.pitch, 0, car.rolled);
      part.updateMatrix();
      matrix.multiplyMatrices(root.matrix, part.matrix);
      bodies.setMatrixAt(i, matrix);
      bars.setMatrixAt(i, matrix);
      lamps.array[i * 4] = car.braking ? 1 : 0;
      wheels.forEach((mesh, k) => {
        for (const front of [0, 1]) {
          part.position.set((k * 2 - 1) * spec.wheelX, spec.wheelRadius + car.footing.offset((front ? 0 : 2) + k, spec.wheelX, spec.wheelZ), (front * 2 - 1) * spec.wheelZ);
          part.rotation.set(car.roll, front * car.steer, 0);
          part.updateMatrix();
          mesh.setMatrixAt(i * 2 + front, matrix.multiplyMatrices(root.matrix, part.matrix));
        }
      });
      part.position.set(0, 0.025, (spec.zFront + spec.zRear) / 2);
      part.rotation.set(0, 0, 0);
      part.scale.set(2.2, 1, spec.zFront - spec.zRear + 0.55);
      part.updateMatrix();
      shadows.setMatrixAt(i, matrix.multiplyMatrices(root.matrix, part.matrix));
    });
    if (warmup > 0) warmup--;
    for (const mesh of [bodies, bars, shadows, ...wheels]) {
      mesh.visible = cars.length > 0 || warmup > 0;
      if (!cars.length) continue;
      mesh.count = cars.length * (wheels.includes(mesh) ? 2 : 1);
      mesh.instanceMatrix.needsUpdate = true;
    }
    lamps.needsUpdate = cars.length > 0;
  }

  return { draw, shell, spec };
}

export { createPoliceFleet };
