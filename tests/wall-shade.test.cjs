const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const inert = {};
const { WallShade } = loadModule(readFileSync(join(__dirname, '../js/wall-shade.js'), 'utf8'), {
  imports: { 'three/webgpu': {}, 'three/tsl': { attribute: inert, float: inert, smoothstep: inert, sqrt: inert }, './tsl-materials.js': { transparentEffectMRT: null } }
});
// Outside is on the right hand of the way round, as in building-footprints.js
const square = [{ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 0 }];
const points = (shade) => [...shade.cells.values()].flatMap(({ position, away }) => away.map((far, i) => ({ x: position[i * 3], z: position[i * 3 + 2], far })));

test('the shade lies outside the house, all the way round its corners', () => {
  const shade = new WallShade();
  shade.add(square, [true, true, true, true]);
  const all = points(shade);
  assert.ok(all.every(({ x, z, far }) => far ? x < 0 || x > 10 || z < 0 || z > 10 : [0, 10].includes(x) && [0, 10].includes(z)));
  assert.ok(all.some(({ x, z }) => x < -0.5 && z < -0.5));
  assert.ok(all.every(({ x, z, far }) => !far || Math.abs(Math.hypot(x - Math.min(10, Math.max(0, x)), z - Math.min(10, Math.max(0, z))) - 1.9) < 1e-6));
});

test('a wall against the house next door has none', () => {
  const shade = new WallShade();
  shade.add(square, [true, false, true, true]);
  assert.ok(points(shade).every(({ x, z }) => !(z > 10 && x > 0 && x < 10)));
});

test('an inner corner is left to both walls', () => {
  const shade = new WallShade(), corner = [{ x: 0, y: 0 }, { x: 0, y: 5 }, { x: -5, y: 5 }, { x: -5, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 0 }];
  shade.add(corner, [true, true, false, false, false, false]);
  assert.equal(points(shade).length, 8);
});
