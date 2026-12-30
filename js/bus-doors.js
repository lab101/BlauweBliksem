import * as THREE from 'three/webgpu';
import { float, mix, positionGeometry, smoothstep, step, vec3 } from 'three/tsl';
import { BUS_SPEC } from './bus.js';

const BUSES = 6, SIDE = -1.312, LOW = 0.41, HIGH = 2.43; // m
const WIDE = 1.45; // rad a leaf swings
const DOORWAYS = [BUS_SPEC.frontDoor, BUS_SPEC.rearDoor];

// Open doors on buses, drawn over the closed ones that are painted on: a view inside and two leaves for each.
// Call show() for each bus with its doors open every frame, then flush().
function createBusDoors(scene) {
  const [from, to] = BUS_SPEC.frontDoor, leaf = (to - from) / 2, tall = HIGH - LOW;
  const inside = new THREE.MeshBasicNodeMaterial();
  const y = positionGeometry.y, z = positionGeometry.z;
  const pole = step(z.sub(0.12).abs(), 0.018).mul(0.5), floorLit = step(y, 0.2);
  inside.colorNode = mix(mix(vec3(0.02, 0.024, 0.03), vec3(0.2, 0.19, 0.16), smoothstep(0.6, tall, y)), vec3(0.11, 0.115, 0.12), floorLit)
    .add(vec3(0.75, 0.55, 0.08).mul(pole)).add(vec3(0.8, 0.6, 0.05).mul(step(y, 0.05))).mul(float(0.9));
  const frame = new THREE.MeshStandardNodeMaterial({ roughness: 0.25, metalness: 0.4 });
  const rim = step(leaf / 2 - 0.05, z.sub(leaf / 2).abs()).max(step(tall / 2 - 0.07, y.sub(tall / 2).abs()));
  frame.colorNode = mix(vec3(0.05, 0.065, 0.075), vec3(0.025), rim);
  frame.roughnessNode = mix(float(0.08), float(0.5), rim);
  const opening = new THREE.InstancedMesh(new THREE.PlaneGeometry(to - from, tall).rotateY(-Math.PI / 2).translate(0, tall / 2, 0), inside, BUSES * 2);
  const leaves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, tall, leaf).translate(0, tall / 2, leaf / 2), frame, BUSES * 4);
  leaves.castShadow = true;
  for (const mesh of [opening, leaves]) {
    mesh.instanceMatrix.array.fill(0);
    mesh.count = 1;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const bus = new THREE.Matrix4(), part = new THREE.Matrix4(), turn = new THREE.Matrix4();
  let used = 0, warmup = 3;

  return {
    // open: 0-1
    show(x, y, z, yaw, open) {
      if (used >= BUSES || open <= 0) return;
      bus.makeRotationY(yaw).setPosition(x, y, z);
      const swing = WIDE * open * (2 - open);
      DOORWAYS.forEach(([rear, front], i) => {
        opening.setMatrixAt(used * 2 + i, part.makeTranslation(SIDE, LOW, (rear + front) / 2).premultiply(bus));
        // Hinged at both sides of the doorway
        [[rear, -swing], [front, Math.PI + swing]].forEach(([hinge, angle], k) => {
          part.makeTranslation(SIDE - 0.02, LOW, hinge).multiply(turn.makeRotationY(angle)).premultiply(bus);
          leaves.setMatrixAt(used * 4 + i * 2 + k, part);
        });
      });
      used++;
    },
    flush() {
      if (warmup > 0) warmup--;
      for (const [mesh, each] of [[opening, 2], [leaves, 4]]) {
        mesh.visible = used > 0 || warmup > 0;
        if (!used) continue;
        mesh.count = used * each;
        mesh.instanceMatrix.needsUpdate = true;
      }
      used = 0;
    }
  };
}

export { createBusDoors };
