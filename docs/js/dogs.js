import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, cos, float, floor, fract, max, mix, positionGeometry, sin, smoothstep, step, time, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import { BREEDS, dogShape } from './dog-shapes.js';
import { keepClear } from './keep-clear.js';
import { prand } from './random.js';
import { RAGDOLL_POINTS } from './ragdoll.js';
import { tableNoise } from './tsl-materials.js';

const ONE_IN = 14, TWO = 0.35; // people with a dog, and how many of those have two
const FAR = 95; // m: not drawn beyond
const ROOM = 24, LEASHES = 64; // dogs of a breed, and leashes, at once
const TOP_SPEED = 4.2, SIT_AFTER = 1.6; // m/s; s standing still
const NAMES = Object.keys(BREEDS);
const COLLARS = [0xc8202c, 0x1f5fbf, 0x1f8a4c, 0xe0a020, 0x7a3fa0, 0x222222, 0xe0609a];
const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function dogMaterial({ hip, long, spots, fluff = 0 }) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 });
  const place = attribute('place', 'vec4'), move = attribute('stance', 'vec4'), joint = attribute('joint', 'vec4'), coat = attribute('coat', 'vec3');
  const part = joint.x, phase = move.y, gait = move.z, sit = move.w, p = positionGeometry;
  const is = (n) => step(abs(part.sub(n)), 0.5), leg = step(0.5, part).mul(step(part, 4.5)), hind = step(2.5, part).mul(leg), tail = is(5), head = is(6);
  // Turns (y, z) about a point
  const swing = (yz, at, a) => vec2(yz.x.sub(at.x).mul(cos(a)).sub(yz.y.sub(at.y).mul(sin(a))), yz.x.sub(at.x).mul(sin(a)).add(yz.y.sub(at.y).mul(cos(a)))).add(at);
  const pivot = joint.yz;
  // A trot: the left front leg goes with the right hind one
  const beat = phase.add(step(1.5, part).mul(step(part, 3.5)).mul(Math.PI));
  const knee = vec2(joint.w, joint.z), lower = smoothstep(joint.w.add(0.02), joint.w.sub(0.02), p.y).mul(leg);
  let yz = swing(p.yz, knee, max(cos(beat), 0).mul(gait).mul(0.95).mul(lower));
  yz = mix(yz, swing(yz, pivot, sin(beat).mul(gait).mul(-0.5)), leg);
  // Sitting: the back tips up from the hips, and the hind legs fold
  const tip = sit.mul(0.62), drop = sin(tip).mul(long), hips = vec2(hip, -long / 2);
  const tipped = swing(yz, hips, tip.negate()).sub(vec2(drop, 0));
  const fore = leg.sub(hind), planted = yz.sub(vec2(0, float(1).sub(cos(tip)).mul(long))), folded = vec2(yz.x.mul(float(1).sub(drop.div(hip))), yz.y.add(sit.mul(hip * 0.3).mul(float(1).sub(yz.x.div(hip)))));
  yz = mix(mix(tipped, planted, fore), folded, hind);
  yz = yz.add(vec2(sin(phase.mul(2)).mul(gait).mul(hip * 0.03).mul(float(1).sub(leg)), 0));
  const away = p.z.sub(joint.z), wag = sin(time.mul(11).add(place.x)).mul(mix(0.35, 0.8, sit)).mul(tail).mul(away.negate().add(p.y.sub(joint.y).mul(0.5)));
  const look = sin(time.mul(0.45).add(place.w.mul(90))).mul(sin(time.mul(0.23).add(place.w.mul(40)))).mul(head).mul(0.55);
  const x = p.x.mul(cos(look)).add(away.mul(sin(look)).mul(head)).add(wag);
  const yaw = move.x, spin = (v) => vec3(v.x.mul(cos(yaw)).add(v.z.mul(sin(yaw))), v.y, v.z.mul(cos(yaw)).sub(v.x.mul(sin(yaw))));
  material.positionNode = spin(vec3(x, yz.x, yz.y).mul(place.w)).add(place.xyz);
  material.normalNode = transformNormalToView(varying(spin(attribute('normal', 'vec3')))).normalize();
  const at = varying(p), marks = varying(coat);
  const hair = tableNoise(vec2(at.x.add(at.y.mul(0.7)).mul(34 - fluff * 14), at.z.mul(13))).x;
  // At most eight vertex buffers: the collar's colour travels along with those of the coat
  const fur = attribute('fur', 'vec4'), fur2 = attribute('fur2', 'vec4'), band = vec3(fur.w, fract(fur2.w), floor(fur2.w).div(255));
  let main = fur.xyz;
  if (spots) main = mix(main, vec3(0.02), smoothstep(0.62, 0.66, tableNoise(vec2(at.z.mul(13), at.y.mul(13).add(at.x.mul(9)))).y));
  const colour = mix(mix(mix(main, fur2.xyz, smoothstep(0.25, 0.75, marks.x)), vec3(0.012), marks.y), band, step(0.5, marks.z));
  material.colorNode = colour.mul(hair.mul(0.5 + fluff * 0.2).add(0.72 - fluff * 0.1));
  return material;
}

function leashShape() {
  const steps = 9, position = [], index = [];
  for (let i = 0; i <= steps; i++) for (let k = 0; k < 3; k++) position.push(Math.cos(k * 2.094), Math.sin(k * 2.094), i / steps);
  for (let i = 0; i < steps; i++) for (let k = 0; k < 3; k++) { const a = i * 3 + k, b = i * 3 + (k + 1) % 3; index.push(a, b, b + 3, a, b + 3, a + 3); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

function leashMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide });
  const hand = attribute('hand', 'vec4'), neck = attribute('neck', 'vec3'), p = positionGeometry, t = p.z;
  const way = neck.sub(hand.xyz).normalize(), across = vec3(way.z, 0, way.x.negate()).normalize();
  const middle = mix(hand.xyz, neck, t).sub(vec3(0, hand.w.mul(t).mul(float(1).sub(t)).mul(4), 0));
  // Never thinner than about a pixel
  const thick = float(0.0055).max(middle.sub(cameraPosition).length().mul(0.0007));
  material.positionNode = middle.add(across.mul(p.x.mul(thick))).add(vec3(0, p.y.mul(thick), 0));
  material.normalNode = transformNormalToView(vec3(0, 1, 0));
  material.colorNode = attribute('band', 'vec3').mul(0.8);
  return material;
}

// Dogs on a leash, next to the people of the pavement who have one. player: the vehicle they keep clear of
function createDogs(scene, player) {
  const pool = (shape, material, room, sizes, shadow) => {
    const geometry = new THREE.InstancedBufferGeometry(), data = {};
    for (const [name, attr] of Object.entries(shape.attributes)) geometry.setAttribute(name, attr);
    if (shape.index) geometry.setIndex(shape.index);
    for (const [name, size] of Object.entries(sizes)) geometry.setAttribute(name, data[name] = new THREE.InstancedBufferAttribute(new Float32Array(room * size), size).setUsage(THREE.DynamicDrawUsage));
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Dogs';
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return { geometry, data, room, count: 0, tie: shape.userData };
  };
  const breeds = Object.fromEntries(NAMES.map((name) => [name, pool(dogShape(BREEDS[name]), dogMaterial(BREEDS[name]), ROOM, { place: 4, stance: 4, fur: 4, fur2: 4 }, true)]));
  const leashes = pool(leashShape(), leashMaterial(), LEASHES, { hand: 4, neck: 3, band: 3 }, false);
  const pools = [...Object.values(breeds), leashes], points = new Float64Array(17 * 3), owners = new WeakMap();

  function dogsOf(p) {
    let list = owners.get(p);
    if (list) return list;
    const i = p.index, count = prand(i, 31) < TWO ? 2 : 1, side = prand(i, 32) < 0.5 ? 1 : -1;
    list = Array.from({ length: count }, (_, k) => {
      const name = NAMES[Math.floor(prand(i, 33, k) * NAMES.length)], { coats } = BREEDS[name], [main, second] = coats[Math.floor(prand(i, 34, k) * coats.length)];
      return { name, side: k ? -side : side, ahead: 0.3 + prand(i, 35, k) * 0.45, size: 0.92 + prand(i, 36, k) * 0.16, main: new THREE.Color(main), second: new THREE.Color(second), collar: new THREE.Color(COLLARS[Math.floor(prand(i, 37, k) * COLLARS.length)]), x: Infinity, z: 0, y: 0, yaw: 0, v: 0, phase: 0, gait: 0, sit: 0, still: 0 };
    });
    owners.set(p, list);
    return list;
  }

  function step(dog, p, dt, ground) {
    const yaw = p.rig.yaw, sin = Math.sin(yaw), cos = Math.cos(yaw), wide = 0.42 + dog.size * 0.1;
    const x = p.x + sin * dog.ahead + cos * dog.side * wide, z = p.z + cos * dog.ahead - sin * dog.side * wide;
    let dx = x - dog.x, dz = z - dog.z, far = Math.hypot(dx, dz);
    if (!(far < 5)) {
      Object.assign(dog, { x, z, y: ground(p, x, z), yaw, v: p.v || 0, sit: 0, still: 0 });
      dx = dz = far = 0;
    }
    const pace = Math.hypot(p.rig.vx, p.rig.vz), resting = pace < 0.25 && far < 0.35;
    dog.v = ease(dog.v, resting ? 0 : Math.min(TOP_SPEED, pace * Math.max(0, Math.cos(yaw - dog.yaw)) + far * 2.2), 7, dt);
    const go = Math.min(far + pace * dt, dog.v * dt), aim = far > 0.02 ? 1 / far : 0, blend = Math.min(1, far * 3);
    const wx = sin * (1 - blend) + dx * aim * blend, wz = cos * (1 - blend) + dz * aim * blend, w = Math.hypot(wx, wz) || 1;
    if (!resting) {
      dog.x += wx / w * go;
      dog.z += wz / w * go;
      dog.yaw += angle(Math.atan2(wx, wz) - dog.yaw) * (1 - Math.exp(-6 * dt));
    }
    keepClear(dog, player);
    dog.y = ease(dog.y, ground(p, dog.x, dog.z), 14, dt);
    dog.still = dog.v < 0.12 ? dog.still + dt : 0;
    dog.sit = ease(dog.sit, dog.still > SIT_AFTER + dog.ahead * 3 ? 1 : 0, dog.still ? 5 : 12, dt);
    dog.gait = ease(dog.gait, Math.min(1, dog.v / 0.9), 9, dt);
    dog.phase = (dog.phase + dog.v * dt / breeds[dog.name].tie.stride * Math.PI * 2) % (Math.PI * 2);
  }

  function draw(dog, hand) {
    const own = breeds[dog.name], { hip, long } = BREEDS[dog.name], [cy, cz] = own.tie.collar;
    if (own.count >= own.room) return;
    let i = own.count++;
    own.data.place.setXYZW(i, dog.x, dog.y, dog.z, dog.size);
    own.data.stance.setXYZW(i, dog.yaw, dog.phase, dog.gait, dog.sit);
    own.data.fur.setXYZW(i, dog.main.r, dog.main.g, dog.main.b, dog.collar.r);
    own.data.fur2.setXYZW(i, dog.second.r, dog.second.g, dog.second.b, dog.collar.g + Math.floor(dog.collar.b * 255));
    if (leashes.count >= leashes.room) return;
    // The collar, tipped along with the back
    const tip = dog.sit * 0.62, dy = cy - hip, dz = cz + long / 2;
    const y = (hip + dy * Math.cos(tip) + dz * Math.sin(tip) - Math.sin(tip) * long) * dog.size, z = (-long / 2 - dy * Math.sin(tip) + dz * Math.cos(tip)) * dog.size;
    const nx = dog.x + Math.sin(dog.yaw) * z, ny = dog.y + y, nz = dog.z + Math.cos(dog.yaw) * z;
    i = leashes.count++;
    leashes.data.hand.setXYZW(i, ...hand, Math.max(0, 0.34 - Math.hypot(nx - hand[0], ny - hand[1], nz - hand[2]) * 0.22));
    leashes.data.neck.setXYZ(i, nx, ny, nz);
    leashes.data.band.setXYZ(i, dog.collar.r, dog.collar.g, dog.collar.b);
  }

  return {
    has: (p) => p.index % ONE_IN === 5,
    begin() { for (const one of pools) one.count = 0; },
    // One person who is drawn this frame, with the dogs. ground(p, x, z): height of the pavement
    walk(p, dt, distance, ground) {
      if (distance > FAR) return;
      p.rig.ragdollPoints(points);
      for (const dog of dogsOf(p)) {
        step(dog, p, dt, ground);
        const o = (dog.side > 0 ? RAGDOLL_POINTS.WRIST_L : RAGDOLL_POINTS.WRIST_R) * 3;
        draw(dog, [points[o], points[o + 1] - 0.07, points[o + 2]]);
      }
    },
    end() {
      for (const { geometry, data, count } of pools) {
        geometry.instanceCount = count;
        if (!count) continue;
        for (const attr of Object.values(data)) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, count * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
    }
  };
}

export { createDogs };
