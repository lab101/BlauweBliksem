import * as THREE from 'three/webgpu';
import { attribute, mix, smoothstep, vertexColor } from 'three/tsl';
import { REAR, WHEEL, BIKES, motorcycleGeometry, motorcycleWheelGeometry } from './motorcycle-model.js';

// Motorbikes in a row along the curb. Push one over and it takes its neighbours along
const LOOKS = [
  { bike: 'cruiser', paint: 0x8f1620, stripe: 0xf1e6d0 }, { bike: 'bobber', paint: 0x1c1d20, stripe: 0xc9ced2, matt: true }, { bike: 'bagger', paint: 0x1d3f73, stripe: 0xd9dde0 },
  { bike: 'chopper', paint: 0xd9711c, stripe: 0x1a1a1c }, { bike: 'cruiser', paint: 0x2f5a44, stripe: 0xe3c98a, seat: 0x6b4226 }, { bike: 'bobber', paint: 0xd8d4c6, stripe: 0x9a2b22, seat: 0x5a3620 }
];
const ROOM = 24, NEAR = 200, GONE = 240; // bikes of one look; m from the player
const STAND = 0.15, FLAT = 1.27, REACH = 0.42; // rad: on its stand, on its side, and where it touches the next one
const TURN = 0.95; // rad from the curb's line
const FALL = 6.5, FLING = 9; // rad/s² of tipping over; m/s: from there on it flies off

function createParkedBikes({ scene, rows, player, bodies, explosions, height, particles, onKnock }) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.35, side: THREE.DoubleSide });
  // Chrome is what is bright and grey
  const { r, g, b } = vertexColor(), chrome = smoothstep(0.35, 0.6, g).mul(smoothstep(0.16, 0.05, r.sub(b).abs()));
  material.metalnessNode = mix(0.2, 0.95, chrome);
  material.roughnessNode = mix(0.38, 0.17, chrome);
  material.colorNode = vertexColor().rgb.mul(mix(1, 0.5, chrome));
  material.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float')).mul(0.08);
  const around = new THREE.Sphere(new THREE.Vector3(), 1), live = new Map();
  const instanced = (geometry, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.array.fill(0);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.boundingSphere = around;
    scene.add(mesh);
    return mesh;
  };
  const frames = LOOKS.map((look) => instanced(motorcycleGeometry(look), ROOM)), wheels = instanced(motorcycleWheelGeometry(), ROOM * LOOKS.length * 2);
  for (const mesh of [...frames, wheels]) bodies.prepare({ geometry: mesh.geometry, material });
  const pose = new THREE.Object3D(), part = new THREE.Matrix4(), full = new THREE.Matrix4();
  pose.rotation.order = 'YXZ';
  let dirty = true, warmup = 3;

  function open(row) {
    // Noses towards the road; falling to +roll is towards `next` along the row
    live.set(row, row.bikes.map(({ x, z, look, turn }) => {
      const heading = row.out - TURN * Math.sign(row.nz * row.dx - row.nx * row.dz) + turn, across = -(Math.cos(heading) * row.dx - Math.sin(heading) * row.dz);
      return { x, z, y: 0, heading, look: Math.floor(look * LOOKS.length), roll: STAND, spin: 0, next: Math.sign(across), gone: false };
    }));
  }

  function matrixOf(bike) {
    pose.position.set(bike.x, bike.y, bike.z);
    pose.rotation.set(0, bike.heading, bike.roll);
    pose.updateMatrix();
    return pose.matrix;
  }
  const middle = -0.1; // m: the middle of a bike is a little behind its frame's
  function parts(bike) {
    const base = matrixOf(bike), { front } = BIKES[LOOKS[bike.look].bike];
    return [part.makeTranslation(0, WHEEL, front + middle), null].map((_, i) => full.multiplyMatrices(base, part.makeTranslation(0, WHEEL, (i ? REAR : front) + middle)).clone());
  }

  function draw() {
    const counts = LOOKS.map(() => 0);
    let n = 0;
    around.makeEmpty();
    for (const bikes of live.values()) for (const bike of bikes) {
      if (bike.gone || counts[bike.look] >= ROOM) continue;
      for (const matrix of parts(bike)) wheels.setMatrixAt(n++, matrix);
      frames[bike.look].setMatrixAt(counts[bike.look]++, full.multiplyMatrices(matrixOf(bike), part.makeTranslation(0, 0, middle)));
      around.expandByPoint(pose.position);
    }
    around.radius = Math.max(0, around.radius) + 3;
    frames.forEach((mesh, i) => { mesh.count = Math.max(1, counts[i]); mesh.visible = counts[i] > 0; mesh.instanceMatrix.needsUpdate = true; });
    wheels.count = Math.max(1, n);
    wheels.visible = n > 0;
    wheels.instanceMatrix.needsUpdate = true;
  }

  function push(bike, way, spin) {
    if (bike.gone || Math.abs(bike.roll) > 1 || (bike.spin && Math.sign(bike.spin) === way)) return;
    bike.spin = way * spin;
    bike.moving = true;
  }

  function fling(bike, vx, vz) {
    const base = matrixOf(bike).clone(), sin = Math.sin(bike.heading), cos = Math.cos(bike.heading), { x, y, z } = bike;
    bodies.add({
      pieces: [{ geometry: frames[bike.look].geometry, material, matrix: base.clone().multiply(part.makeTranslation(0, 0, middle)) }, ...parts(bike).map((matrix) => ({ geometry: wheels.geometry, material, matrix }))],
      a: [x - sin * 0.9, y + 0.5, z - cos * 0.9], b: [x + sin * 0.9, y + 0.5, z + cos * 0.9], ra: 0.3, bounce: 0.3,
      velocity: new THREE.Vector3(vx * 0.75, 2 + Math.hypot(vx, vz) * 0.1, vz * 0.75), spin: new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5)
    });
    bike.gone = true;
  }

  function hit(bikes) {
    const speed = Math.hypot(player.vx, player.vz);
    if (!player.active || speed < 0.8) return;
    for (const bike of bikes) {
      if (bike.gone || Math.hypot(bike.x - player.x, bike.z - player.z) > 8) continue;
      const sin = Math.sin(bike.heading), cos = Math.cos(bike.heading);
      const touches = [-0.8, 0, 0.8].some((a) => {
        const dx = bike.x + sin * a - player.x, dz = bike.z + cos * a - player.z;
        return Math.abs(dx * player.fx + dz * player.fz) < player.halfL + 0.25 && Math.abs(dx * player.fz - dz * player.fx) < player.halfW + 0.25;
      });
      if (!touches || bike.hit) { bike.hit = touches; continue; }
      bike.hit = dirty = true;
      const side = player.vx * cos - player.vz * sin;
      particles.sparks(Math.min(50, Math.round(speed * 5)), { x: bike.x, y: 0.5, z: bike.z, ground: 0, burst: 4, up: 4 });
      onKnock(bike, speed);
      if (speed > FLING) fling(bike, player.vx, player.vz);
      else push(bike, side > 0 ? -1 : 1, 1.2 + speed * 0.3);
      // Its neighbours feel it too
      const i = bikes.indexOf(bike), way = Math.sign(side) || 1;
      if (speed > 4) for (const k of [-1, 1]) if (bikes[i + k]) push(bikes[i + k], -way, 0.9);
    }
  }

  function fall(bikes, dt) {
    bikes.forEach((bike, i) => {
      if (!bike.moving || bike.gone) return;
      dirty = true;
      bike.spin += Math.sin(bike.roll) * FALL * dt;
      bike.roll += bike.spin * dt;
      const way = Math.sign(bike.roll), other = bikes[i + (way === bike.next ? 1 : -1)];
      const near = other && !other.gone && Math.hypot(other.x - bike.x, other.z - bike.z) < 1.5;
      if (near && Math.abs(bike.roll) > REACH && !bike.passed && Math.sign(bike.spin) === way) {
        bike.passed = true;
        push(other, way, 1.1);
        bike.spin *= 0.6;
      }
      // It comes to rest on the ground, or on the one beside it
      const rest = near ? 1.12 : FLAT;
      if (Math.abs(bike.roll) < rest) return;
      if (Math.abs(bike.spin) > 1.5) particles.sparks(8, { x: bike.x, y: 0.2, z: bike.z, ground: 0, burst: 2, up: 1.5 });
      bike.roll = way * rest;
      bike.spin *= -0.22;
      if (Math.abs(bike.spin) < 0.25) bike.moving = false;
    });
  }

  explosions?.join((near, x, z, range) => {
    for (const bikes of live.values()) for (const bike of bikes) {
      const dx = bike.x - x, dz = bike.z - z;
      if (Math.hypot(dx, dz) < range + 1.5) push(bike, dx * Math.cos(bike.heading) - dz * Math.sin(bike.heading) > 0 ? -1 : 1, 2.5);
    }
  });

  return {
    live,
    update(dt) {
      for (const row of rows) {
        const far = Math.hypot(row.x - player.x, row.z - player.z);
        if (far < NEAR && !live.has(row)) { open(row); dirty = true; }
        else if (far > GONE && live.has(row)) { live.delete(row); dirty = true; }
        else if (far < 14 && live.has(row)) hit(live.get(row));
      }
      for (const bikes of live.values()) if (bikes.some((bike) => bike.moving)) fall(bikes, dt);
      if (warmup > 0) {
        warmup--;
        for (const mesh of [...frames, wheels]) mesh.visible = true;
      } else if (dirty) {
        draw();
        dirty = false;
      }
    },
    reset() { live.clear(); dirty = true; }
  };
}

export { createParkedBikes };
