const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const read = (name) => readFileSync(join(__dirname, '../js', name), 'utf8');
const layout = loadModule(read('parking-layout.js'), { imports: { './random.js': loadModule(read('random.js')), './parking-sites.js': loadModule(read('parking-sites.js')) } });
const { parkingLots, inParking, placeOf } = layout;

test('the spaces of a lot lie inside it, apart from each other and from the way in', () => {
  const lots = parkingLots(() => true);
  assert.ok(lots.length > 50);
  for (const lot of lots) {
    assert.ok(lot.spaces.length >= 8);
    lot.spaces.forEach(({ x, z }, i) => {
      assert.ok(inParking([lot], x, z));
      const v = (x - lot.x) * lot.sin + (z - lot.z) * lot.cos, u = (x - lot.x) * lot.cos - (z - lot.z) * lot.sin;
      assert.ok(v > 0 || Math.abs(u - lot.door) > 3.5, 'the way in is free');
      for (const other of lot.spaces.slice(i + 1)) assert.ok(Math.hypot(other.x - x, other.z - z) > 2.5);
    });
    const door = placeOf(lot, lot.door, -11);
    assert.ok(inParking([lot], door.x, door.z));
  }
});

test('the way in avoids what stands on the sidewalk', () => {
  const [first] = parkingLots(() => true), pole = placeOf(first, first.door, -10), clear = (x, z) => Math.hypot(x - pole.x, z - pole.z) > 0.9;
  const [moved] = parkingLots(clear);
  assert.notEqual(moved.entry, first.entry);
});
