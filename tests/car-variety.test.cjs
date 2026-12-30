const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const names = ['abs', 'cos', 'float', 'floor', 'fract', 'max', 'min', 'mix', 'sin', 'smoothstep', 'step', 'vec3'];
const { VARIETY, carLift, carriedNames } = loadModule(readFileSync(join(__dirname, '../js/car-variety.js'), 'utf8'), {
  imports: { 'three/tsl': Object.fromEntries(names.map((name) => [name, () => {}])) }
});
const numbers = Array.from({ length: 256 }, (_, i) => i);

test('cars of one kind stand at different heights, within their suspension', () => {
  for (const [kind, { low, high }] of Object.entries(VARIETY)) {
    const lifts = numbers.map((n) => carLift(kind, n));
    assert.ok(lifts.every((lift) => lift >= low - 1e-9 && lift <= high + 1e-9));
    if (high) assert.ok(new Set(lifts.map((lift) => lift.toFixed(3))).size > 15, kind);
  }
});

test('every kind of load turns up on some roof, one at a time', () => {
  for (const [kind, { load, loads }] of Object.entries(VARIETY)) {
    const roofs = numbers.map((n) => carriedNames(kind, n).filter((name) => loads.includes(name)));
    assert.ok(roofs.every((list) => list.length <= 1));
    assert.deepEqual([...new Set(roofs.flat())].sort(), [...loads].sort());
    assert.ok(Math.abs(roofs.filter((list) => list.length).length / 256 - load) < 0.05);
  }
});

test('the cars of the player have nothing on their roof', () => {
  const source = readFileSync(join(__dirname, '../js/player-cars.js'), 'utf8');
  const [, carried] = source.match(/buildCarGeometry\(spec, false, \[([^\]]*)\]/);
  assert.deepEqual(carried.match(/\w+/g), ['antenna', 'spoiler']);
});
