import * as THREE from 'three/webgpu';
import { atan, attribute, float, sin, smoothstep, uv, vec3 } from 'three/tsl';
import { transparentEffectMRT } from './tsl-materials.js';

const CAPACITY = 24;
const LIFETIME = 24, FADE = 3, SPREAD = 0.35; // s
const AHEAD = [9, 75]; // m in front of the player where the gang drops oil
const PAUSE = [0.9, 1.7]; // s between two drops
const GRIP_BACK = 1.5; // s until the tyres are clean again
const SLOWEST = 5; // m/s; below that a car does not slip

const random = (min, max) => min + Math.random() * (max - min);

// Whether a rider is a bit ahead of the car and rides the same way
function isAhead(car, rider) {
  const s = Math.sin(car.heading), c = Math.cos(car.heading);
  const dx = rider.x - car.position.x, dz = rider.z - car.position.z;
  const along = dx * s + dz * c, across = Math.abs(dx * c - dz * s);
  return along > AHEAD[0] && along < AHEAD[1] && across < 5 + along * 0.2 && Math.sin(rider.heading) * s + Math.cos(rider.heading) * c > 0.5;
}

// Whether a tyre of the car touches the slick
function touches(car, slick) {
  const s = Math.sin(car.heading), c = Math.cos(car.heading);
  const dx = slick.x - car.position.x, dz = slick.z - car.position.z;
  const along = Math.max(0, Math.abs(dx * s + dz * c) - car.wheelbase / 2), across = Math.max(0, Math.abs(dx * c - dz * s) - car.track);
  return Math.hypot(along, across) < slick.size * 0.8;
}

function slickMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.07, metalness: 0 });
  material.userData.decal = true;
  const seed = attribute('aSlick', 'vec2').x, shown = attribute('aSlick', 'vec2').y;
  const p = uv().sub(0.5).mul(2), turn = atan(p.y, p.x);
  const edge = float(0.8).add(sin(turn.mul(3).add(seed)).mul(0.1)).add(sin(turn.mul(7).sub(seed.mul(2))).mul(0.06));
  const within = edge.sub(p.length());
  // The colours of oil on a wet road
  const bands = p.length().mul(9).add(sin(turn.mul(2).add(seed)).mul(1.4));
  const sheen = sin(vec3(0, 2.1, 4.2).add(bands)).mul(0.5).add(0.5);
  material.colorNode = vec3(0.006).add(sheen.mul(0.035));
  material.emissiveNode = sheen.mul(0.03).mul(smoothstep(0, 0.35, within));
  material.opacityNode = smoothstep(0, 0.05, within).mul(shown).mul(0.94);
  material.mrtNode = transparentEffectMRT;
  return material;
}

// The motor gang drops oil when it rides ahead of the player, and the player's car slips on it
function createOilSlicks({ scene, riders, particles, groundAt, onSlip }) {
  const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const looks = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 2), 2);
  geometry.setAttribute('aSlick', looks);
  const mesh = new THREE.InstancedMesh(geometry, slickMaterial(), CAPACITY);
  mesh.instanceMatrix.array.fill(0);
  mesh.count = 1;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const slicks = [], pose = new THREE.Object3D();
  let due = PAUSE[0], warmup = 3;

  function drop({ x, z, y = 0 }) {
    if (slicks.length >= CAPACITY) slicks.shift();
    slicks.push({ x, y, z, size: random(1.5, 2.1), seed: random(0, 6), age: 0, hit: false });
    particles.chunks(10, { x, y: y + 0.45, z, ground: y, burst: 1.8, up: 1.4, size: [0.05, 0.12], life: [0.4, 0.8], colors: [0x08080a, 0x1b1922] });
  }

  // car: the player's, or null when not driving
  function update(dt, car) {
    if (car) {
      due -= dt;
      if (due <= 0) {
        const ahead = riders.filter((rider) => rider.speed > 4 && isAhead(car, rider));
        due = ahead.length ? random(...PAUSE) : 0.2;
        if (ahead.length) drop(ahead[Math.floor(Math.random() * ahead.length)]);
      }
      car.slip = Math.max(0, (car.slip || 0) - dt / GRIP_BACK);
    }
    let used = 0;
    for (const slick of [...slicks]) {
      slick.age += dt;
      if (slick.age > LIFETIME) {
        slicks.splice(slicks.indexOf(slick), 1);
        continue;
      }
      if (car && slick.age > 0.3 && Math.abs(car.speed) > SLOWEST && Math.abs(car.position.y - slick.y) < 1 && touches(car, slick)) {
        const slippery = car.slippery ?? 1;
        car.slip = slippery;
        if (!slick.hit) {
          slick.hit = true;
          const way = Math.sign(car.steerAngle) || (Math.random() < 0.5 ? -1 : 1);
          car.angularVel += way * random(1.3, 2) * slippery;
          onSlip(slick);
        }
      }
      const grown = Math.min(1, slick.age / SPREAD);
      pose.position.set(slick.x, groundAt(slick.x, slick.z, slick.y) + 0.03 + used * 0.0004, slick.z);
      pose.scale.setScalar(slick.size * grown * (2 - grown));
      pose.updateMatrix();
      mesh.setMatrixAt(used, pose.matrix);
      looks.setXY(used++, slick.seed, Math.min(1, (LIFETIME - slick.age) / FADE));
    }
    if (warmup > 0) warmup--;
    mesh.visible = used > 0 || warmup > 0;
    if (!used) return;
    mesh.count = used;
    mesh.instanceMatrix.needsUpdate = looks.needsUpdate = true;
  }

  return { update, drop, slicks, reset: () => { slicks.length = 0; } };
}

export { createOilSlicks, isAhead, touches };
