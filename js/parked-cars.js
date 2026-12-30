import * as THREE from 'three/webgpu';
import { BODY_SPECS, buildSteerableWheelGeo, carStyleCode, createCarWheelMaterial, createLoftedCarMaterial } from './cars.js';
import { carLift } from './car-variety.js';
import { PAINTS } from './car-variants.js';
import { PoliceCar } from './police-car.js';
import { prand } from './random.js';
import { createContactShadowMaterial } from './tsl-materials.js';
import { resolveVehicleContact, vehicleContact } from './vehicle-physics.js';

const NEAR = 230, GONE = 270; // m from the player: cars stand in the lots, and are taken away again
const FULL = 0.66; // share of the spaces that is taken
const STREET = [170, 205]; // m: the same for those along the streets
const ROOM = 80; // cars of one kind
const KINDS = ['sedan', 'suv', 'minivan', 'pickup'], TURNS = ['sedan', 'suv', 'sedan', 'minivan', 'suv', 'pickup', 'sedan', 'suv', 'minivan'];
const SIZES = {
  sedan: { halfWidth: 0.88, half: 2.25, mass: 1600 }, suv: { halfWidth: 0.94, half: 2.3, mass: 2100 }, minivan: { halfWidth: 0.94, half: 2.6, mass: 2000 }, pickup: { halfWidth: 0.97, half: 2.86, mass: 2400 }
};
const a = {}, b = {}, hit = {};

// A car nobody is in: it stands still until something shoves it
class ParkedCar extends PoliceCar {
  constructor({ x, z, yaw }, kind, number, world) {
    super({ x, z, heading: yaw }, world, { ...SIZES[kind], track: BODY_SPECS[kind].wheelX, axle: BODY_SPECS[kind].wheelZ });
    const paints = PAINTS[kind], colour = new THREE.Color(paints[Math.floor(prand(x, z, 8) * paints.length)]);
    Object.assign(this, { kind, paint: colour.toArray(), gone: false, moved: false, height: 1.5, style: carStyleCode({ metallic: number % 3 ? 1 : 0, trim: number % 3, wheel: number % 4, seed: number }) });
    this.lift = carLift(kind, number);
    this.settle(1);
  }

  get rolling() { return Math.abs(this.speed) + Math.abs(this.vx) + Math.abs(this.vz) > 0.03 || Math.abs(this.spin) > 0.01; }

  shape(out) {
    out.x = this.x; out.z = this.z; out.prevX = this.prevX; out.prevZ = this.prevZ;
    out.sin = Math.sin(this.heading); out.cos = Math.cos(this.heading);
    out.halfW = this.halfWidth; out.halfL = this.half; out.mass = this.hull.mass;
    out.vx = out.sin * this.speed + this.vx; out.vz = out.cos * this.speed + this.vz; out.angularVel = this.spin;
    return out;
  }

  take({ sin, cos, vx, vz, angularVel }) {
    this.speed = vx * sin + vz * cos;
    this.vx = vx - sin * this.speed;
    this.vz = vz - cos * this.speed;
    this.spin = angularVel;
  }

  // Into another parked car
  bump(other) {
    if (!vehicleContact(this.shape(a), other.shape(b), hit)) return;
    const share = hit.depth / 2;
    this.x += hit.nx * share; this.z += hit.nz * share;
    other.x -= hit.nx * share; other.z -= hit.nz * share;
    other.moved = true;
    if (resolveVehicleContact(a, b, hit) <= 0) return;
    this.take(a);
    other.take(b);
  }
}

// The cars in the parking lots around the player. onCrash(car, x, y, z, speed): the player ran into one
function createParkedCars({ scene, lots, traffic, world, explosions, particles, onCrash }) {
  const around = new THREE.Sphere(new THREE.Vector3(), 1), here = new Map(); // lot -> its cars
  const instanced = (geometry, material, count, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.array.fill(0);
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.boundingSphere = around;
    mesh.count = 1;
    scene.add(mesh);
    return mesh;
  };
  const own = (source, extra) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(source.index);
    for (const [name, data] of Object.entries(source.attributes)) if (!(name in extra)) geometry.setAttribute(name, data);
    for (const [name, data] of Object.entries(extra)) geometry.setAttribute(name, data);
    return geometry;
  };
  const list = (count, size) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
  const models = Object.fromEntries(KINDS.map((kind) => {
    const paint = list(ROOM, 3), state = list(ROOM, 4);
    return [kind, { paint, state, mesh: instanced(own(traffic.models[kind], { paintColor: paint, carState: state }), createLoftedCarMaterial(BODY_SPECS[kind]), ROOM), count: 0 }];
  }));
  const styles = list(ROOM * KINDS.length * 2, 1), wheelMaterial = createCarWheelMaterial({ instanced: true });
  const wheels = [-1, 1].map((side) => instanced(own(buildSteerableWheelGeo(BODY_SPECS.sedan, side), { wheelStyle: styles }), wheelMaterial, styles.count));
  const shadows = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), createContactShadowMaterial(), ROOM * KINDS.length, false);
  shadows.renderOrder = 998;

  function fill(lot) {
    const cars = [];
    lot.spaces.forEach((space) => {
      if (!lot.street && prand(space.x, space.z, 1) > FULL) return;
      const roll = (n) => prand(space.x, space.z, n), kind = TURNS[Math.floor(roll(2) * TURNS.length)];
      const shift = (roll(3) - 0.5) * 0.3, along = (roll(4) - 0.5) * 0.35, turn = (roll(5) - 0.5) * 0.06 + (roll(6) < 0.4 && !lot.street ? Math.PI : 0);
      const at = { x: space.x + Math.cos(space.yaw) * shift + Math.sin(space.yaw) * along, z: space.z - Math.sin(space.yaw) * shift + Math.cos(space.yaw) * along, yaw: space.yaw + turn };
      cars.push(new ParkedCar(at, kind, Math.floor(roll(7) * 256), world));
    });
    here.set(lot, cars);
  }

  function clear(lot) {
    for (const car of here.get(lot)) unmark(car);
    here.delete(lot);
  }

  function unmark(car) {
    const at = traffic.wrecks.indexOf(car.mark);
    if (at >= 0) traffic.wrecks.splice(at, 1);
  }

  const root = new THREE.Object3D(), part = new THREE.Object3D(), matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  root.rotation.order = part.rotation.order = 'YXZ';
  function draw() {
    let n = 0;
    for (const model of Object.values(models)) model.count = 0;
    around.makeEmpty();
    for (const cars of here.values()) for (const car of cars) {
      const model = models[car.kind];
      if (car.gone || model.count >= ROOM) continue;
      const i = model.count++, spec = BODY_SPECS[car.kind], radius = spec.wheelRadius * (1 + Math.max(0, car.lift) * 0.9);
      around.expandByPoint(point.set(car.x, car.y, car.z));
      root.position.set(car.x, car.y, car.z);
      root.rotation.set(car.footing.pitch, car.heading, car.footing.roll);
      root.updateMatrix();
      part.position.set(0, car.lift, 0);
      part.rotation.set(car.pitch, 0, car.rolled);
      part.scale.set(1, 1, 1);
      part.updateMatrix();
      model.mesh.setMatrixAt(i, matrix.multiplyMatrices(root.matrix, part.matrix));
      model.paint.array.set(car.paint, i * 3);
      model.state.array.set([-1, 0, 0, car.style], i * 4);
      wheels.forEach((mesh, k) => {
        for (const front of [0, 1]) {
          part.position.set((k * 2 - 1) * spec.wheelX, radius + car.footing.offset((front ? 0 : 2) + k, spec.wheelX, spec.wheelZ), (front * 2 - 1) * spec.wheelZ);
          part.rotation.set(car.roll, 0, 0);
          part.scale.setScalar(radius / BODY_SPECS.sedan.wheelRadius);
          part.updateMatrix();
          mesh.setMatrixAt(n * 2 + front, matrix.multiplyMatrices(root.matrix, part.matrix));
          styles.array[n * 2 + front] = car.style + Math.max(0, traffic.wheelKinds.indexOf(car.kind)) * 65536;
        }
      });
      part.position.set(0, 0.03, (spec.zFront + spec.zRear) / 2);
      part.rotation.set(0, 0, 0);
      part.scale.set(2 * car.halfWidth + 0.35, 1, spec.zFront - spec.zRear + 0.55);
      part.updateMatrix();
      shadows.setMatrixAt(n++, matrix.multiplyMatrices(root.matrix, part.matrix));
    }
    around.radius = Math.max(0, around.radius) + 6;
    const show = (mesh, count) => {
      mesh.count = Math.max(1, count);
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    };
    for (const { mesh, count, paint, state } of Object.values(models)) {
      show(mesh, count);
      paint.needsUpdate = state.needsUpdate = true;
    }
    for (const mesh of wheels) show(mesh, n * 2);
    show(shadows, n);
    styles.needsUpdate = true;
  }

  explosions.join((near, x, z, range) => {
    for (const cars of here.values()) for (const car of cars) {
      if (car.gone || Math.hypot(car.x - x, car.z - z) > range) continue;
      near.push({
        source: car, kind: car.kind, x: car.x, y: car.y, z: car.z, yaw: car.heading, paint: car.paint, highway: false, halfWidth: car.halfWidth, halfLength: car.half, height: car.height,
        gone() { car.gone = dirty = true; unmark(car); }
      });
    }
  });

  let dirty = true, warmup = 3;
  return {
    here,
    update(dt, player) {
      const { x, y, z } = player.position;
      for (const lot of lots) {
        const far = Math.hypot(lot.x - x, lot.z - z);
        const [near, gone] = lot.street ? STREET : [NEAR, GONE];
        if (far < near && !here.has(lot)) [dirty] = [true, fill(lot)];
        else if (far > gone && here.has(lot)) [dirty] = [true, clear(lot)];
      }
      for (const [lot, cars] of here) {
        const close = player.type !== 'helicopter' && Math.hypot(lot.x - x, lot.z - z) < 60;
        for (const car of cars) {
          if (car.gone) continue;
          if (close && Math.hypot(car.x - x, car.z - z) < 14 && Math.abs(car.y - y) < 1.8) {
            const speed = car.meet(player);
            if (speed > 0) car.moved = dirty = true;
            if (speed > 1) {
              const { hitX, hitZ } = car.hull;
              if (speed > 2.5) particles.sparks(Math.min(50, Math.round(speed * 4)), { x: hitX, y: car.y + 0.6, z: hitZ, ground: car.y, burst: 5, up: 4 });
              onCrash(car, hitX, car.y + 0.6, hitZ, speed);
            }
          }
          if (!car.moved) continue;
          if (!traffic.wrecks.includes(car.mark)) traffic.wrecks.push(car.mark);
          dirty = true;
          car.stand(dt);
          for (const other of cars) if (other !== car && !other.gone && Math.hypot(other.x - car.x, other.z - car.z) < 6) car.bump(other);
          car.collide([]);
          car.settle(dt);
          car.moved = car.rolling;
        }
      }
      if (warmup > 0) {
        warmup--;
        for (const mesh of [shadows, ...wheels, ...Object.values(models).map((model) => model.mesh)]) mesh.visible = true;
      } else if (dirty) {
        draw();
        dirty = false;
      }
    },
    // Every space as it was
    reset() {
      for (const lot of [...here.keys()]) clear(lot);
      dirty = true;
    }
  };
}

export { createParkedCars };
