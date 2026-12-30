import * as THREE from 'three/webgpu';
import { attribute, color, smoothstep, uniform, uv } from 'three/tsl';
import { transparentEffectMRT } from './tsl-materials.js';

const CAPACITY = 1600;
const SPACING = 0.3;
const WIDTH = 0.24;
const LIFETIME = 40;
const WHEELS = [[-1, 0.5], [1, 0.5], [-1, -0.5], [1, -0.5]]; // side, share of the wheelbase

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// How hard the tyres skid (0-1): from braking at speed, or sliding sideways
function skidStrength(car) {
  const sideways = Math.abs(car.vx * Math.cos(car.heading) - car.vz * Math.sin(car.heading));
  const speed = Math.hypot(car.speed, sideways), spin = (car.wheelspin || 0) * 0.6;
  if (speed < 1.5) return spin;
  const braking = clamp01(((car.braking || 0) - 0.35) / 0.45) * clamp01((speed - 3) / 5);
  return Math.max(braking * 0.75, clamp01((sideways - 1) / 2.5), spin);
}

// Black rubber on the road and smoke from the tyres while the car skids
function createTyreMarks({ scene, particles, groundAt }) {
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const marks = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 2), 2); // strength, time
  geometry.setAttribute('aMark', marks);
  const clock = uniform(0);
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const mark = attribute('aMark', 'vec2');
  material.colorNode = color(0x050505);
  material.opacityNode = mark.x.mul(smoothstep(0, 0.2, uv().x)).mul(smoothstep(1, 0.8, uv().x))
    .mul(smoothstep(LIFETIME, LIFETIME * 0.6, clock.sub(mark.y)));
  material.mrtNode = transparentEffectMRT;
  const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
  mesh.instanceMatrix.array.fill(0);
  mesh.frustumCulled = false;
  mesh.count = 1;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const last = WHEELS.map(() => null);
  const pose = new THREE.Object3D();
  let cursor = 0, total = 0, due = 0, warmup = 3, newest = -Infinity;

  function add(from, to, strength) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    pose.position.set((from.x + to.x) / 2, (from.y + to.y) / 2 + 0.024, (from.z + to.z) / 2);
    pose.rotation.set(-Math.atan2(to.y - from.y, length), Math.atan2(dx, dz), 0, 'YXZ');
    pose.scale.set(WIDTH, 1, length + 0.02);
    pose.updateMatrix();
    mesh.setMatrixAt(cursor, pose.matrix);
    marks.setXY(cursor, strength * 0.7, clock.value);
    mesh.instanceMatrix.addUpdateRange(cursor * 16, 16);
    marks.addUpdateRange(cursor * 2, 2);
    mesh.instanceMatrix.needsUpdate = marks.needsUpdate = true;
    cursor = (cursor + 1) % CAPACITY;
    total = Math.min(CAPACITY, total + 1);
    newest = clock.value;
  }

  function update(dt, car) {
    clock.value += dt;
    mesh.instanceMatrix.clearUpdateRanges();
    marks.clearUpdateRanges();
    const strength = car ? skidStrength(car) : 0;
    if (strength > 0.05) {
      const spins = car.wheelspin && strength <= car.wheelspin * 0.6; // only the back wheel
      const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
      WHEELS.forEach(([side, end], i) => {
        if (spins && end > 0) {
          last[i] = null;
          return;
        }
        const across = side * car.track, along = end * car.wheelbase;
        const x = car.position.x + across * cos + along * sin, z = car.position.z - across * sin + along * cos;
        const from = last[i];
        const moved = from ? Math.hypot(x - from.x, z - from.z) : 0;
        if (from && moved < SPACING) return;
        const to = { x, y: groundAt(x, z, car.position.y), z };
        if (from && moved < 4 && Math.abs(to.y - from.y) < 0.1) add(from, to, strength);
        last[i] = to;
      });
      due += dt * (spins ? 22 : 46) * strength;
      for (; due >= 1; due--) {
        const [side, end] = WHEELS[spins || Math.random() < 0.8 ? 2 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 2)];
        const across = side * car.track, along = end * car.wheelbase;
        particles.dust(1, {
          x: car.position.x + across * cos + along * sin, y: car.position.y + 0.2, z: car.position.z - across * sin + along * cos,
          spread: 0.12, vx: (sin * car.speed + car.vx) * 0.25, vz: (cos * car.speed + car.vz) * 0.25, vy: 0.3, burst: 0.5,
          size: [0.5, 0.9], grow: 3, alpha: 0.16 + 0.18 * strength, life: [0.7, 1.6], color: 0xe4e4e6
        });
      }
    } else {
      last.fill(null);
      due = 0;
    }
    if (warmup > 0) warmup--;
    mesh.visible = warmup > 0 || clock.value - newest < LIFETIME;
    if (total) mesh.count = total;
  }

  return { update };
}

export { createTyreMarks, skidStrength };
