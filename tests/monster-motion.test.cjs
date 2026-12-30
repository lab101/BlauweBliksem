const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const { MonsterMotion } = loadModule(readFileSync(join(__dirname, '../js/monster-motion.js'), 'utf8'), { imports: { './monster-body.js': { AXLE: 1.92, TYRE: 0.86 } } });

function ride(speed, seconds = 5) {
  const motion = new MonsterMotion({ rotation: {}, position: {} }), car = { speed, heaveVel: 0, pitchVel: 0 }, landings = [];
  motion.onLand = (strength) => landings.push(strength);
  let most = 0;
  for (let i = 0; i < seconds * 60; i++) {
    motion.update(1 / 60, car, i < 180);
    car.speed += 0.25;
    most = Math.max(most, motion.up);
  }
  return { motion, landings, most };
}

test('nitro from standstill lifts the nose, which lands once with a thud and settles', () => {
  const { motion, landings, most } = ride(0);
  assert.ok(most > 0.35 && most < 0.62, String(most));
  assert.ok(landings.length >= 1 && landings.length <= 2 && landings[0] > 0.6, String(landings));
  assert.equal(motion.up, 0);
});

test('nitro below 60 km/h lifts the nose as well', () => {
  assert.ok(ride(55 / 3.6).most > 0.35);
});

test('nitro above 60 km/h keeps all wheels on the road', () => {
  const { landings, most } = ride(62 / 3.6);
  assert.equal(most, 0);
  assert.equal(landings.length, 0);
});
