import test from 'node:test';
import assert from 'node:assert/strict';
import { FrameKeeper } from '../js/frame-keeper.js';

// Plays `seconds` with frames of gap(now, keeper) ms; gives the moments, in s, at which it paused
function play(keeper, seconds, gap, work = 8) {
  const pauses = [];
  let now = 0, last = 0;
  while (now < seconds * 1000) {
    now += gap(now, keeper);
    if (keeper.waits(now)) continue;
    const until = keeper.until;
    keeper.frame(now, now - last, work);
    last = now;
    if (keeper.until !== until) pauses.push(now / 1000);
  }
  return pauses;
}

test('nothing happens at 60 frames a second, nor on other computers', () => {
  assert.deepEqual(play(new FrameKeeper(true), 60, () => 16.7), []);
  assert.deepEqual(play(new FrameKeeper(false), 60, () => 33), []);
});

test('one pause when the chip got slow, and again only when it gets slow again', () => {
  const slow = (now, { paused }) => now > 25000 && now - paused > 20000 ? 33 : 16.7;
  const pauses = play(new FrameKeeper(true), 100, slow);
  assert.ok(pauses.length >= 3 && pauses.length <= 5, String(pauses));
  assert.ok(pauses[0] > 25 && pauses[0] < 27);
});

test('a computer that stays slow is left alone more and more', () => {
  const pauses = play(new FrameKeeper(true), 600, () => 33);
  assert.ok(pauses.length <= 6, String(pauses));
});

test('no pause when the game itself is what takes long', () => {
  assert.deepEqual(play(new FrameKeeper(true), 60, () => 33, 25), []);
});
