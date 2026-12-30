const REACH = 5, SLOW = 2.5, LEFT = 10; // m, m/s: stop this close, then get this far before the shop opens again
const DRIVE = 1.25; // s in and out
const NOSE = 0.5; // m between the car and the wall
const PACE = 0.04; // speed of the city while the shop is open

const ease = (t) => t * t * (3 - 2 * t);
const turned = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// A smooth way from pose a to pose b { x, y, z, heading }, leaving and arriving straight on
function between(a, b, t) {
  const pull = Math.hypot(b.x - a.x, b.z - a.z) * 0.9;
  const t2 = t * t, t3 = t2 * t;
  const h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
  return {
    y: a.y + (b.y - a.y) * ease(t),
    x: h0 * a.x + h1 * pull * Math.sin(a.heading) + h2 * b.x + h3 * pull * Math.sin(b.heading),
    z: h0 * a.z + h1 * pull * Math.cos(a.heading) + h2 * b.z + h3 * pull * Math.cos(b.heading),
    heading: a.heading + turned(a.heading, b.heading) * ease(t)
  };
}

// The way in and out of a garage: the car drives itself into the doorway and back to where it stopped.
class GarageVisit {
  constructor({ car, nearest, onArrive, onLeft }) {
    Object.assign(this, { car, nearest, onArrive, onLeft });
    this.state = 'away';
    this.pace = 1;
    this.armed = true;
    this.view = 0; // 0-1: from the camera behind the car to the one of the shop
    this.clock = 0;
  }

  get busy() { return this.state !== 'away'; }
  get open() { return this.state === 'shop'; }

  parked() {
    const { garage, car } = this, away = NOSE + (car.front ?? car.halfLength);
    return { y: garage.y, x: garage.x + Math.sin(garage.heading) * away, z: garage.z + Math.cos(garage.heading) * away, heading: garage.heading + Math.PI };
  }

  place({ x, y, z, heading }) {
    const { car } = this;
    car.position.x = car.prevX = x;
    car.position.z = car.prevZ = z;
    car.position.y = y;
    car.heading = heading;
    car.mesh.position.copy(car.position);
    car.mesh.rotation.y = heading;
    car.speed = car.vx = car.vz = car.angularVel = car.steerAngle = 0;
  }

  leave() {
    if (this.state !== 'shop') return;
    [this.state, this.age] = ['out', 0];
  }

  cancel() {
    this.state = 'away';
    this.view = 0;
    this.pace = 1;
  }

  // dt: real time. free: the player drives and nothing else keeps the car
  update(dt, free) {
    const { car } = this;
    this.clock += dt;
    if (this.state === 'away') {
      const garage = this.nearest(car.position), far = Math.hypot(garage.lane.x - car.position.x, garage.lane.z - car.position.z);
      if (far > LEFT) this.armed = true;
      if (free && this.armed && far < REACH && Math.abs(car.speed) < SLOW) {
        Object.assign(this, { state: 'in', garage, age: 0, armed: false, clock: 0, from: { x: car.position.x, y: car.position.y, z: car.position.z, heading: car.heading } });
      }
    } else {
      this.age += dt;
      const t = Math.min(1, this.age / DRIVE);
      if (this.state === 'in') {
        this.place(between(this.from, this.parked(), ease(t)));
        if (t === 1) {
          this.state = 'shop';
          this.onArrive();
        }
      } else if (this.state === 'shop') this.place(this.parked());
      else {
        this.place(between(this.from, this.parked(), 1 - ease(t)));
        if (t === 1) {
          this.state = 'away';
          this.onLeft();
        }
      }
    }
    const inside = this.state === 'in' || this.state === 'shop';
    this.view = Math.max(0, Math.min(1, this.view + (inside ? dt : -dt) / DRIVE));
    this.pace += ((this.state === 'shop' ? PACE : 1) - this.pace) * (1 - Math.exp(-dt * 6));
  }

  // Swings slowly around the car, with the neon behind it
  look(camera) {
    if (!this.view || !this.garage) return;
    const { car, garage } = this, w = ease(this.view), size = car.halfLength;
    const angle = garage.heading + 0.62 * Math.cos(this.clock * 0.32), far = Math.min(13, 6.6 + size * 1.7);
    const { x, z } = this.parked(), y = garage.y;
    const from = camera.position.clone(), turn = camera.quaternion.clone();
    camera.position.set(x + Math.sin(angle) * far, y + 2.3 + size * 0.25, z + Math.cos(angle) * far);
    camera.lookAt(x - Math.sin(garage.heading) * size * 0.4, y + 1.1, z - Math.cos(garage.heading) * size * 0.4);
    camera.position.lerpVectors(from, camera.position, w);
    camera.quaternion.slerpQuaternions(turn, camera.quaternion.clone(), w);
    camera.updateMatrixWorld();
  }
}

export { GarageVisit, between };
