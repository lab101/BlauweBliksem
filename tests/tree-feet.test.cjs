const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const read = (name) => readFileSync(join(__dirname, '../js', name), 'utf8');
const { treeFeet, footGrass } = loadModule(read('tree-feet.js'), { imports: { './random.js': loadModule(read('random.js')) } });
const paved = () => ({ park: 0.2 }), lawn = () => ({ park: 0.9 });
const trees = (more) => Array.from({ length: 200 }, (_, i) => ({ x: i * 7.3, y: 0.2, z: i * -3.7, scale: 0.8, ...more }));

test('every tree in pavement stands in a pit, no tree on a lawn does', () => {
  assert.equal(treeFeet(trees(), paved).pits.length, 200);
  assert.equal(treeFeet(trees({ y: 0.22, pitRot: 1.57, pitS: 0.7, grate: false }), lawn).pits.length, 200);
  assert.equal(treeFeet(trees(), lawn).pits.length, 0);
});

test('trees on a lawn have long grass round the trunk, some a lot and some none', () => {
  const amounts = treeFeet(trees(), lawn).beds.map((bed) => {
    const plants = footGrass(bed);
    for (const { x, z } of plants) assert.ok(Math.hypot(x - bed.x, z - bed.z) < bed.trunk * 1.5 + 1);
    return plants.length;
  });
  assert.ok(amounts.filter((n) => n === 0).length > 10);
  assert.ok(Math.max(...amounts) > 20);
});
