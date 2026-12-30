import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MOST = 1200, FADING = 60; // the oldest shrink away before their place is needed again
const APART = 0.42; // m driven for each flower
const REACH = 260; // m from the player
const GRAVITY = 5.5;
const TINTS = [0xffffff, 0xff7eb6, 0xffd23c, 0xff8a3c, 0xb48cff, 0x7fd4ff, 0xff5d6c].map((hex) => new THREE.Color(hex));

// Five petals round a yellow heart, lying down
function flowerGeometry() {
  const paint = (shape, hex) => {
    const flat = shape.index ? shape.toNonIndexed() : shape, tint = new THREE.Color(hex), colors = new Float32Array(flat.attributes.position.count * 3);
    flat.deleteAttribute('uv');
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    return flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  };
  const petals = [0, 1, 2, 3, 4].map((i) => {
    const petal = new THREE.CircleGeometry(0.5, 9).scale(0.62, 1, 1).translate(0, 0.55, 0).rotateX(-Math.PI / 2), p = petal.attributes.position;
    // Cupped, with the tips a little up
    for (let k = 0; k < p.count; k++) p.setY(k, 0.16 * p.getZ(k) ** 2 + 0.35 * p.getX(k) ** 2);
    petal.computeVertexNormals();
    return paint(petal.rotateY(i / 5 * Math.PI * 2), 0xffffff);
  });
  return mergeGeometries([...petals, paint(new THREE.SphereGeometry(0.23, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.03, 0), 0xffb000)]);
}

// Flowers that puff out of an exhaust, come down and stay on the road. vans: traffic with a `pipe`
function createFlowerTrail({ scene, vans, groundAt, player }) {
  const mesh = new THREE.InstancedMesh(flowerGeometry(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }), MOST);
  mesh.instanceMatrix.array.fill(0);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  for (let i = 0; i < MOST; i++) mesh.setColorAt(i, TINTS[i % TINTS.length]);
  scene.add(mesh);
  const flowers = Array.from({ length: MOST }, () => ({ live: false })), flying = new Set(), pose = new THREE.Object3D();
  let next = 0, grown = 0, changed = false;

  function write(i, size) {
    const f = flowers[i];
    pose.position.set(f.x, f.y, f.z);
    pose.rotation.set(f.tip, f.yaw, f.roll);
    pose.scale.setScalar(size * f.size);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    changed = true;
  }

  function puff(v) {
    const { across, up, along } = v.pipe, sin = Math.sin(v.yaw), cos = Math.cos(v.yaw), push = v.speed * 0.45 - 0.8, wide = (Math.random() - 0.5) * 1.5;
    const f = flowers[next], x = v.x + sin * along + cos * across, z = v.z + cos * along - sin * across;
    Object.assign(f, {
      live: true, x, z, y: groundAt(x, z) + up, vx: sin * push + cos * wide, vz: cos * push - sin * wide, vy: 1.6 + Math.random() * 1.5, age: 0,
      size: 0.07 + Math.random() * 0.07, yaw: Math.random() * 7, tip: Math.random() * 3, roll: Math.random() * 3, spin: 4 + Math.random() * 6
    });
    flying.add(next);
    next = (next + 1) % MOST;
    grown = Math.min(MOST, grown + 1);
    // The ones whose turn it is next make room
    if (grown < MOST - FADING) return;
    for (let k = 0; k < FADING; k++) {
      const i = (next + k) % MOST;
      if (flowers[i].live && !flying.has(i)) write(i, k / FADING);
    }
  }

  function update(dt) {
    const { x, z } = player();
    for (const v of vans) {
      const far = Math.hypot(v.x - x, v.z - z), step = v.trailX === undefined ? 0 : Math.hypot(v.x - v.trailX, v.z - v.trailZ);
      v.trailX = v.x;
      v.trailZ = v.z;
      if (!v.edge || far > REACH || step > 5) continue;
      v.driven = (v.driven ?? 0) + step;
      for (; v.driven > APART; v.driven -= APART) puff(v);
    }
    for (const i of flying) {
      const f = flowers[i], ground = groundAt(f.x, f.z) + 0.03;
      f.age += dt;
      f.vy -= GRAVITY * dt;
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      f.y += f.vy * dt;
      f.vx *= 1 - 1.4 * dt;
      f.vz *= 1 - 1.4 * dt;
      f.tip += f.spin * dt;
      f.roll += f.spin * 0.7 * dt;
      if (f.y < ground) {
        f.y = ground;
        f.tip = (Math.random() - 0.5) * 0.3;
        f.roll = (Math.random() - 0.5) * 0.3;
        flying.delete(i);
      }
      write(i, Math.min(1, f.age * 4));
    }
    if (changed) mesh.instanceMatrix.needsUpdate = true;
    changed = false;
  }

  return { update, mesh, get count() { return grown; } };
}

export { createFlowerTrail };
