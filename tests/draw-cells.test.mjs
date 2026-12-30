import test from 'node:test';
import assert from 'node:assert/strict';
import { Cells, growTree } from '../js/draw-cells.js';

const N = 4000, xs = new Float32Array(N), zs = new Float32Array(N);
let seed = 7;
const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < N; i++) {
  xs[i] = dice() * 600 - 300;
  zs[i] = dice() * 600 - 300;
}
const tree = growTree(xs, zs, N, 12), ball = (i, out) => { out[0] = xs[i]; out[1] = 1; out[2] = zs[i]; out[3] = 1; };
const room = () => ({ first: new Uint32Array(tree.first.length), count: new Uint32Array(tree.first.length), length: 0 });
// Everything with x > 0; the other planes let all through
const planes = new Float64Array(24).fill(0).map((_, i) => i % 4 === 3 ? 1e6 : 0);
planes[0] = 1;
planes[3] = 0;

const drawn = (out, unit = 1) => {
  const seen = new Set();
  for (let p = 0; p < out.length; p++) for (let i = out.first[p]; i < out.first[p] + out.count[p]; i += unit) {
    assert(!seen.has(i / unit), 'drawn once');
    seen.add(i / unit);
  }
  return seen;
};

test('every item is in the order once', () => {
  assert.deepEqual([...tree.order].sort((a, b) => a - b), [...Array(N).keys()]);
});

test('all that is in view is drawn, and most of the rest is not', () => {
  const cells = new Cells(tree, ball, 0), out = room();
  assert(cells.cut(planes, null, out));
  const seen = drawn(out), want = [...tree.order.keys()].filter((i) => xs[tree.order[i]] > -1);
  for (const i of want) assert(seen.has(i));
  assert(seen.size < want.length * 1.35, `${seen.size} of ${want.length}`);
});

test('what is too far away to see is left out', () => {
  const cells = new Cells(tree, ball, 0, 100), eye = new Array(16).fill(0), out = room();
  cells.cut(planes.map((v, i) => i === 3 ? 1e6 : v), eye, out);
  const seen = drawn(out);
  for (let i = 0; i < N; i++) if (Math.hypot(xs[tree.order[i]], zs[tree.order[i]]) < 100) assert(seen.has(i));
  assert(seen.size < N / 3);
});

test('triangles come in threes, and nothing in view gives nothing', () => {
  const cells = new Cells(tree, ball, 3), out = room();
  cells.cut(planes, null, out);
  for (let p = 0; p < out.length; p++) assert.equal(out.first[p] % 3 + out.count[p] % 3, 0);
  assert.equal(cells.cut(planes.map((v, i) => i === 3 ? -1e6 : v), null, out), false);
});
