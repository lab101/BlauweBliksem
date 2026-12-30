import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, color, float, floor, fract, max, min, mix, normalWorld, positionWorld, step, vec2, vec3 } from 'three/tsl';
import { SHOP_KINDS, doorRight, frameStyle, kindOf } from './shop-kinds.js';
import { GARAGE_SITES } from './garage-sites.js';
import { PIZZA_SITES } from './pizza-sites.js';

const CELL = 24, POOL = 32, VIEW = 140; // m; how many doors at once; how far off they still move
const WIDTH = 1.0, FOOT = 0.24, HEIGHT = 2.2, SWING = 1.5; // of the door leaf (m), and how far it opens (rad)
const HANDLE = 0.86;
const TAKEN = [...GARAGE_SITES, ...PIZZA_SITES];

function frameColor(shop) {
  const style = frameStyle(shop.seed);
  return style < 1 / 6 ? 0xa3a7a9 : style < 2 / 6 ? 0x1b1d1f : SHOP_KINDS[kindOf(shop.namePick)].wood;
}

// The middle of a shop's door on the wall: metres along the front from its left end, as storefront() paints it
function doorOf(shop) {
  const along = (doorRight(shop.seed) ? shop.width - 1.36 : 0.24) + 0.56 - shop.width / 2;
  return { x: shop.x + shop.nz * along, z: shop.z - shop.nx * along, nx: shop.nx, nz: shop.nz, shop, open: 0, wanted: false, user: null };
}

// A frame around a pane of glass with a bar to push, hinged at x = 0
function leafGeometry() {
  const parts = [[0.05, 1.1, 0.1, HEIGHT], [WIDTH - 0.05, 1.1, 0.1, HEIGHT], [WIDTH / 2, 0.1, WIDTH, 0.2], [WIDTH / 2, HEIGHT - 0.05, WIDTH, 0.1]]
    .map(([x, y, w, h]) => [new THREE.BoxGeometry(w, h, 0.05).translate(x, y, 0), 0]);
  parts.push([new THREE.BoxGeometry(0.04, 0.42, 0.12).translate(HANDLE, 1.02, 0), 1]);
  parts.push([new THREE.BoxGeometry(WIDTH - 0.2, HEIGHT - 0.3, 0.012).translate(WIDTH / 2, 1.15, 0), 2]);
  const position = [], normal = [], part = [];
  for (const [box, kind] of parts) {
    const flat = box.toNonIndexed();
    position.push(...flat.attributes.position.array);
    normal.push(...flat.attributes.normal.array);
    for (let i = 0; i < flat.attributes.position.count; i++) part.push(kind);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('doorPart', new THREE.Float32BufferAttribute(part, 1));
  return geometry;
}

// What is behind an open door: a room of a few metres with a floor, shelves and a lamp, seen in perspective
function roomMaterial(night) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  const room = Fn(() => {
    const wall = attribute('doorColor', 'vec3');
    const out = normalWorld, side = vec3(out.z, 0, out.x.negate());
    const ray = positionWorld.sub(cameraPosition).normalize();
    const into = max(ray.dot(out).negate(), 0.02), across = ray.dot(side), up = ray.y;
    const start = attribute('position', 'vec3');
    const x = start.x, y = start.y.add(HEIGHT / 2);
    const far = (from, dir, low, high) => mix(from.sub(low).div(max(dir.negate(), 1e-4)), high.sub(from).div(max(dir, 1e-4)), step(0, dir));
    const toSide = far(x, across, float(-1.7), float(1.9)), toFloor = far(y, up, float(0), float(2.9)), toBack = float(3.6).div(into);
    const t = min(min(toSide, toFloor), toBack);
    const at = vec3(x.add(across.mul(t)), y.add(up.mul(t)), into.mul(t));
    const onFloor = step(toFloor, min(toSide, toBack)), below = step(up, 0);
    const shelfAt = vec2(mix(at.x, at.z, step(toSide, toBack)), at.y).div(vec2(0.24, 0.46));
    const pick = fract(floor(shelfAt).dot(vec2(0.37, 0.71)).mul(5.3));
    const goods = mix(mix(color(0xb4532f), color(0xe2b84a), step(0.35, pick)), mix(color(0x4b7f6a), color(0xe9e0cd), step(0.8, pick)), step(0.6, pick));
    const inside = fract(shelfAt);
    const stocked = step(0.12, inside.x).mul(step(inside.x, 0.88)).mul(step(0.12, inside.y)).mul(step(inside.y, 0.74)).mul(step(at.y, 2.2));
    const walls = mix(wall, goods, stocked.mul(0.8));
    const tiles = step(0.5, fract(floor(at.x.div(0.4)).add(floor(at.z.div(0.4))).mul(0.5)));
    const flat = mix(color(0xfff0d2).mul(1.3), mix(color(0x8a7a66), color(0xa99a84), tiles), below);
    return mix(walls, flat, onFloor).mul(mix(1, 0.55, at.z.div(3.6)));
  })().toVar();
  material.colorNode = room.mul(0.35);
  material.emissiveNode = room.mul(mix(0.3, 0.75, night));
  return material;
}

function createShopDoors(scene, blocks, night = float(0)) {
  const cells = new Map(), moving = new Set();
  const key = (cx, cz) => cx * 100003 + cz;
  for (const block of blocks) {
    for (const shop of block.shops || []) {
      if (!shop.lit || shop.width < 2.4) continue;
      if (TAKEN.some((s) => Math.abs(s.x - shop.x) < 9 && Math.abs(s.z - shop.z) < 9)) continue;
      const door = doorOf(shop), k = key(Math.floor(door.x / CELL), Math.floor(door.z / CELL));
      if (cells.has(k)) cells.get(k).push(door); else cells.set(k, [door]);
    }
  }

  const leafMaterial = new THREE.MeshStandardNodeMaterial({ transparent: true });
  const part = attribute('doorPart', 'float'), isHandle = step(0.5, part), isGlass = step(1.5, part);
  leafMaterial.colorNode = mix(mix(attribute('doorColor', 'vec3'), color(0xb9bcbc), isHandle), color(0x31404a), isGlass);
  leafMaterial.roughnessNode = mix(mix(0.5, 0.3, isHandle), 0.06, isGlass);
  leafMaterial.opacityNode = mix(1, 0.4, isGlass);
  leafMaterial.metalnessNode = isHandle.mul(float(1).sub(isGlass)).mul(0.8);

  function pool(geometry, material, name) {
    geometry.setAttribute('doorColor', new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3));
    const mesh = new THREE.InstancedMesh(geometry, material, POOL);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  const leaves = pool(leafGeometry(), leafMaterial, 'ShopDoors');
  const rooms = pool(new THREE.PlaneGeometry(WIDTH, HEIGHT), roomMaterial(night), 'ShopDoorways');
  const pose = new THREE.Object3D(), tint = new THREE.Color();

  function place(mesh, i, x, y, z, turn, hex) {
    pose.position.set(x, y, z);
    pose.rotation.y = turn;
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    tint.set(hex).toArray(mesh.geometry.attributes.doorColor.array, i * 3);
  }

  // The doors in a box around the stretch from a to b
  function along(a, b, reach) {
    const found = [];
    for (let cx = Math.floor((Math.min(a.x, b.x) - reach) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + reach) / CELL); cx++) {
      for (let cz = Math.floor((Math.min(a.z, b.z) - reach) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + reach) / CELL); cz++) {
        const list = cells.get(key(cx, cz));
        if (list) found.push(...list);
      }
    }
    return found;
  }

  // Asked every frame by whoever is at the door
  function hold(door) {
    door.wanted = true;
    moving.add(door);
  }

  function update(dt, x, z) {
    let count = 0;
    for (const door of moving) {
      const goal = door.wanted ? 1 : 0;
      door.open += (goal - door.open) * (1 - Math.exp(-dt * (goal ? 6 : 3)));
      door.wanted = false;
      if (!goal && door.open < 0.01) { door.open = 0; moving.delete(door); continue; }
      if (count >= POOL || Math.hypot(door.x - x, door.z - z) > VIEW) continue;
      const { nx, nz, shop } = door, turn = Math.atan2(nx, nz), hinge = -WIDTH / 2, off = 0.035;
      place(rooms, count, door.x + nx * 0.02, FOOT + HEIGHT / 2, door.z + nz * 0.02, turn, SHOP_KINDS[kindOf(shop.namePick)].wall);
      place(leaves, count, door.x + nz * hinge + nx * off, FOOT, door.z - nx * hinge + nz * off, turn - door.open * SWING, frameColor(shop));
      count++;
    }
    // One stays drawn out of sight, so that nothing has to be prepared in the middle of a ride
    if (!count) for (const mesh of [rooms, leaves]) place(mesh, 0, 0, -1000, 0, 0, 0);
    for (const mesh of [rooms, leaves]) {
      mesh.count = Math.max(count, 1);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.attributes.doorColor.needsUpdate = true;
    }
  }
  update(0, 0, 0);

  return { along, hold, update, moving, all: [...cells.values()].flat() };
}

export { createShopDoors, doorOf };
