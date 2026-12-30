import * as THREE from 'three/webgpu';
import { texture, uniform, uv } from 'three/tsl';
import { createEmblem } from './car-logos.js';
import { carLift } from './car-variety.js';
import { factoryPaint } from './car-looks.js';
import { CALIPERS, FINISHES, PAINTS, RIMS, another, shuffled } from './car-variants.js';
import { createPlateMaterial } from './number-plates.js';
import { taxiColor } from './taxi-color.js';
import { createSportsCar } from './sports-car.js';
import { bodyColor } from './sports-car-materials.js';
import { supercarColor } from './supercar-paint.js';
import { createSupercar } from './supercar.js';
import { createMonsterTruck } from './monster-truck.js';
import { createPizzaScooter } from './pizza-scooter.js';
import { CONE, ICE_CREAM_VAN, createIceCreamMaterial, iceCreamConeGeometry, iceCreamVanGeometry, iceCreamWheelGeometry } from './ice-cream-van-model.js';
import {
  BODY_SPECS, buildCarGeometry, buildLightbarGeometry, buildSteerableWheelGeo, carStyleCode, carTipZ, createCarWheelMaterial,
  createLightbarMaterial, createLoftedCarMaterial, withCarSeed
} from './cars.js';
import { BUS_SPEC, buildBusSignGeometry, buildBusWheelGeo, buildLoftedBusBodyGeometry, createBusWheelMaterial, createLoftedBusMaterial } from './bus.js';

// Speed (m/s), acceleration & grip (m/s²); chase: camera distance and height; eye: height and distance ahead in first person
const CARS = [
  { kind: 'sports', label: 'Sports Car', halfWidth: 0.86, halfLength: 2.18, mass: 1700, engine: 'sports', speed: 41, acceleration: 7.2, grip: 12, agility: 1.12, brake: 12, chase: [5.5, 2.12], eye: [1.3, 0.55] },
  { kind: 'supercar', label: 'Supercar', halfWidth: 0.95, halfLength: 2.26, mass: 1700, engine: 'supercar', speed: 46, acceleration: 9.4, grip: 14, agility: 1.22, brake: 14.5, chase: [5.5, 2.05], eye: [1.12, 0.35] },
  { kind: 'taxi', label: 'Taxi', seed: 54, paint: taxiColor, halfWidth: 0.86, halfLength: 2.18, mass: 1600, engine: 'taxi', speed: 33, acceleration: 3.9, grip: 8.8, chase: [5.7, 2.3], eye: [1.62, 0.55] },
  { kind: 'scooter', label: 'Pizza Scooter', halfWidth: 0.4, halfLength: 0.95, mass: 700, engine: 'scooter', speed: 30, acceleration: 5.6, grip: 14, agility: 1.6, cornering: 1.15, loose: 1, chase: [4.5, 2.15], eye: [1.72, 0.05] },
  { kind: 'monster', label: 'Monster Truck', shape: 'pickup', halfWidth: 1.6, halfLength: 2.85, mass: 5200, engine: 'monster', acceleration: 5.2, grip: 8.6, chase: [8.6, 4], eye: [3.2, 0.6] },
  { kind: 'police', label: 'Police Car', shape: 'sedan', halfWidth: 0.86, halfLength: 2.18, mass: 1700, engine: 'police', acceleration: 4.4, chase: [5.7, 2.4], eye: [1.75, 0.55] },
  { kind: 'suv', label: 'Jeep', seed: 185, paint: 0x2f4a38, halfWidth: 0.92, halfLength: 2.22, mass: 2100, engine: 'suv', speed: 33, acceleration: 4, grip: 8.6, chase: [6.2, 2.6], eye: [1.95, 0.5] },
  { kind: 'bus', label: 'City Bus', halfWidth: 1.27, halfLength: 5.72, mass: 9000, engine: 'bus', speed: 27, acceleration: 2.9, grip: 7, chase: [13.5, 5], eye: [2.5, 6.1] },
  { kind: 'pickup', label: 'Pickup', seed: 84, paint: 0x8a1f24, halfWidth: 0.96, halfLength: 2.78, mass: 2400, engine: 'pickup', speed: 32, acceleration: 3.8, grip: 8.2, chase: [7, 2.8], eye: [2.05, 0.6] },
  { kind: 'van', label: 'Van', seed: 42, paint: 0xf0f3f7, halfWidth: 0.95, halfLength: 2.88, mass: 2700, engine: 'van', speed: 30, acceleration: 3.4, grip: 7.8, chase: [7.6, 3.3], eye: [2.75, 0.9] },
  { kind: 'minivan', label: 'Minivan', seed: 63, paint: 0x9aa2ac, halfWidth: 0.92, halfLength: 2.52, mass: 2000, engine: 'sedan', speed: 32, acceleration: 3.7, grip: 8.4, chase: [6.5, 2.7], eye: [1.95, 0.7] },
  { kind: 'sedan', label: 'Sedan', seed: 186, paint: 0x1457c8, halfWidth: 0.86, halfLength: 2.18, mass: 1600, engine: 'sedan', speed: 34, acceleration: 4.1, grip: 9, chase: [5.7, 2.3], eye: [1.62, 0.55] },
  // Only for who catches an ice cream on the road
  { kind: 'icecream', label: 'Ice Cream Van', special: true, halfWidth: 1, halfLength: 2.84, mass: 2900, engine: 'icecream', speed: 31, acceleration: 4.2, grip: 8.4, agility: 1.05, chase: [8, 3.5], eye: [1.85, 1.0] }
];

// How hard they brake (m/s²): much harder than real ones, a light sports car the hardest and the bus the least.
// The tyres only feel the brake in CARS, or the one of the drive: they keep the grip to steer while braking
const STOPS = {
  supercar: 21.4, sports: 18.6, police: 15, scooter: 14.3, sedan: 14.3, taxi: 13.9, suv: 13.2, minivan: 13.2, icecream: 12.9, pickup: 12.9, van: 12.1, monster: 12.1, bus: 11.1
};

// Emblems on the vehicles with a shape of their own: size, x, y, z, tilt
const EMBLEMS = {
  sports: [[0.1, 0, 0.62, 2.2], [0.11, 0, 0.7, -2.27]],
  supercar: [[0.09, 0, 0.52, 2.0, -1.2], [0.06, 0, 0.795, -2.302]],
  scooter: [[0.075, 0, 0.64, 0.548, -0.1]],
  bus: [[0.3, 0, 0.98, 5.83], [0.3, 0, 1.0, -6.225]]
};

const solid = (mesh) => {
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

function single(geometry, material) {
  const mesh = new THREE.InstancedMesh(geometry, material, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  return mesh;
}

// The brake lamp of a per-instance lamp state, written like the other cars' uniform. These have no reverse lamps.
const lampValue = (lamps) => ({
  w: 0,
  get x() { return lamps.array[0]; },
  set x(brake) {
    if (lamps.array[0] === brake) return;
    lamps.array[0] = brake;
    lamps.needsUpdate = true;
  }
});

function plate(material, y, z, tilt, front) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.01), material);
  mesh.position.set(0, y, z);
  mesh.rotation.set(tilt, front ? 0 : Math.PI, 0, 'YXZ');
  return mesh;
}

function wheelSet(spec, geometries, material, mesh = (geometry) => solid(new THREE.Mesh(geometry, material))) {
  return [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([side, end]) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(side * spec.wheelX, spec.wheelRadius, end * spec.wheelZ);
    const tire = mesh(geometries[side < 0 ? 0 : 1]);
    steerPivot.add(tire);
    return { steerPivot, tire, isFront: end > 0 };
  });
}

// Sports cars only change their paint, its finish, their rims and brakes
function sportsVariants(kind, { paint, alloy, caliper }) {
  const color = shuffled(PAINTS[kind]), rims = shuffled(RIMS), calipers = shuffled(CALIPERS), finish = shuffled(Object.values(FINISHES), 1);
  return () => {
    factoryPaint(kind, color());
    Object.assign(paint, finish());
    const { color: hex, ...metal } = rims();
    alloy.color.set(hex);
    Object.assign(alloy, metal);
    caliper.color.set(calipers());
  };
}

function buildSports(plates) {
  const { body, wheels, carState, lights, materials } = createSportsCar();
  body.add(plate(plates, 0.44, -2.275, 0, false));
  return { body, wheels, carState, lights, vary: sportsVariants('sports', materials), tint: () => bodyColor.value, rear: 2.25, front: 2.2, wheelbase: 2.76, wheelRadius: 0.35, track: 0.8 };
}

function buildSupercar(plates) {
  const car = createSupercar();
  car.body.add(plate(plates, 0.665, -2.318, 0, false));
  return { ...car, vary: sportsVariants('supercar', car.materials), tint: () => supercarColor.value };
}

function buildCar(kind, paint, plates, seed) {
  const spec = BODY_SPECS[kind], number = uniform(seed), color = paint.isNode ? paint : uniform(new THREE.Color(paint));
  color.style ??= uniform(8);
  // The number decides about the windows, rims, height, stickers and wear. Nothing goes on the roof.
  const material = createLoftedCarMaterial(spec, color, number);
  const car = finishCar(spec, solid(new THREE.Mesh(buildCarGeometry(spec, false, ['antenna', 'spoiler']), material)), material.userData.carState, plates, carStyleCode(), carLift(kind, seed), number);
  const paints = PAINTS[kind] && shuffled(PAINTS[kind]);
  car.tint = () => color.value;
  car.vary = () => {
    number.value = another(number.value);
    car.body.position.y = carLift(kind, number.value);
    if (!paints) return;
    color.value.set(paints());
    color.style.value = Math.random() < 0.6 ? 8 : 0;
  };
  return car;
}

// The livery only exists in the traffic's paint, which reads its colour and lamps per instance
function buildPolice(plates) {
  const spec = BODY_SPECS.sedan;
  const style = carStyleCode({ livery: 1 });
  const lamps = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, style]), 4);
  const geometry = buildCarGeometry(spec, false, 0);
  geometry.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(new THREE.Color(0xf6f9fc).toArray()), 3));
  geometry.setAttribute('carState', lamps);
  const number = uniform(0);
  const car = finishCar(spec, solid(single(geometry, createLoftedCarMaterial(spec))), { value: lampValue(lamps) }, plates, style, 0, number);
  car.vary = () => {
    number.value = another(number.value);
    lamps.array[3] = withCarSeed(style, number.value);
    lamps.needsUpdate = true;
  };
  car.tint = () => 0xf6f9fc;
  car.body.add(solid(single(buildLightbarGeometry(spec), createLightbarMaterial())));
  return car;
}

function buildIceCreamVan() {
  const lamps = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 30]), 4), paint = new THREE.InstancedBufferAttribute(new Float32Array(3), 3), material = createIceCreamMaterial();
  const one = (geometry) => {
    geometry.setAttribute('carState', lamps);
    geometry.setAttribute('paintColor', paint);
    return solid(single(geometry, material));
  };
  const body = new THREE.Group(), paints = shuffled(PAINTS.icecream), color = new THREE.Color();
  const cone = new THREE.Group();
  cone.position.set(0, CONE.y, CONE.z);
  cone.add(one(iceCreamConeGeometry()));
  body.add(one(iceCreamVanGeometry()), cone);
  const wheels = wheelSet(ICE_CREAM_VAN, [iceCreamWheelGeometry(-1), iceCreamWheelGeometry(1)], material, one);
  const vary = () => {
    color.set(paints()).toArray(paint.array);
    lamps.array[3] = Math.floor(Math.random() * 60);
    paint.needsUpdate = lamps.needsUpdate = true;
  };
  vary();
  const motion = { update(dt) { cone.rotation.y = (cone.rotation.y + dt * 0.9) % (Math.PI * 2); } };
  return { body, wheels, vary, tint: () => color, motion, carState: { value: lampValue(lamps) }, lights: ICE_CREAM_VAN, ...sizes(ICE_CREAM_VAN) };
}

function finishCar(spec, shell, carState, plates, style = 0, lift = 0, seed = null) {
  const body = new THREE.Group();
  body.position.y = lift;
  body.add(shell);
  for (const front of [true, false]) {
    const y = spec.plates[front ? 0 : 1];
    const slope = Math.atan((carTipZ(spec, y + 0.07, front) - carTipZ(spec, y - 0.07, front)) / 0.14);
    body.add(plate(plates, y, carTipZ(spec, y, front) + (front ? 0.004 : -0.004), front ? slope : -slope, front));
  }
  const wheels = wheelSet(spec, [buildSteerableWheelGeo(spec, -1), buildSteerableWheelGeo(spec, 1)], createCarWheelMaterial({ style, make: spec.name, wheelRadius: spec.wheelRadius, seed }));
  return { body, wheels, carState, lights: spec, ...sizes(spec) };
}

const sizes = (spec) => ({ rear: -spec.zRear, front: spec.zFront, wheelbase: spec.wheelZ * 2, wheelRadius: spec.wheelRadius, track: spec.wheelX });

function signTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = '#0b5cff';
  ctx.fillRect(8, 8, 128, 48);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 38px Inter, Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('BB1', 72, 34);
  ctx.fillStyle = '#7cc8ff';
  ctx.font = '800 34px Inter, Arial, sans-serif';
  ctx.fillText('BLAUWE BLIKSEM', 324, 34, 350);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// The traffic's bus reads its lamps per instance, so this one is a single instance.
function buildBus() {
  const lamps = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4);
  const one = (geometry, material) => {
    geometry.setAttribute('busState', lamps);
    return single(geometry, material);
  };
  const sign = new THREE.MeshBasicNodeMaterial();
  sign.colorNode = texture(signTexture(), uv()).rgb.mul(1.25);
  const body = new THREE.Group();
  body.add(solid(one(buildLoftedBusBodyGeometry(), createLoftedBusMaterial())), one(buildBusSignGeometry(), sign));
  const wheels = wheelSet(BUS_SPEC, [buildBusWheelGeo(-1), buildBusWheelGeo(1)], createBusWheelMaterial());
  let number = 0, empty = 0.99;
  const show = () => {
    lamps.array[3] = number + 1 + empty;
    lamps.needsUpdate = true;
  };
  show();
  return {
    body, wheels, carState: { value: lampValue(lamps) }, lights: BUS_SPEC, ...sizes(BUS_SPEC),
    vary() {
      number = another(number);
      show();
    },
    // How many people are seen in it
    seat(count, seats) {
      empty = count ? Math.max(0, 1 - (count + 2) / seats) : 0.99;
      show();
    }
  };
}

const recolored = (build, kind) => () => {
  const car = build(), paint = shuffled(PAINTS[kind]);
  let main = kind === 'monster' ? 0x0b5cff : 0xd3121c;
  return { ...car, tint: () => main, vary() { const next = paint(); [main] = [next].flat(); car.recolor(next); } };
};

const SPECIAL = { sports: buildSports, supercar: buildSupercar, bus: buildBus, police: buildPolice, icecream: buildIceCreamVan, monster: recolored(createMonsterTruck, 'monster'), scooter: recolored(createPizzaScooter, 'scooter') };

// Every car the player can drive, put together on `chassis` (suspension) and `root` (wheels). Only one shows at a time,
// but they all start visible so their shaders compile behind the loading screen.
function createPlayerCars(root, chassis, baseDrive, nitroDrive) {
  return CARS.map((car) => {
    const plates = createPlateMaterial(car.kind);
    const parts = SPECIAL[car.kind]?.(plates) ?? buildCar(car.kind, car.paint, plates, car.seed);
    for (const [size, x, y, z, tilt = 0] of EMBLEMS[car.kind] ?? []) {
      const badge = createEmblem(car.kind, size);
      badge.position.set(x, y, z);
      badge.rotation.set(tilt, z < 0 ? Math.PI : 0, 0, 'YXZ');
      parts.body.add(badge);
    }
    chassis.add(parts.body);
    for (const { steerPivot } of parts.wheels) (parts.leans ? parts.body : root).add(steerPivot);
    const pace = (car.speed || baseDrive.speed) / baseDrive.speed;
    const felt = car.brake || baseDrive.brake, brake = STOPS[car.kind];
    const own = {
      wheelbase: parts.wheelbase,
      grip: car.grip || baseDrive.grip,
      cornering: baseDrive.cornering * (car.grip || baseDrive.grip) / baseDrive.grip * (car.cornering || 1),
      agility: car.agility || 1, loose: car.loose || 0, brake, brakeShare: felt / brake
    };
    return {
      ...car, ...parts,
      drive: { ...baseDrive, ...own, speed: baseDrive.speed * pace, acceleration: car.acceleration || baseDrive.acceleration },
      nitroDrive: { ...nitroDrive, ...own, speed: nitroDrive.speed * pace, acceleration: nitroDrive.acceleration * pace * pace },
      show(visible) {
        parts.body.visible = visible;
        for (const { steerPivot } of parts.wheels) steerPivot.visible = visible;
        if (!visible) {
          parts.carState.value.x = parts.carState.value.w = 0;
          parts.motion?.rest?.();
        }
      }
    };
  });
}

export { CARS, STOPS, createPlayerCars };
