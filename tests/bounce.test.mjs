import assert from 'node:assert/strict';
import test from 'node:test';
import { shadowTops, spread } from '../js/bake-bounce.js';
import { FIELD, STEP } from '../js/height-field.js';

test('a wall shades what lies behind it, seen from the sun, up to a height that sinks with the distance', () => {
  const heights = new Float32Array(FIELD.width * 2);
  heights[10] = 20;
  const tops = shadowTops(heights, 0.1);
  assert.equal(tops[10], 0);
  assert.equal(tops[11], 20);
  assert.ok(Math.abs(tops[15] - (20 - 4 * STEP * 0.1)) < 1e-4);
  assert.equal(tops[FIELD.width + 11], 0);
});

test('light runs on into the walls next to it, but not across a building', () => {
  const width = 12, texels = new Uint8Array(width * 4);
  texels.set([200, 100, 50, 1]);
  const done = spread(texels, { width, height: 1 });
  assert.deepEqual([...done.slice(0, 8)], [200, 100, 50, 1, 200, 100, 50, 1]);
  assert.equal(done[11 * 4], 0);
});
