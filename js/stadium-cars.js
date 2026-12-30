import * as THREE from 'three/webgpu';
import { BODY_SPECS, buildCarGeometry, carStyleCode, createLoftedCarMaterial } from './cars.js';
import { prand } from './random.js';
import { FLOOR, crushCars } from './stadium-layout.js';

const PAINTS = [0xb3221d, 0xd8a21a, 0x2b5f9e, 0x4d7a45, 0xc9c5b8, 0x8a4a22, 0x6d6f76, 0xe07a24];
const SQUASH = 0.13; // s

// The same car with its roof on its seats and its panels buckled
function crushed(source) {
  const g = source.clone(), { position } = g.attributes, belt = 0.72;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), n = Math.sin(x * 5.1 + z * 3.3) * 0.5 + Math.sin(z * 7.7 - x * 2.9) * 0.5;
    const low = y > belt ? belt - 0.1 + (y - belt) * 0.16 : y * 0.86, dent = y > 0.35 ? 0.07 * n * Math.min(1, (y - 0.35) * 3) : 0;
    position.setXYZ(i, x * (y > 0.3 ? 1.05 : 1.02) + 0.03 * Math.sin(z * 4), Math.max(0.03, low * (y > belt ? 0.9 : 1) + dent), z + 0.03 * Math.sin(y * 9 + x * 3));
  }
  g.computeVertexNormals();
  return g;
}

// Old cars between the ramps, to jump over or to drive flat
function createCrushCars(scene) {
  const n = crushCars.length, spec = BODY_SPECS.sedan, whole = buildCarGeometry(spec, true, []), material = createLoftedCarMaterial(spec);
  const paint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), state = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), color = new THREE.Color();
  crushCars.forEach((car, i) => {
    color.set(PAINTS[Math.floor(prand(i, 3) * PAINTS.length)]).multiplyScalar(0.7).toArray(paint.array, i * 3);
    state.array[i * 4 + 3] = carStyleCode({ trim: i % 3, wheel: i % 4, seed: 40 + i * 9 });
  });
  const meshes = [whole, crushed(whole)].map((g) => {
    g.setAttribute('paintColor', paint);
    g.setAttribute('carState', state);
    const mesh = new THREE.InstancedMesh(g, material, n);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });
  const pose = new THREE.Object3D(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  const show = () => crushCars.forEach((car, i) => {
    if (car.shown === car.flat) return;
    car.shown = car.flat;
    pose.position.set(car.x, FLOOR, car.z);
    pose.rotation.set(car.flat * (prand(i, 5) - 0.5) * 0.08, car.yaw, car.flat * (prand(i, 6) - 0.5) * 0.12);
    // Down to about where the crushed one takes over
    pose.scale.set(1, car.flat < 1 ? 1 - car.flat * 0.5 : 1, 1);
    pose.updateMatrix();
    meshes[0].setMatrixAt(i, car.flat < 1 ? pose.matrix : none);
    meshes[1].setMatrixAt(i, car.flat < 1 ? none : pose.matrix);
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  });
  show();
  // For culling: around them all, crushed or not
  for (const mesh of meshes) {
    mesh.boundingSphere = new THREE.Box3().setFromPoints(crushCars.map((c) => new THREE.Vector3(c.x, 1, c.z))).getBoundingSphere(new THREE.Sphere());
    mesh.boundingSphere.radius += 3;
  }
  return {
    meshes,
    update(dt) {
      for (const car of crushCars) if (car.hit && car.flat < 1) car.flat = Math.min(1, car.flat + dt / SQUASH);
      show();
    },
    restore() {
      for (const car of crushCars) {
        car.hit = false;
        car.flat = 0;
      }
    }
  };
}

export { createCrushCars };
