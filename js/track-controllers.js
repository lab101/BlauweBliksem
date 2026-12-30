import * as THREE from 'three/webgpu';
import { ThirdPersonControllerManager } from './controllers.js';

const LOOSE = { road: 0, kerb: 0.04, gravel: 0.34, sand: 0.42 }; // how much grip is gone
const DRAG = { road: 0, kerb: 0, gravel: 2.6, sand: 3.4 }; // m/s² at speed
const CRAWL = 9; // m/s that one always reaches off the road

// How much more a car can do here than in the city, on wide asphalt and racing tyres
const RACE = { speed: 1.72, acceleration: 1.85, powerSpeed: 1.7, grip: 1.45, cornering: 1.45, brake: 1.4, drag: 0.55 }, RACE_NITRO = { ...RACE, speed: 1.22, acceleration: 1.05, powerSpeed: 1.1 };
const raced = (drive, more) => ({ ...drive, ...Object.fromEntries(Object.entries(more).map(([key, times]) => [key, drive[key] * times])) });

const nobody = (type) => ({ type, mesh: Object.assign(new THREE.Group(), { visible: false }), position: new THREE.Vector3(0, -1000, 0), speed: 0, heading: 0 });

// The player's car on the circuit. The same driving as in the city, on the ground of the track, and without anybody else
class TrackControllers extends ThirdPersonControllerManager {
  constructor(scene, ground, colliders) {
    super(scene, colliders);
    this.ground = ground;
    this.near = null;
    this.surface = 'road';
    this.loose = 0;
  }

  createPersonEntity() { return nobody('person'); }

  createCyclistEntity() { return nobody('cyclist'); }

  createHelicopterEntity() { return nobody('helicopter'); }

  setMode() {}

  setCar(next, car = this.entities.car) {
    super.setCar(next, car);
    car.drive = raced(next.drive, RACE);
    if (next.nitroDrive) car.nitroDrive = raced(next.nitroDrive, RACE_NITRO);
  }

  getGroundHeight(x, z) { return this.ground ? this.ground.height(x, z) : 0; }

  stayInside() {}

  place({ x, z, heading }) {
    const car = this.entities.car;
    this.resetInput();
    car.position.set(x, this.getGroundHeight(x, z), z);
    car.heading = heading;
    car.speed = car.vx = car.vz = car.angularVel = car.steerAngle = 0;
    car.pitchVel = car.rollVel = car.heaveY = car.heaveVel = car.slip = 0;
    car.chassisPivot.rotation.x = car.chassisPivot.rotation.z = 0;
    car.lastCollisionSpark = null;
    if (car.stand) car.stand.x = Infinity;
    car.prevX = x;
    car.prevZ = z;
    this.loose = 0;
  }

  update(dt) {
    const car = this.entities.car, { x, z } = car.position;
    this.near = this.ground.path.nearest(x, z, 120, this.found ??= {});
    this.surface = this.ground.surface(this.near);
    this.loose += (LOOSE[this.surface] - this.loose) * (1 - Math.exp(-dt * 7));
    car.slip = this.loose * (car.kind === 'monster' ? 0.3 : 1);
    const pace = Math.abs(car.speed), drag = DRAG[this.surface] * (car.kind === 'monster' ? 0.2 : 1);
    if (drag && pace > CRAWL) car.speed = Math.sign(car.speed) * Math.max(CRAWL, pace - drag * Math.min(1.6, pace / 26) * dt);
    this.updateCar(dt);
    car.mesh.position.copy(car.position);
    car.mesh.rotation.set(car.stand?.pitch ?? 0, car.heading, car.stand?.roll ?? 0, 'YXZ');
    for (const spot of car.headLights) spot.intensity = 0;
  }
}

export { TrackControllers };
