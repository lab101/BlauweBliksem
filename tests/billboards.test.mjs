import assert from 'node:assert/strict';
import test from 'node:test';
import { billboardSites, crowds } from '../js/billboard-sites.js';

const FIRMS = ['a', 'b', 'c', 'd', 'e', 'f'];
const wall = (x, z, more) => ({ x, z, nx: 0, nz: 1, width: 24, top: 10, on: (px, pz) => pz < z && pz > z - 12 && Math.abs(px - x) < 12, ...more });
const dice = () => { let n = 0; return () => (n = (n * 7 + 3) % 11) / 11; };

test('billboards stand apart, on roofs that hold them, and never show one firm twice in a row', () => {
  const walls = Array.from({ length: 40 }, (_, i) => wall(i * 100, 0)), sites = billboardSites(walls, FIRMS, dice());
  assert.ok(sites.length > 8);
  for (const a of sites) for (const b of sites) if (a !== b) {
    const away = Math.hypot(a.x - b.x, a.z - b.z);
    assert.ok(away >= 210 && (a.firm !== b.firm || away >= 700));
  }
  assert.equal(billboardSites([wall(0, 0, { width: 12 }), wall(500, 0, { on: () => false })], FIRMS, dice()).length, 0);
});

test('they push aside only what stands close', () => {
  const sites = [{ x: 10, z: 10 }];
  assert.ok(crowds(sites, 14, 12));
  assert.ok(!crowds(sites, 30, 12));
});
