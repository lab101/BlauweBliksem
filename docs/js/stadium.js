import * as THREE from 'three/webgpu';
import { CarFlight } from './car-flight.js';
import { ScoreScreen, adBoards, flagMesh, nameSigns } from './stadium-boards.js';
import { createCrushCars } from './stadium-cars.js';
import { StadiumCrowd } from './stadium-crowd.js';
import { createFloor } from './stadium-floor.js';
import { FireHoops } from './stadium-hoops.js';
import { createNeon } from './stadium-neon.js';
import { CAR, FLOOR, HALF_X, HALF_Z, X, Z, crushCars, crushHeight, hoopBetween, inStadium, outside, stadiumColliders, stadiumHeight } from './stadium-layout.js';
import { CrowdSound } from './stadium-sound.js';
import { ROOF, createStands } from './stadium-stands.js';

const SEEN = 1500, HEARD = 170, BIG = 8; // m: drawn, heard, and a jump worth telling
const RESTORE = 25; // s after the player has gone the crushed cars stand there again
const LAMP = 560, NEON = 420;

// The monster truck stadium. events: onLand(strength, x, y, z, car), onJump(jump), onCrush(x, y, z), onHoop(x, y, z), onEnter()
class Stadium {
  constructor(scene, night) {
    const group = this.group = new THREE.Group(), stands = createStands(night);
    group.name = 'Stadium';
    this.crowd = new StadiumCrowd();
    this.screen = new ScoreScreen(night);
    this.cars = createCrushCars(group);
    this.hoops = new FireHoops();
    this.neon = createNeon(night);
    group.add(this.hoops.group, this.neon.group, stands.group, createFloor(), adBoards(night), nameSigns(night), this.screen.group, flagMesh(stands.cloths), this.crowd.group);
    this.lamps = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
      const lamp = new THREE.SpotLight(0xfff1d8, 0, 170, 0.85, 0.7, 1.1);
      lamp.position.set(X + a * 58, ROOF[0] + 1, Z + b * 60);
      lamp.target.position.set(X + a * 18, 0, Z + b * 14);
      group.add(lamp, lamp.target);
      return lamp;
    });
    scene.add(group);
    group.updateMatrixWorld(true);
    this.colliders = [...stadiumColliders(), ...crushCars.map(({ x, z, turned }) => {
      const a = turned ? CAR.long : CAR.half, b = turned ? CAR.half : CAR.long;
      return { minX: x - a, maxX: x + a, minZ: z - b, maxZ: z + b, minY: 0, maxY: FLOOR + CAR.tall - 0.1, soft: true, stadium: true, crushable: true };
    })];
    this.flight = new CarFlight();
    this.flight.onLand = (strength, jump) => this.landed(strength, jump);
    this.best = 0;
    this.away = 0;
    this.events = {};
  }

  height(x, z) { return inStadium(x, z) ? stadiumHeight(x, z) : null; }

  // Carries the player's car over the hills instead of its own wheels; false outside
  carry(car, track, base, dt) {
    const { flight } = this, { x, z } = car.position, inside = inStadium(x, z, 4);
    const jumped = flight.active && flight.px !== undefined && Math.hypot(x - flight.px, z - flight.pz) > 8;
    if (!inside || jumped) {
      if (flight.active && (jumped || !flight.air)) {
        car.stand = car.wheelStand;
        flight.stop(car.stand, x, z);
        if (jumped) car.stand.x = Infinity;
      }
      if (!flight.active) return false;
    }
    if (!flight.active) {
      if (car.stand.x === Infinity || Math.hypot(x - car.stand.x, z - car.stand.z) > 8) return false; // First it is put down
      car.wheelStand = car.stand;
      flight.start(car.stand);
      car.stand = flight;
    }
    const wasX = flight.px ?? x, wasZ = flight.pz ?? z, monster = car.kind === 'monster', touch = (one) => {
      if (one.hit || flight.air || flight.y > FLOOR + 2.4) return;
      one.hit = true;
      this.events.onCrush?.(one.x, FLOOR + 1, one.z);
      this.crowd.applaud(0.7);
    };
    flight.update((px, pz) => (this.height(px, pz) ?? 0.22) + (monster ? crushHeight(px, pz, touch) : 0), x, z, car.heading, track, base, car.speed, dt);
    car.contactShadow.visible = !flight.air;
    if (flight.air && hoopBetween(wasX, wasZ, x, flight.y + 1.4, z)) {
      this.events.onHoop?.(x, flight.y + 1.4, z);
      this.crowd.applaud(1);
    }
    return true;
  }

  landed(strength, jump) {
    const { car } = this;
    if (!car) return;
    car.speed *= 1 - 0.22 * strength;
    car.heaveVel -= 1.7 * strength;
    this.events.onLand?.(strength, car);
    if (jump.long < BIG) return;
    const long = Math.round(jump.long);
    this.best = Math.max(this.best, long);
    this.screen.show(long, this.best);
    this.crowd.applaud(Math.min(1, 0.45 + jump.long / 45));
    this.events.onJump?.(long, long === this.best);
  }

  // night: 0..1; car: the player's, when that is what the player drives
  update(dt, camera, car, night, audio, particles) {
    const inside = Boolean(car) && inStadium(car.position.x, car.position.z);
    if (inside && !this.inside) this.events.onEnter?.();
    this.inside = inside;
    this.car = car;
    const eye = camera.position, away = Math.hypot(eye.x - X, eye.z - Z), near = away < SEEN;
    this.group.visible = near;
    if (audio) (this.sound ??= new CrowdSound(audio)).update(Math.max(0, 1 - Math.max(0, away - 60) / HEARD), this.crowd.level);
    for (const lamp of this.lamps) lamp.intensity = near && away < 420 ? LAMP * night : 0;
    for (const lamp of this.neon.lamps) lamp.intensity = near && away < 420 ? NEON * night : 0;
    if (!near) return;
    this.hoops.update(dt, eye, night, particles);
    this.crowd.update(dt, eye);
    this.cars.update(dt);
    if (car && inStadium(car.position.x, car.position.z, 5)) {
      this.away = 0;
      if (outside(car.position.x - X, car.position.z - Z) < 0 && Math.abs(car.speed) > 3 && !this.flight.air) this.events.onDirt?.(dt, car);
    } else if ((this.away += dt) > RESTORE && crushCars.some(({ hit }) => hit)) this.cars.restore();
  }
}

export { HALF_X, HALF_Z, Stadium };
