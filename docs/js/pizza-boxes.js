import * as THREE from 'three/webgpu';
import { pizzaBox } from './pizza-model.js';
import { paintedMaterial } from './pizza-store-model.js';

const CAPACITY = 10;

// Pizza boxes in the air and in people's hands
function createPizzaBoxes(scene) {
  const mesh = new THREE.InstancedMesh(pizzaBox(), paintedMaterial(), CAPACITY);
  mesh.instanceMatrix.array.fill(0);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 1;
  scene.add(mesh);
  const flights = [], pose = new THREE.Object3D();
  let warmup = 3;

  return {
    throwBox(from, to, seconds, done) {
      flights.push({ from, to, seconds, done, age: 0 });
    },
    clear() { flights.length = 0; },
    // held: the boxes { x, y, z, heading } that people hold up
    update(dt, held) {
      let used = 0;
      const draw = (x, y, z, turn) => {
        if (used >= CAPACITY) return;
        pose.position.set(x, y, z);
        pose.rotation.y = turn;
        pose.updateMatrix();
        mesh.setMatrixAt(used++, pose.matrix);
      };
      for (const flight of [...flights]) {
        flight.age += dt;
        const t = Math.min(1, flight.age / flight.seconds);
        const a = typeof flight.from === 'function' ? flight.from() : flight.from, b = flight.to();
        if (t === 1) {
          flights.splice(flights.indexOf(flight), 1);
          flight.done();
        } else draw(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 0.9, a.z + (b.z - a.z) * t, t * Math.PI * 2);
      }
      for (const box of held) draw(box.x, box.y, box.z, box.heading);
      if (warmup > 0) warmup--;
      mesh.visible = used > 0 || warmup > 0;
      if (!used) return;
      mesh.count = used;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

export { createPizzaBoxes };
