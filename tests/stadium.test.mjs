import assert from 'node:assert/strict';
import test from 'node:test';
import { GEO } from '../js/nyc-geodata.js';
import { GATE, HALF_X, HALF_Z, STANDS, X, Z, around, crushCars, hoopBetween, hoops, outside, stadiumColliders, stadiumHeight } from '../js/stadium-layout.js';

test('the stadium fits in its block of the map', () => {
  const inBlock = GEO.blocks.some(([poly]) => {
    const xs = poly.filter((_, i) => i % 2 === 0), zs = poly.filter((_, i) => i % 2);
    return Math.min(...xs) < X - HALF_X - STANDS - 4 && Math.max(...xs) > X + HALF_X + STANDS + 4 && Math.min(...zs) < Z - HALF_Z - STANDS - 4 && Math.max(...zs) > Z + HALF_Z + STANDS + 4;
  });
  assert.ok(inBlock);
});

test('one can drive in through both gates without a step', () => {
  let last = 0.22;
  for (let x = X - HALF_X - STANDS + 0.5; x < X - HALF_X + 20; x += 0.5) {
    const y = stadiumHeight(x, Z);
    assert.ok(Math.abs(y - last) < 0.12, `${x}: ${last} to ${y}`);
    last = y;
  }
  assert.equal(stadiumHeight(X, Z - HALF_Z - 3), null);
});

test('every jump has room to run up and lands on the floor', () => {
  for (const [x, z, turned, high, ramp, gap, half] of GEO.stadium.jumps) {
    const long = gap / 2 + ramp, u = turned ? half : long, v = turned ? long : half;
    for (const a of [-1, 1]) for (const b of [-1, 1]) assert.ok(outside(x + a * u, z + b * v) < -4);
    assert.ok(Math.abs(stadiumHeight(X + x + (turned ? 0 : gap / 2), Z + z + (turned ? gap / 2 : 0)) - 0.3 - high) < 0.35);
  }
  assert.equal(crushCars.length, GEO.stadium.jumps.reduce((n, jump) => n + jump[7], 0));
});

test('the walls leave the floor and the gates free', () => {
  const walls = stadiumColliders().filter((c) => c.minY < 5), inside = (x, z) => walls.some(({ minX, maxX, minZ, maxZ, obb }) => {
    if (!obb) return x > minX && x < maxX && z > minZ && z < maxZ;
    const dx = x - obb.cx, dz = z - obb.cz;
    return Math.abs(dx * obb.cs - dz * obb.sn) < obb.hx && Math.abs(dx * obb.sn + dz * obb.cs) < obb.hz;
  });
  for (let u = -HALF_X - STANDS; u <= HALF_X + STANDS; u += 1) assert.ok(!inside(X + u, Z) && !inside(X + u, Z + GATE - 1), `gate at ${u}`);
  for (let u = -HALF_X; u <= HALF_X; u += 2) for (let v = -HALF_Z; v <= HALF_Z; v += 2) if (outside(u, v) < -1.5) assert.ok(!inside(X + u, Z + v), `floor at ${u}, ${v}`);
  for (const side of around(3, 7)) for (const p of side.slice(1, -1)) for (const out of [1, 9, 17, 23]) assert.ok(inside(p.x + p.nx * out, p.z + p.nz * out), `stand at ${p.x}, ${p.z} + ${out}`);
});

test('a jump over the middle of a ramp goes through its burning hoop', () => {
  assert.equal(hoops.length, GEO.stadium.jumps.length);
  for (const { x, y, z, turned } of hoops) {
    const [dx, dz] = turned ? [0, 1] : [1, 0], over = stadiumHeight(x, z);
    for (const way of [-1, 1]) assert.ok(hoopBetween(x - dx * way, z - dz * way, x + dx * way, y, z + dz * way));
    assert.equal(hoopBetween(x - dx, z - dz, x + dx, y + 6, z + dz), null);
    assert.equal(hoopBetween(x + dx, z + dz, x + dx * 2, y, z + dz * 2), null);
    assert.ok(y - over > 2);
  }
});
