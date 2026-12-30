import assert from 'node:assert/strict';
import test from 'node:test';
import { squeeze, unsqueeze } from '../js/sun-map.js';

test('the shadows come out of the file as they went in', () => {
  const width = 37, texels = Uint16Array.from({ length: width * 21 }, (_, i) => (i * 40503) ^ (i >> 3));
  assert.deepEqual(unsqueeze(squeeze(texels, width), width), texels);
});

test('a flat roof takes next to nothing', () => {
  const width = 64, texels = Uint16Array.from({ length: width * 64 }, (_, i) => 1000 + (i % width) * 3 + Math.floor(i / width) * 7);
  assert.equal(squeeze(texels, width).subarray(width * 2).filter((byte, i) => byte && i % width > 1).length, 0);
});
