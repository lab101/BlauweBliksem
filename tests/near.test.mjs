import assert from 'node:assert/strict';
import test from 'node:test';
import { createNear } from '../js/near.js';

test('finds the same as going through everything', () => {
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, place = () => (random() - 0.5) * 900;
  const things = Array.from({ length: 300 }, () => ({ x: place(), z: place() })), near = createNear(things.slice(0, 200));
  for (const thing of things.slice(200)) near.add(thing);
  for (let i = 0; i < 3000; i++) {
    const x = place(), z = place(), r = random() * 60;
    assert.equal(near.within(x, z, r), things.some((t) => Math.hypot(t.x - x, t.z - z) < r));
    assert.equal(near.some(x, z, r, (_, dx, dz) => Math.abs(dx) < r && Math.abs(dz) < r), things.some((t) => Math.abs(t.x - x) < r && Math.abs(t.z - z) < r));
  }
});
