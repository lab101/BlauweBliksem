import assert from 'node:assert/strict';
import test from 'node:test';
import { FRONT, GATE, HALF, depotAt, depotColliders, depots, onFrontage } from '../js/depot-layout.js';
import { way } from '../js/depot-visits.js';

const near = (a, b, off = 1e-6) => assert.ok(Math.abs(a - b) < off, `${a} is not ${b}`);

test('six firms have a depot, and every point goes to its frame and back', () => {
  assert.equal(new Set(depots.map((d) => d.firm)).size, 6);
  for (const d of depots) {
    const [x, z] = d.toWorld(...d.toLocal(d.x + 3, d.z - 7));
    near(x, d.x + 3);
    near(z, d.z - 7);
    assert.equal(depotAt(...d.toWorld(0, -20)), d);
    assert.equal(depotAt(...d.toWorld(0, 12)), null);
    assert.ok(onFrontage(...d.toWorld(HALF - 1, -3)));
  }
});

test('a truck fits through both gates', () => {
  const boxes = depotColliders();
  for (const d of depots) for (const gate of ['in', 'out']) for (const lane of [4.6, 5.6]) {
    const path = way(gate, lane);
    for (let u = 0; u <= path.long; u += 0.25) {
      const [x, z] = path.at(u);
      if (z > -1) continue;
      for (const side of [-1.25, 1.25]) {
        const [wx, wz] = d.toWorld(x + side, z);
        assert.ok(!boxes.some((b) => wx > b.minX && wx < b.maxX && wz > b.minZ && wz < b.maxZ), `${d.firm} ${gate} ${u}`);
      }
    }
  }
});

test('the ways are smooth, start or end on the lane and reach into the hall', () => {
  for (const lane of [4.6, 4.9, 5.6]) {
    const into = way('in', lane), out = way('out', lane);
    for (const path of [into, out]) for (let u = 0; u < path.long - 0.1; u += 0.1) {
      const a = path.at(u), b = path.at(u + 0.1);
      near(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.1, 0.002);
    }
    near(into.at(0)[1], lane);
    near(into.at(into.from(20))[0], 20);
    near(into.at(into.long)[0], GATE.in);
    assert.ok(into.at(into.long)[1] < FRONT - 8 && out.at(0)[1] < FRONT - 8);
    near(out.at(out.long)[1], lane);
  }
});
