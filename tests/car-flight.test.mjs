import assert from 'node:assert/strict';
import test from 'node:test';
import { CarFlight } from '../js/car-flight.js';
import { PLACE, X, Z, stadiumHeight } from '../js/stadium-layout.js';
import { WheelGround } from '../js/wheel-ground.js';

function drive(ground, speed, from, meters, fps = 60) {
  const stand = new WheelGround(), flight = new CarFlight(), jumps = [], ys = [];
  stand.update(ground, from, 0, Math.PI / 2, 0.9, 1.9, 0.1);
  flight.start(stand);
  flight.onLand = (strength, jump) => jumps.push({ strength, ...jump });
  for (let x = from; x < from + meters; x += speed / fps) {
    flight.update(ground, x, 0, Math.PI / 2, 0.9, 1.9, speed, 1 / fps);
    ys.push([x, flight.y - ground(x, 0), flight.pitch]);
  }
  return { jumps, ys, flight };
}

test('flat ground and small bumps keep the car on the road', () => {
  assert.equal(drive(() => 0.3, 40, 0, 200).jumps.length, 0);
  const { flight } = drive((x) => (x > 20 ? 0.22 : 0), 10, 0, 40);
  assert.ok(Math.abs(flight.y - 0.22) < 0.02);
});

test('a jump clears its gap at speed, about the same at every frame rate', () => {
  const [x, z, , , ramp, gap] = PLACE.jumps[0], ground = (u, w) => stadiumHeight(X + u, Z + z + w) ?? 0.3;
  const [slow, fast] = [30, 120].map((fps) => drive(ground, 21, x - gap / 2 - ramp - 12, 80, fps));
  for (const { jumps, ys } of [slow, fast]) {
    const best = Math.max(...jumps.map((j) => j.long));
    assert.ok(best > gap - 2 && best < 45, `${best} m`);
    assert.ok(ys.every(([, off, pitch]) => off > -0.5 && Math.abs(pitch) < 0.65));
    assert.ok(Math.abs(ys.at(-1)[1]) < 0.15);
  }
  assert.ok(Math.abs(slow.jumps[0].long - fast.jumps[0].long) < 7);
});

test('with nitro a jump still ends inside the stadium', () => {
  const [x, z, , , ramp, gap] = PLACE.jumps[2], ground = (u, w) => stadiumHeight(X + u, Z + z + w) ?? 0.3;
  const { jumps } = drive(ground, 45, x - gap / 2 - ramp - 5, 160);
  const best = Math.max(...jumps.map((j) => j.long));
  assert.ok(best > 30 && best < 90, `${best} m`);
  assert.ok(Math.max(...jumps.map((j) => j.high)) < 7);
});
