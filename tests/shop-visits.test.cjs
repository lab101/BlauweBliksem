const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');
const { createShopVisits } = loadModule(readFileSync(join(__dirname, '../js/shop-visits.js'), 'utf8'));

function street(walkable = () => true) {
  const door = { x: 4, z: 20, nx: -1, nz: 0, open: 0, user: null };
  const doors = { along: () => [door], hold: (d) => { d.open = Math.min(1, d.open + 0.05); }, update() {} };
  const route = { ax: 0, az: 0, ux: 0, uz: 1, len: 60 };
  const walker = () => ({ ...route, route, placed: true, x: 0, z: 18.7, t: 18.7, dir: 1, v: 1.2, visit: null, rig: {} });
  return { visits: createShopVisits(doors, walkable), door, walker };
}

test('a walker goes into the shop, stays and comes back to the pavement', () => {
  const { visits, walker } = street(), p = walker();
  assert.ok(visits.consider(p));
  const phases = new Set();
  for (let i = 0; i < 3000 && p.visit; i++) {
    phases.add(p.visit.phase);
    visits.step(p, 1 / 60, () => false, () => false);
  }
  assert.deepEqual([...phases], ['in', 'inside', 'out']);
  assert.equal(p.visit, null);
  assert.ok(Math.abs(p.x) < 0.1 && Math.abs(p.z - p.t) < 0.1);
});

test('one person at a time at a door, and none where the way is blocked', () => {
  const { visits, walker } = street();
  assert.ok(visits.consider(walker()));
  assert.equal(visits.consider(walker()), false);
  const blocked = street(() => false);
  assert.equal(blocked.visits.consider(blocked.walker()), false);
});

test('nobody comes out while a vehicle is near', () => {
  const { visits, walker } = street(), p = walker();
  visits.consider(p);
  for (let i = 0; i < 6000; i++) visits.step(p, 1 / 60, () => false, (x) => x < 3);
  assert.equal(p.visit.phase, 'inside');
});
