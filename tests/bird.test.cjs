const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const load = (file) => loadModule(readFileSync(join(__dirname, '../js', file), 'utf8'), { imports: {} });
const { BirdFlight } = load('bird-flight.js');
const { findPerch, roofAt } = load('roof-perches.js');

const fly = (bird, goal, seconds, watch = () => {}) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    bird.update(1 / 30, goal);
    watch(bird);
  }
};

test('the bird gets where it wants to go without flying through a tower on the way', () => {
  const tower = (x, y, z, r) => Math.abs(x) < 12 + r && Math.abs(z - 60) < 12 + r && y < 300;
  const bird = new BirdFlight(tower);
  bird.place(0, 20, 0, 0);
  fly(bird, { x: 0, y: 20, z: 140, speed: 22 }, 25, ({ x, y, z }) => assert.ok(!tower(x, y, z, 0)));
  assert.ok(Math.hypot(bird.x, bird.z - 140) < 5);
});

test('it rests on flat roofs of the right height, at the edge along the road', () => {
  const block = (minX, maxX, maxY) => ({ minX, maxX, minZ: 0, maxZ: 100, maxY });
  const walls = [block(10, 40, 20), block(-40, -10, 200)];
  const world = {
    ground: () => 0,
    colliders: () => walls,
    contact: (c, x, y, z, r) => x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ && y < c.maxY
  };
  assert.equal(roofAt(world, 20, 50), 20);
  assert.equal(roofAt(world, 0, 50), null);
  const roads = [{ sx: 0, sz: 10, dx: 0, dz: 1, rx: 1, rz: 0, len: 80 }];
  const perch = findPerch(world, roads, 0, -40, 10, 200);
  assert.equal(perch.y, 20);
  assert.ok(perch.x > 10 && perch.x < 14);
  assert.ok(Math.sin(perch.heading) < -0.99);
});

test('it rides on the roof of a bus near by, and leaves one that crashes or is gone', () => {
  const { BusPerch } = load('bus-perch.js');
  const bus = { x: 10, z: 0, y: 0, yaw: 0, yawOffset: 0, speed: 8, vx: 0, vz: 0 }, player = { position: { x: 0, y: 0, z: 0 }, heading: 0, type: 'car', kind: 'taxi' };
  const perch = BusPerch.near([{ ...bus, x: 200 }, bus], player, 60);
  assert.equal(perch.source, bus);
  bus.z = 0.2;
  assert.ok(perch.follow(1 / 60));
  assert.ok(perch.y > 2.8 && perch.z > 0.2 && perch.vz > 7);
  bus.yawOffset = 0.8;
  assert.equal(perch.follow(1 / 60), false);
  assert.equal(BusPerch.near([{ ...bus, x: 200 }], player, 60), null);
  assert.equal(BusPerch.near([], { ...player, kind: 'bus' }, 60).source.kind, 'bus');
});
