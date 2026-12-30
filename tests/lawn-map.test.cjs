const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const { LawnMap, SIZE, PIXEL, NONE } = loadModule(readFileSync(join(__dirname, '../js/lawn-map.js'), 'utf8'));
const square = (x0, z0, x1, z1, y) => [x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1];
const at = (map, list, x, z) => list[Math.floor((z - map.z) / PIXEL) * SIZE + Math.floor((x - map.x) / PIXEL)];

test('grass stands on a lawn, not on the path over it or beside it', () => {
  const map = new LawnMap();
  map.add(square(-20, -20, 20, 20, 0.4), null, true);
  map.add(square(-2, -20, 2, 20, 0.45), null, false);
  assert.equal(map.follow(0, 0), true);
  assert.equal(map.follow(1, 1), false);
  assert.ok(Math.abs(at(map, map.heights, 10, 5) - 0.4) < 1e-5);
  assert.equal(at(map, map.heights, 0, 5), NONE);
  assert.equal(at(map, map.heights, 25, 5), NONE);
  assert.ok(map.any);
});

test('tracks stay where they are in the city and fade', () => {
  const map = new LawnMap();
  map.add(square(-100, -100, 100, 100, 0.4), null, true);
  map.follow(0, 0);
  map.tread(4, 4, 4, 6, 0.16, 0.4);
  assert.equal(at(map, map.trodden, 4, 5), 255);
  map.follow(15, -12);
  assert.equal(at(map, map.trodden, 4, 5), 255);
  assert.equal(at(map, map.trodden, 7, 5), 0);
  for (let i = 0; i < 80; i++) map.recover(1);
  assert.equal(at(map, map.trodden, 4, 5), 0);
});
