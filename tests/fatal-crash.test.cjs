const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const { FatalCrash } = loadModule(readFileSync(join(__dirname, '../js/fatal-crash.js'), 'utf8'), {
  imports: { 'three/webgpu': {}, 'three/addons/utils/BufferGeometryUtils.js': {} }
});

function drive(kmh, hit) {
  const calls = [], car = { cars: [], speed: kmh / 3.6, vx: 0, vz: 0, position: { x: 0, y: 0, z: 0 }, contactShadow: {}, model: { show: (on) => calls.push(on) } };
  const crash = new FatalCrash({ car, explosions: { knows: () => true, blowUp: ({ gone }) => { calls.push('blast'); gone(); } }, onCrash() {}, onEnd: () => calls.push('end') });
  crash.measure();
  car.speed *= -0.25; // the wall already threw it back
  crash.meet(hit / 3.6);
  crash.meet(hit / 3.6);
  for (let i = 0; i < 120; i++) crash.update(1 / 60);
  return { calls, car, crash };
}

test('a crash above 110 km/h blows the car up once, then ends the game', () => {
  const { calls, car, crash } = drive(125, 120);
  assert.deepEqual(calls, ['blast', false, 'end']);
  assert.equal(car.speed, 0);
  crash.reset();
  assert.deepEqual(calls.slice(3), [true]);
  assert.equal(crash.active, false);
});

test('slower crashes and scrapes along a wall go on', () => {
  assert.deepEqual(drive(105, 105).calls, []);
  assert.deepEqual(drive(150, 25).calls, []);
});
