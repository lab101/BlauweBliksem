import assert from 'node:assert/strict';
import test from 'node:test';
import { TrackGround } from '../js/track-ground.js';
import { Laps, readBest, saveBest, timeText } from '../js/track-laps.js';
import { racingLine } from '../js/track-line.js';

const ground = new TrackGround(), { path } = ground;

test('the circuit is a closed lap of a few kilometres that never folds onto itself', () => {
  assert.ok(path.length > 3000 && path.length < 5500);
  const first = path.at(0), last = path.at(path.length - 0.01);
  assert.ok(Math.hypot(first.x - last.x, first.z - last.z) < 0.1);
  for (let a = 0; a < path.count; a += 5) for (let b = a + 60; b < path.count; b += 5) {
    if (a + path.count - b < 60) continue;
    assert.ok(Math.hypot(path.points[a].x - path.points[b].x, path.points[a].z - path.points[b].z) > 40);
  }
});

test('the road is drivable: no steps, and the racing line stays on the asphalt', () => {
  const line = racingLine(path, ground.map.halfWidth);
  for (let s = 0; s < path.length; s += 1) for (const off of [-6, 0, 6]) {
    const p = path.at(s), q = path.at((s + 1) % path.length), high = (r) => ground.height(r.x + r.tz * off, r.z - r.tx * off);
    assert.ok(Math.abs(high(p) - high(q)) < 0.2, `a step at ${s} m`);
  }
  for (const off of line) assert.ok(Math.abs(off) < ground.map.halfWidth);
});

test('asphalt, kerbs and sand lie where they belong', () => {
  const at = (s, off) => { const p = path.at(s); return ground.surface(path.nearest(p.x + p.tz * off, p.z - p.tx * off, 60)); };
  assert.equal(at(400, 0), 'road');
  assert.ok(['gravel', 'sand'].includes(at(400, 12)));
});

const drive = (laps, speed, seconds, from) => { let s = from; for (let t = 0; t < seconds; t += 1 / 60) { s = (s + speed / 60 + laps.length) % laps.length; laps.update(1 / 60, s, speed); } return s; };

test('laps are timed from the green light and the best is kept', () => {
  const counts = [], laps = new Laps(3000, { onCount: (n) => counts.push(n) });
  laps.restart(15);
  for (let i = 0; i < 240; i++) laps.update(1 / 60, 2985, 0);
  assert.deepEqual(counts, [3, 2, 1, 0]);
  const s = drive(laps, 50, 61, 2985);
  assert.equal(laps.lap, 2);
  assert.ok(Math.abs(laps.best.time - 60.7) < 0.1, `${laps.best.time}`);
  drive(laps, 60, 51, s);
  assert.ok(Math.abs(laps.best.time - 50) < 0.6);
  const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  saveBest(storage, laps.best);
  assert.deepEqual(readBest(storage), laps.best);
});

test('a jump over part of the lap and the wrong way give no best time', () => {
  const laps = new Laps(3000);
  laps.restart(0);
  for (let i = 0; i < 240; i++) laps.update(1 / 60, 0, 0);
  let s = drive(laps, 50, 5, 0);
  s = drive(laps, 50, 60, s + 400);
  assert.equal(laps.lap, 2);
  assert.equal(laps.best, null);
  drive(laps, -20, 2, s);
  assert.ok(laps.wrongWay);
});

test('times read as minutes, seconds and thousandths', () => {
  assert.equal(timeText(83.4567), '1:23.457');
  assert.equal(timeText(null), '–:––.–––');
});
