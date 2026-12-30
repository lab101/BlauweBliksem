import * as THREE from 'three/webgpu';
import { DENSE, createBladeMaterial, heights, lawn, trodden } from './lawn-material.js';
import { LawnMap, NONE, SIZE, STEP, TILE } from './lawn-map.js';
import { mulberry32 } from './random.js';

const BLADES = 460; // in a tile of 1.375 m, where all of them stand
const LEAF = 58; // one in so many is a fallen leaf instead
const SHARES = [1, 0.5, 0.25, 0.12, 0.055]; // of the blades, for tiles further and further away
const ROOM = [180, 420, 900, 1500, 1500]; // tiles of each
const LEVELS = { low: [0, 0], medium: [22, 0.45], high: [32, 0.75], ultra: [40, 1] }; // m, and share of the blades
const HIGH = 22; // m above the ground from where there are none

function tileShape() {
  const roll = mulberry32(5), position = [], blade = [], index = [], starts = [];
  for (let i = 0; i < BLADES; i++) {
    const x = roll(), z = roll(), turn = roll() * 6.283, rank = i / BLADES, chance = roll(), first = position.length / 3;
    starts.push(index.length);
    const corner = (side, up) => { position.push(x, up, z); blade.push(side, turn, rank, chance); };
    if (i % LEAF === 3) {
      corner(-2, 0.5); corner(2, 0.5); corner(2, 0); corner(2, 1);
      index.push(first, first + 2, first + 1, first, first + 1, first + 3);
      continue;
    }
    corner(-1, 0); corner(1, 0); corner(-1, 0.5); corner(1, 0.5); corner(0, 1);
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3, first + 2, first + 3, first + 4);
  }
  starts.push(index.length);
  return { position: new THREE.Float32BufferAttribute(position, 3), blade: new THREE.Float32BufferAttribute(blade, 4), index: new THREE.Uint16BufferAttribute(index, 1), starts };
}

// Every level piece of ground of the city that is a lawn, or may lie on one
function readGround(map, roots) {
  const lawns = [], others = [];
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position || Array.isArray(o.material)) return;
      if (o.material.userData.lawn) lawns.push(o);
      else if (!o.material.transparent && !o.material.positionNode) others.push(o);
    });
  }
  const at = new THREE.Vector3();
  for (const [list, grass] of [[lawns, true], [others, false]]) {
    for (const { geometry, matrixWorld } of list) {
      const { position } = geometry.attributes, inCity = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        at.fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
        inCity[i * 3] = at.x;
        inCity[i * 3 + 1] = at.y;
        inCity[i * 3 + 2] = at.z;
      }
      map.add(inCity, geometry.index?.array, grass);
    }
  }
}

// Real blades of grass on the lawns around the camera
function createLawnBlades({ scene, roots }) {
  const map = new LawnMap(), shape = tileShape(), material = createBladeMaterial(STEP);
  readGround(map, roots);
  const layers = SHARES.map((share, i) => {
    const geometry = new THREE.InstancedBufferGeometry(), tiles = new THREE.InstancedBufferAttribute(new Float32Array(ROOM[i] * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setIndex(shape.index);
    geometry.setAttribute('position', shape.position);
    geometry.setAttribute('blade', shape.blade);
    geometry.setAttribute('tile', tiles);
    geometry.setDrawRange(0, shape.starts[Math.ceil(share * BLADES)]);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'LawnBlades';
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return { share, tiles, geometry, mesh, count: 0, room: ROOM[i] };
  });

  let reach = 0, many = 0, warmup = 3;
  const ahead = new THREE.Vector3(), wheels = [null, null, null, null];

  function press(car, dt) {
    const { x, z } = car.position, { y } = (car.mesh ?? car).position, sin = Math.sin(car.heading), cos = Math.cos(car.heading), wide = car.halfWidth ?? 0.9, long = car.halfLength ?? 2.2;
    lawn.car.value.set(x, z, sin, cos);
    lawn.size.value.set(car.type === 'car' ? wide : 0.2, car.type === 'car' ? long : 0.2, y);
    const track = car.type === 'car' ? (car.track ?? wide - 0.14) : 0, base = car.type === 'car' ? (car.wheelbase ?? long * 1.24) / 2 : 0.3;
    for (let k = 0; k < 4; k++) {
      const u = k % 2 ? track : -track, v = k < 2 ? base : -base, wx = x + u * cos + v * sin, wz = z - u * sin + v * cos, was = wheels[k];
      if (was) map.tread(was[0], was[1], wx, wz, car.kind === 'monster' ? 0.3 : 0.16, y);
      wheels[k] = [wx, wz];
    }
    map.recover(dt);
  }

  function place(camera) {
    const eye = lawn.eye.value, { x, y, z } = eye, tan = 1 / camera.projectionMatrix.elements[0];
    for (const layer of layers) layer.count = 0;
    camera.getWorldDirection(ahead);
    const flat = Math.hypot(ahead.x, ahead.z), wideOpen = flat < 0.75, fx = ahead.x / (flat || 1), fz = ahead.z / (flat || 1), n = SIZE / TILE, half = STEP / 2;
    if (map.any && y < HIGH && many > 0) {
      for (let tz = 0; tz < n; tz++) {
        for (let tx = 0; tx < n; tx++) {
          if (!map.tiles[tz * n + tx]) continue;
          const left = map.x + tx * STEP, back = map.z + tz * STEP, dx = left + half - x, dz = back + half - z, far = Math.hypot(dx, dz);
          if (far > reach + 1) continue;
          const front = dx * fx + dz * fz;
          if (!wideOpen && (front < -1.5 || Math.abs(dx * fz - dz * fx) > front * tan * 1.12 + 2.4)) continue;
          const share = many * Math.min(1, DENSE / Math.max(0.1, far - 1)) ** 1.35;
          let i = layers.length - 1;
          while (i > 0 && layers[i].share < share) i--;
          const layer = layers[i];
          if (layer.count < layer.room) layer.tiles.setXYZ(layer.count++, left, back, ((map.tileX + tx) * 7 + (map.tileZ + tz) * 13 + ((map.tileX + tx) * (map.tileZ + tz) % 5)) & 3);
        }
      }
    }
    for (const { geometry, mesh, tiles, count } of layers) {
      geometry.instanceCount = Math.max(1, count);
      mesh.visible = count > 0 || warmup > 0;
      if (!count) continue;
      tiles.clearUpdateRanges();
      tiles.addUpdateRange(0, count * 3);
      tiles.needsUpdate = true;
    }
    if (warmup > 0) warmup--;
  }

  return {
    map,
    setLevel(level) {
      [reach, many] = LEVELS[level];
      lawn.reach.value = Math.max(0.01, reach);
      lawn.many.value = many;
    },
    update(camera, dt, car) {
      camera.updateMatrixWorld();
      const eye = lawn.eye.value.setFromMatrixPosition(camera.matrixWorld);
      if (map.follow(eye.x, eye.z)) {
        heights.image.data.set(map.heights);
        heights.needsUpdate = true;
        lawn.corner.value.set(map.x, map.z);
      }
      if (car) press(car, dt);
      if (map.marked) {
        trodden.image.data.set(map.trodden);
        trodden.needsUpdate = true;
        map.marked = false;
      }
      place(camera);
    }
  };
}

export { createLawnBlades, NONE };
