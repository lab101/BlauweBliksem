const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const read = (file) => readFileSync(join(__dirname, '../js', file), 'utf8');
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
  copy(v) { return Object.assign(this, { x: v.x, y: v.y, z: v.z }); }
  applyQuaternion() { return this; }
}
const physics = loadModule(read('vehicle-physics.js'), {});
const { collideWithWreck, ballTouchesWreck } = loadModule(read('wreck-collisions.js'), {
  imports: { 'three/webgpu': { Vector3 }, './vehicle-physics.js': physics }
});

const wreckAt = (y = 0.6) => ({
  halfWidth: 0.9, mass: 1400,
  body: { position: new Vector3(0, y, 5), half: new Vector3(1.8, 0, 0), radii: [0.5, 0.5], velocity: new Vector3(), angular: new Vector3(), still: 1 }
});
const carAt = (z, speed) => ({
  type: 'car', position: new Vector3(0, 0, z), prevX: 0, prevZ: z - speed / 60, heading: 0, speed, vx: 0, vz: 0,
  angularVel: 0, pitchVel: 0, rollVel: 0, heaveVel: 0, halfWidth: 0.86, halfLength: 2.18, mass: 1700
});

test('a wreck on the road blocks the car and is pushed ahead', () => {
  const wreck = wreckAt(), car = carAt(2.1, 20);
  assert.ok(collideWithWreck(car, wreck) > 15);
  assert.ok(car.speed < 15, `slowed to ${car.speed}`);
  assert.ok(wreck.body.velocity.z >= car.speed);
  assert.ok(wreck.body.position.z - car.position.z >= 2.18 + 0.9 - 1e-6, 'no overlap is left');
  assert.equal(wreck.body.still, 0);
});

test('a wreck still in the air passes over the car', () => {
  const car = carAt(2.1, 20);
  assert.equal(collideWithWreck(car, wreckAt(4)), 0);
  assert.equal(car.speed, 20);
});

test('donuts touch a wreck only where it lies', () => {
  assert.equal(ballTouchesWreck(wreckAt(), 1.5, 0.8, 4.5, 0.4), true);
  assert.equal(ballTouchesWreck(wreckAt(), 0, 0.8, 2, 0.4), false);
});
