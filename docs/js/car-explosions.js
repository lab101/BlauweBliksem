import * as THREE from 'three/webgpu';
import { plainShape } from './car-extras.js';
import { color, mix, mx_noise_float, positionGeometry, smoothstep } from 'three/tsl';
import { BODY_SPECS } from './cars.js';
import { ballTouchesWreck, collideWithWreck } from './wreck-collisions.js';

const RANGE = 260; // m: how far from the player vehicles can be hit
const WRECK_TIME = 13;
const BURN_TIME = 10;
const GLASS = [0xd9ecf2, 0xffffff, 0x9fb4bd];
const METAL = [0x17181a, 0x3b4046, 0x8d959c];

const up = new THREE.Vector3(0, 1, 0);
const one = new THREE.Vector3(1, 1, 1);
const random = (min, max) => min + Math.random() * (max - min);

// Just the shape: the traffic's own geometry also carries paint and lamp state per instance
function shapeOnly(geometry) {
  const shape = new THREE.BufferGeometry();
  shape.setIndex(geometry.index);
  for (const name of ['position', 'normal', 'uv']) shape.setAttribute(name, geometry.attributes[name]);
  return shape;
}

// City and highway vehicles that blow up: a burning wreck, loose wheels, fire, smoke and flying parts
function createCarExplosions({ scene, particles, bodies, trafficSystem, highwayTraffic, groundAt, onExplode, onCrash }) {
  const charred = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0.2, side: THREE.DoubleSide });
  charred.colorNode = mix(color(0x0b0a09), color(0x4a3529), smoothstep(-0.1, 0.7, mx_noise_float(positionGeometry.mul(2.6))));
  const rubber = new THREE.MeshStandardNodeMaterial({ color: 0x131313, roughness: 0.9 });

  const models = {};
  for (const [kind, geometry] of Object.entries(trafficSystem.models)) {
    addModel(kind, geometry, trafficSystem.wheelSpecs?.[kind] ?? BODY_SPECS[kind]);
  }
  const wheel = shapeOnly(trafficSystem.wheelModel);
  bodies.prepare({ geometry: wheel, material: rubber });

  function addModel(kind, model, wheels) {
    const geometry = plainShape(model);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    models[kind] = { geometry: shapeOnly(geometry), rear: min.z, front: max.z, height: max.y, wheels };
    bodies.prepare({ geometry: models[kind].geometry, material: charred });
  }

  const cityVehicles = [...trafficSystem.cars, ...trafficSystem.buses];
  const others = []; // adds more targets: (near, x, z, range)
  const burning = [];
  const near = [];
  let blownUp = () => {};
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const place = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const spin = new THREE.Vector3();
  const paint = new THREE.Color();

  function fireball(x, y, z, ground, vx, vz, size, paintHex) {
    const at = { x, y, z, ground, vx: vx * 0.3, vz: vz * 0.3 };
    particles.flames(2, { x, y, z, spread: 0.2, burst: 0, size: [6 * size, 8 * size], grow: 0.4, alpha: 0.8, life: [0.12, 0.2], color: 0xffe2a8 });
    particles.flames(Math.round(46 * size), { ...at, spread: 1.3 * size, burst: 7.5, vy: 3, size: [1.4, 3.2], grow: 1.2, alpha: 0.7, drag: 2.2, life: [0.35, 0.95], color: 0xffa640, end: 0xd42000 });
    particles.dust(Math.round(26 * size), { ...at, y: y + 1.2, spread: 1.4 * size, burst: 3.5, vy: 3, size: [1.4, 2.8], grow: 2, alpha: 0.6, drag: 1.4, life: [1.6, 3.4], color: 0x1b1918, end: 0x3a3735 });
    particles.dust(16, { x, y: ground + 0.3, z, spread: 1, burst: 8, size: [1, 2], alpha: 0.35, drag: 3, life: [0.6, 1.2], color: 0xa39c90 });
    particles.sparks(170, { ...at, burst: 15, up: 13, life: [0.5, 1.5] });
    particles.chunks(12, { ...at, spread: 1, burst: 9, up: 13, size: [0.35, 0.8], shape: [1, 0.08, 0.75], life: [5, 9], colors: [paintHex] });
    particles.chunks(60, { ...at, spread: 1, burst: 11, up: 12, size: [0.06, 0.24], shape: [1, 0.35, 1.4], life: [4, 8], colors: [paintHex, ...METAL] });
    particles.chunks(60, { ...at, spread: 1, burst: 9, up: 9, size: [0.03, 0.08], shape: [1, 0.3, 1], colors: GLASS });
  }

  function throwWheels(target, spec, y, vx, vz) {
    const sin = Math.sin(target.yaw), cos = Math.cos(target.yaw);
    const scale = spec.wheelRadius / 0.35;
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const across = side * spec.wheelX, along = end * spec.wheelZ;
        const x = target.x + across * cos + along * sin, z = target.z - across * sin + along * cos;
        const h = y + spec.wheelRadius;
        matrix.compose(place.set(x, h, z), turn.setFromAxisAngle(up, target.yaw), one).scale(velocity.setScalar(scale));
        const out = random(3, 7);
        bodies.add({
          pieces: [{ geometry: wheel, material: rubber, matrix: matrix.clone() }],
          a: [x - cos * 0.1, h, z + sin * 0.1], b: [x + cos * 0.1, h, z - sin * 0.1], ra: 0.14, bounce: 0.5, lifetime: WRECK_TIME,
          velocity: velocity.set(vx * 0.2 + side * cos * out + sin * end * 2, random(4, 9), vz * 0.2 - side * sin * out + cos * end * 2),
          spin: spin.set(random(-7, 7), random(-4, 4), random(-7, 7))
        });
      }
    }
  }

  function explode(target, vx, vz, byPlayer) {
    if (target.blowUp) return target.blowUp(vx, vz);
    const { source, kind, x, y, z, yaw, highway } = target;
    const model = models[kind];
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const speed = highway ? source.v : source.speed;
    const bus = kind === 'bus';
    const centre = model.height * 0.45;
    const point = (along) => [x + sin * along, y + centre, z + cos * along];
    const hop = bus ? 3.2 : random(5.5, 8);
    const flip = (Math.random() < 0.5 ? -1 : 1) * (bus ? 0.25 : random(1.4, 3.6));
    matrix.compose(place.set(x, y, z), turn.setFromAxisAngle(up, yaw), one);
    const body = bodies.add({
      pieces: [{ geometry: model.geometry, material: charred, matrix: matrix.clone() }],
      a: point(model.rear + 0.4), b: point(model.front - 0.4), ra: centre - 0.22, bounce: 0.2, lifetime: WRECK_TIME, solid: true,
      velocity: velocity.set(vx * 0.08 + sin * speed * 0.4, hop, vz * 0.08 + cos * speed * 0.4),
      spin: spin.set(cos * flip, random(-0.8, 0.8), -sin * flip), // end over end
      onLand: (lx, lz) => {
        const ground = groundAt(lx, lz);
        particles.sparks(60, { x: lx, y: ground + 0.1, z: lz, ground, burst: 8, up: 5 });
        particles.dust(8, { x: lx, y: ground + 0.3, z: lz, color: 0x6d675f, alpha: 0.35 });
      }
    });
    const wreck = { x, z, r: bus ? 3 : 1.7 };
    burning.push({ body, wreck, age: 0, due: 0, size: bus ? 1.8 : 1, halfWidth: target.halfWidth, mass: bus ? 9000 : 1400 });
    if (!highway) trafficSystem.wrecks.push(wreck);

    const paintHex = bus ? 0xe8ecf0 : paint.fromArray(target.paint).getHex();
    fireball(x, y + centre, z, y, vx, vz, bus ? 1.7 : 1, paintHex);
    if (!bus) throwWheels(target, model.wheels, y, vx, vz);
    if (target.gone) target.gone();
    else (highway ? highwayTraffic : trafficSystem).explode(source, WRECK_TIME);
    onExplode(x, y + 1, z);
    if (byPlayer) blownUp(kind);
  }

  const cityTarget = (v) => ({
    source: v, kind: v.bus ? 'bus' : v.bodyType, x: v.x, y: v.y || 0, z: v.z, yaw: v.yaw + v.yawOffset, paint: v.paint, highway: false,
    halfWidth: v.halfWidth, halfLength: v.half, height: v.bus ? 3.2 : models[v.bodyType].height
  });
  const highwayTarget = (c) => ({
    source: c, kind: c.kind, x: c.x, y: c.y, z: c.z, yaw: c.yaw, paint: c.col, highway: true,
    halfWidth: 0.95, halfLength: c.len / 2, height: models[c.kind].height
  });

  // Collects the vehicles around (x, z), once a frame before any hits
  function gather(x, z) {
    near.length = 0;
    const close = (v) => Math.abs(v.x - x) < RANGE && Math.abs(v.z - z) < RANGE;
    for (const v of cityVehicles) if (v.edge && close(v)) near.push(cityTarget(v));
    for (const c of highwayTraffic.cars) if (c.placed && c.y > -1 && close(c)) near.push(highwayTarget(c));
    for (const add of others) add(near, x, z, RANGE);
  }

  // Blows up the vehicle a ball of radius r touches, or knocks a wreck about
  function hitWithBall(x, y, z, r, vx, vz, byPlayer = true) {
    for (const b of burning) {
      if (!ballTouchesWreck(b, x, y, z, r)) continue;
      const push = 90 / b.mass;
      b.body.velocity.add(velocity.set(vx * push, 2500 / b.mass, vz * push));
      b.body.angular.y += random(-1, 1) * 1200 / b.mass;
      b.body.still = 0;
      particles.sparks(24, { x, y, z, ground: groundAt(x, z), burst: 6, up: 4 });
      return true;
    }
    for (let i = 0; i < near.length; i++) {
      const t = near[i];
      const dx = x - t.x, dz = z - t.z;
      const reach = t.halfLength + r;
      if (Math.abs(dx) > reach + 1 || Math.abs(dz) > reach + 1 || y - r > t.y + t.height || y + r < t.y) continue;
      const sin = Math.sin(t.yaw), cos = Math.cos(t.yaw);
      if (Math.abs(dx * cos - dz * sin) > t.halfWidth + r || Math.abs(dx * sin + dz * cos) > reach) continue;
      near.splice(i, 1);
      explode(t, vx, vz, byPlayer);
      return true;
    }
    return false;
  }

  function crash(b, player) {
    const speed = collideWithWreck(player, b);
    if (speed < 1) return;
    const y = player.position.y + 0.55;
    if (speed > 2.5) particles.sparks(Math.min(60, Math.round(speed * 4)), { x: b.hitX, y, z: b.hitZ, ground: player.position.y, burst: 5, up: 4 });
    onCrash(b.body, b.hitX, y, b.hitZ, speed);
  }

  function update(dt, player) {
    for (let i = burning.length - 1; i >= 0; i--) {
      const b = burning[i];
      if (player.type !== 'helicopter' && b.age < WRECK_TIME - 0.5) crash(b, player);
      b.age += dt;
      const { x, y, z } = b.body.position;
      b.wreck.x = x;
      b.wreck.z = z;
      if (b.age >= WRECK_TIME) {
        burning.splice(i, 1);
        const at = trafficSystem.wrecks.indexOf(b.wreck);
        if (at >= 0) trafficSystem.wrecks.splice(at, 1);
        continue;
      }
      const heat = Math.min(1, (BURN_TIME - b.age) / 3);
      if (heat <= 0) continue;
      b.due += dt * 26 * heat * b.size;
      const count = Math.floor(b.due);
      b.due -= count;
      if (!count) continue;
      particles.flames(count, { x, y: y + 0.9 * b.size, z, spread: 1.1 * b.size, burst: 0.7, vy: 2, size: [0.8, 1.7], grow: 0.4, alpha: 0.6, life: [0.35, 0.8], color: 0xffa23c, end: 0xc81e00 });
      if (Math.random() < 0.45) {
        particles.dust(1, { x, y: y + 1.3, z, spread: 0.6 * b.size, burst: 0.5, vy: 2.2, size: [0.9, 1.6], grow: 2.6, alpha: 0.45, drag: 0.5, life: [2, 3.6], color: 0x1b1918, end: 0x4a4643 });
      }
    }
  }

  // Clears the wrecks
  function reset() {
    for (const { wreck } of burning) {
      const at = trafficSystem.wrecks.indexOf(wreck);
      if (at >= 0) trafficSystem.wrecks.splice(at, 1);
    }
    burning.length = near.length = 0;
  }

  return {
    reset, gather, hitWithBall, update, near, addModel,
    knows: (kind) => kind in models,
    blowUp: (target) => explode(target, 0, 0, false),
    join: (add) => others.push(add),
    // listen(kind) for every vehicle the player blows up
    onPlayer(listen) { blownUp = listen; }
  };
}

export { createCarExplosions };
