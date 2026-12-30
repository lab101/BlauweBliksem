const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const point = () => ({ x: 0, y: 0, z: 0 });
class Vector3 { constructor(x, y, z) { Object.assign(this, { x, y, z }); } }
const { ScooterMotion } = loadModule(readFileSync(join(__dirname, '../js/scooter-motion.js'), 'utf8'), {
  imports: { 'three/webgpu': { Vector3 }, './scooter-model.js': { REAR: -0.56, WHEEL: 0.25 } }
});
const make = () => new ScooterMotion({ body: { position: point(), rotation: point() }, bars: { quaternion: { setFromAxisAngle() {} } }, driver: { pose() {} } });
const ride = (motion, seconds, car, nitro) => { for (let t = 0; t < seconds; t += 1 / 60) motion.update(1 / 60, { angularVel: 0, steerAngle: 0, ...car }, nitro); };

test('the pizza scooter rides on its back wheel for as long as the nitro is on', () => {
  const motion = make();
  ride(motion, 3, { speed: 20 }, false);
  assert.equal(motion.up, 0);
  ride(motion, 1.5, { speed: 30 }, true);
  assert.ok(motion.up > 0.35 && motion.up < 0.6);
  // The axle of the back wheel stays where it was
  const { body } = motion, sin = Math.sin(motion.up), cos = Math.cos(motion.up);
  assert.ok(Math.abs(body.position.y + 0.25 * cos - 0.56 * sin - 0.25) < 1e-9);
  assert.ok(Math.abs(body.position.z - 0.25 * sin - 0.56 * cos + 0.56) < 1e-9);
  ride(motion, 1.5, { speed: 30 }, false);
  assert.equal(motion.up, 0);
});

test('the driver looks into a corner', () => {
  const motion = make();
  ride(motion, 1, { speed: 10, angularVel: 0.8, steerAngle: 0.2 }, false);
  assert.ok(motion.look > 0.2 && motion.turn > 0.1);
});
