import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SLOTS, closestPlaces } from '../js/calling-places.js';

const row = (n) => Array.from({ length: n }, (_, i) => ({ x: (i + 1) * 40, z: 0, seen: 500 }));

test('gives the engine only the closest places that are in reach', () => {
  const near = closestPlaces([...row(9), { x: 9000, z: 0, seen: 500 }], { x: 0, z: 0 });
  assert.deepEqual(near.map((n) => n.place.x), [40, 80, 120, 160]);
  assert.deepEqual(closestPlaces([{ x: 9000, z: 0, seen: 500 }], { x: 0, z: 0 }), []);
});

test('a place has faded out before another takes its slot or it goes out of reach', () => {
  const near = closestPlaces([...row(4), { x: 0, z: 161, seen: 500 }], { x: 0, z: 0 });
  assert.ok(near[3].share < 0.01);
  assert.equal(near[0].share, 1);
  assert.ok(closestPlaces([{ x: 499, z: 0, seen: 500 }], { x: 0, z: 0 })[0].share < 0.01);
});

test('the engine has as many slots as the game fills', () => {
  const source = readFileSync(new URL('../engine/passes/LightMaterial.ts', import.meta.url), 'utf8');
  assert.equal(Number(source.match(/PLACES = (\d+)/)[1]), SLOTS);
});
