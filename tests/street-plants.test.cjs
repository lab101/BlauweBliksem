const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const read = (name) => readFileSync(join(__dirname, '../js', name), 'utf8');
const chance = loadModule(read('random.js'));
const { plantsOf } = loadModule(read('plant-beds.js'), { imports: { './random.js': chance } });
const kinds = [...read('plant-shapes.js').matchAll(/^  (\w+): \(far\)/gm)].map((m) => m[1]);

test('a bed always gets the same plants, inside its edges', () => {
  for (let i = 0; i < 200; i++) {
    const bed = { x: i * 7.3, y: 0.2, z: i * -11.1, yaw: 0, length: 1.5, width: 1.5 }, plants = plantsOf(bed);
    assert.equal(JSON.stringify(plants), JSON.stringify(plantsOf(bed)));
    for (const { kind, x, z } of plants) {
      assert.ok(kinds.includes(kind), kind);
      assert.ok(Math.abs(x - bed.x) < 0.8 && Math.abs(z - bed.z) < 0.8);
    }
  }
});

test('every kind of plant grows somewhere', () => {
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    for (const pot of [0, 0.4]) for (const { kind } of plantsOf({ x: i * 13.7, y: 0, z: i * 5.9, length: 1.5, width: 1.5, pot })) seen.add(kind);
  }
  assert.equal(seen.size, kinds.length - 2); // tufts and blades grow in the sidewalks and around the trees
});
