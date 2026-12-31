import assert from 'node:assert/strict';
import test from 'node:test';
import { WATERFRONT_PIERS, getIslandBoundsAtZ } from '../js/city-config.js';

// The shore highway follows this line: a pier in it sends the road over the water
test('the Hudson shore runs past the piers, not around them', () => {
  for (let z = 2700; z < 4560; z += 3) {
    const step = Math.abs(getIslandBoundsAtZ(z + 3).westX - getIslandBoundsAtZ(z).westX);
    assert.ok(step < 16, `the shore jumps ${step.toFixed(0)} m at z ${z}`);
  }
  for (const name of ['Pier 45', 'Pier 34', 'Pier 26']) {
    const pier = WATERFRONT_PIERS.find((p) => p.name.startsWith(name));
    assert.ok(pier.cx < getIslandBoundsAtZ(pier.cz).westX - 60, `${name} lies in the river`);
  }
});
