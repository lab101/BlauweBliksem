const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const load = (file, imports = {}) => loadModule(readFileSync(join(__dirname, '../js', file), 'utf8'), { imports });
const { firstEdgeTo } = load('road-route.js');
const { RoadWalker, nextEdge } = load('creature-walk.js', { './road-route.js': { firstEdgeTo } });
const { legPose } = load('creature-gait.js');
const { ArrivalTimer } = load('arrival-timer.js');
const { pinToEdge } = load('map-creatures.js');
const { CameraShake, crashShake } = load('camera-shake.js');
const { MissileAim } = load('missile-aim.js');
const { PlayerDamage } = load('player-damage.js');
const { StarScore } = load('star-score.js');
const { portalClock } = load('portal-clock.js');
const { DeckMap } = load('decks.js');
const { throughTunnel } = load('road-tunnel.js');
const { Boost } = load('boosts.js');
const { pickTarget } = load('candy-cannon.js', { 'three/webgpu': {}, './candy-model.js': {} });

const road = (from, to, [sx, sz], [ex, ez]) => {
  const len = Math.hypot(ex - sx, ez - sz);
  return { from, to, sx, sz, dx: (ex - sx) / len, dz: (ez - sz) / len, len, lanes: [0, 1] };
};

test('a creature only ever moves by walking, also at dead ends and where roads do not meet exactly', () => {
  const A = [0, 0], B = [0, 90], C = [80, 90], D = [80, 200];
  const edges = [road(0, 1, A, B), road(1, 0, [5, 90], [5, 0]), road(1, 2, B, C), road(2, 1, [80, 96], [0, 96]), road(2, 3, C, D)];
  const walker = new RoadWalker(edges, { speed: 4 });
  walker.place(edges[0]);
  const visited = new Set();
  for (let i = 0; i < 40000; i++) {
    const { x, z } = walker;
    walker.step(0.05, 80 * Math.sin(i / 900), 100);
    assert.ok(Math.hypot(walker.x - x, walker.z - z) <= 4 * 0.05 + 1e-9);
    visited.add(`${walker.edge.from}-${walker.edge.to}`);
  }
  assert.ok(visited.size >= 4, 'it keeps going round instead of getting stuck');
});

test('one leg swings while the other carries', () => {
  for (const [rest, lift] of [[0.12, 0.85], [-0.14, -1.05]]) {
    const gait = { thigh: 2.7, shin: 2.6, swing: 0.5, rest, lift };
    assert.ok(legPose(Math.PI / 2, gait).ahead > legPose(Math.PI * 1.5, gait).ahead + 2);
    assert.ok(legPose(0, gait).down < legPose(Math.PI, gait).down);
  }
});

test('damage adds up to game over once, and heals after a while', () => {
  const damage = new PlayerDamage();
  assert.equal(damage.hit(0.4), false);
  damage.update(2);
  assert.equal(damage.level, 0.4);
  for (let i = 0; i < 200; i++) damage.update(0.05);
  assert.ok(damage.level < 0.4 && damage.level > 0);
  damage.reset();
  assert.deepEqual([0.24, 0.24, 0.24, 0.24, 0.24, 0.24].map((hit) => damage.hit(hit)), [false, false, false, false, true, false]);
});

test('ten stars make a level, and the best score outlives game over', () => {
  const kept = {};
  const storage = { getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } };
  const score = new StarScore(storage);
  assert.equal(score.add(9), false);
  assert.equal(score.add(3), true);
  assert.equal(score.level, 2);
  score.reset();
  const later = new StarScore(storage);
  assert.equal(later.stars, 0);
  assert.equal(later.best, 12);
});

test('portals are closed for 40 seconds, then open for 20', () => {
  const seconds = Array.from({ length: 120 }, (_, t) => portalClock(t + 0.5).open);
  for (const start of [0, 60]) {
    assert.ok(seconds.slice(start, start + 40).every((open) => !open));
    assert.ok(seconds.slice(start + 40, start + 60).every((open) => open));
  }
  assert.equal(portalClock(50).blades, 1);
  assert.equal(portalClock(20).blades, 0);
});

test('a deck carries what drives up its ramp, not what passes below', () => {
  const decks = new DeckMap();
  decks.add([[0, 0], [100, 7], [200, 7]].map(([z, y]) => ({ x: 0, z, y })), 6, { close: true });
  let y = 0;
  for (let z = -5; z < 199; z += 0.5) y = decks.height(1, z, y) ?? 0;
  assert.equal(y, 7);
  assert.equal(decks.height(1, 150, 0), null);
  assert.equal(decks.height(9, 150, 7), null);
  assert.equal(decks.walls.length, 5, 'two rails along each piece and one across the end');
});

test('the tunnel leads out of its other mouth, facing out, on the same side of the road', () => {
  const mouths = [{ x: 0, z: 0, dx: 0, dz: 1, half: 7 }, { x: 500, z: 80, dx: 0, dz: 1, half: 7 }];
  assert.equal(throughTunnel(mouths, 0, -3, 0), null);
  assert.equal(throughTunnel(mouths, 3, 6, Math.PI), null, 'coming out does not send you back');
  const out = throughTunnel(mouths, -3, 6, 0);
  assert.ok(Math.cos(out.heading) < -0.99);
  assert.ok(out.x > 501, 'on its right-hand side again');
});

test('a donut multiplier lasts 20 seconds and a new one replaces it', () => {
  const boost = new Boost(20);
  assert.equal(boost.times, 1);
  boost.start(4);
  boost.update(15);
  boost.start(2);
  boost.update(19.9);
  assert.equal(boost.times, 2);
  boost.update(0.2);
  assert.equal(boost.times, 1);
});

test('mega candy aims at the nearest car in sight that no other candy is after', () => {
  const [a, b, c, far] = [10, 20, 30, 300].map((x) => ({ source: `car ${x}`, x, z: 0 }));
  const targets = [c, far, a, b];
  assert.equal(pickTarget(targets, new Set(), 0, 0, () => true), a);
  assert.equal(pickTarget(targets, new Set([a.source]), 0, 0, (t) => t !== b), c);
  assert.equal(pickTarget([far], new Set(), 0, 0, () => true), null);
});

test('one in every three missiles is meant for the player', () => {
  const aim = new MissileAim();
  for (let i = 0; i < 200; i++) {
    const shots = [aim.next(), aim.next(), aim.next()];
    assert.equal(shots.filter((angle) => angle === 0).length, 1);
    assert.ok(shots.every((angle) => angle === 0 || Math.abs(angle) >= 0.5));
  }
});

test('the creatures wait for four minutes of play, unless they are called', () => {
  const timer = new ArrivalTimer();
  assert.equal(timer.update(239), false);
  assert.equal(timer.done, false);
  assert.equal(timer.update(1), true);
  assert.equal(timer.update(1), false, 'they come once');
  timer.reset();
  assert.equal(timer.done, false);
  timer.skip();
  assert.equal(timer.done, true);
});

test('a random creature comes each time, one at a time', () => {
  const { CreaturePicker } = load('creature-picker.js');
  const creature = () => ({ position: null, meterShown: false, called: false, summon() { this.called = true; }, leapAway() { this.position = null; } });
  const both = () => [creature(), creature()];
  for (const [roll, first] of [[0.2, 0], [0.8, 1]]) {
    const all = both(), picker = new CreaturePicker(all, () => roll);
    assert.deepEqual(all.map((c) => picker.mayCome(c)), [first === 0, first === 1]);
  }
  const all = both(), rolls = [0.1, 0.1, 0.9, 0.1], picker = new CreaturePicker(all, () => rolls.shift() ?? 0.1), [rabbit, bird] = all;
  const come = (c) => {
    assert.ok(picker.mayCome(c));
    c.position = {};
    picker.update(0.1);
    assert.ok(!all.some((other) => picker.mayCome(other)));
  };
  const leave = () => { picker.out.position = null; picker.update(0.1); };
  come(rabbit);
  leave();
  come(rabbit);
  leave();
  come(bird);
  bird.meterShown = true;
  picker.update(200);
  assert.ok(bird.position, 'it stays while the player fights it');
  bird.meterShown = false;
  picker.update(1);
  picker.update(1);
  assert.equal(picker.out, null, 'and leaves after a while otherwise');
  come(rabbit);
  picker.call();
  picker.update(0.1);
  assert.ok(bird.called && picker.mayCome(bird), 'calling swaps them');
});

test('a creature off the map gets its marker on the edge, in its direction', () => {
  assert.deepEqual({ ...pinToEdge(20, -30, 340, 200, 17) }, { x: 20, y: -30, angle: null });
  const far = pinToEdge(4000, 1000, 340, 200, 17);
  assert.equal(far.x, 153);
  assert.ok(Math.abs(far.y) <= 83);
  assert.ok(Math.abs(far.angle - Math.atan2(far.y, far.x)) < 1e-9);
});

test('many knocks together shake the camera no more than the strongest, and it settles fast', () => {
  const shake = new CameraShake();
  const camera = { translateX() {}, translateY() {}, rotateX() {}, rotateZ() {} };
  for (let i = 0; i < 20; i++) shake.add(crashShake(10));
  assert.equal(shake.strength, 0.4);
  for (let i = 0; i < 60; i++) shake.update(1 / 60, camera);
  assert.equal(shake.strength, 0);
});

test('a building on a road is found, one beside it is not', () => {
  const roads = new DeckMap();
  roads.add([{ x: 0, z: 0, y: 0 }, { x: 0, z: 3, y: 0 }, { x: 0, z: 6, y: 0 }], 8);
  const crosses = (minX, maxX) => roads.crosses({ minX, maxX, minZ: 0, maxZ: 6 }, (x, z) => x > minX && x < maxX && z > 0 && z < 6);
  assert.equal(crosses(5, 20), true);
  assert.equal(crosses(9, 20), false);
});

const net = (() => {
  // Eight blocks up and down two parallel streets, joined at both ends
  const node = (i) => i;
  const lanes = [1.6, 4.8];
  const edge = (from, to, a, b) => ({ ...road(from, to, a, b), lanes, rx: 0, rz: 0, moves: [] });
  const edges = [edge(node(0), node(1), [0, 0], [0, 180]), edge(node(1), node(2), [14, 194], [180, 194]), edge(node(2), node(3), [194, 180], [194, 0]), edge(node(3), node(0), [180, -14], [14, -14])];
  edges.forEach((e, i) => {
    e.rx = -e.dz;
    e.rz = e.dx;
    e.moves = [{ to: edges[(i + 1) % 4] }];
  });
  return edges;
})();

test('the gang rides on in formation, smoothly, round corners', () => {
  const { GangPath } = load('gang-path.js', { './creature-walk.js': { nextEdge } });
  const { GangRider } = load('gang-rider.js');
  const path = new GangPath(net[0]);
  const riders = Array.from({ length: 9 }, (_, i) => new GangRider(i));
  for (const r of riders) r.s = Math.max(1, 32 - r.back);
  for (let f = 0; f < 60 * 90; f++) {
    const front = riders[0].s;
    path.reach(front + 60, 0, 0);
    path.forget(front);
    for (const r of riders) {
      const { x, z } = r;
      r.ride(1 / 60, front, path, r.look(path, [], riders, () => true));
      if (f) assert.ok(Math.hypot(r.x - x, r.z - z) < 0.6, `rider ${r.index} jumped at ${f}`);
    }
  }
  for (const r of riders) assert.ok(Math.abs(riders[0].s - r.back - r.s) < 1.5);
  assert.ok(riders[0].s > 900);
});

test('riders go round a parked car and wait where the road is full', () => {
  const { GangPath } = load('gang-path.js', { './creature-walk.js': { nextEdge } });
  const { GangRider } = load('gang-rider.js');
  const run = (cars) => {
    const path = new GangPath(net[0]), rider = new GangRider(0);
    rider.s = 5;
    path.reach(200, 0, 0);
    let nearest = Infinity;
    for (let f = 0; f < 60 * 8; f++) {
      rider.ride(1 / 60, rider.s, path, rider.look(path, cars, [rider], () => true));
      for (const c of cars) nearest = Math.min(nearest, Math.max(Math.abs(rider.x - c.x) - c.halfWidth, Math.abs(rider.z - c.z) - c.half));
    }
    return { rider, nearest };
  };
  const car = (x) => ({ x, z: 60, yaw: 0, half: 2.3, halfWidth: 0.95, speed: 0 });
  const past = run([car(-3.2)]);
  assert.ok(past.rider.s > 80 && past.nearest > 0.2, `${past.rider.s} ${past.nearest}`);
  const full = run([-9, -7, -5, -3.2, -1, 1, 3].map(car));
  assert.ok(full.rider.s < 58 && full.rider.waits);
});

test('traffic lets the gang pass and always drives on', () => {
  const { GangConvoy } = load('gang-convoy.js');
  const convoy = new GangConvoy(), lead = { x: 0, z: 0, heading: 0, speed: 12 };
  const oncoming = { x: -5, z: 30, edge: { dx: 0, dz: -1, lanes: [0] } }, same = { x: 1, z: 30, edge: { dx: 0, dz: 1, lanes: [0] } };
  convoy.update(0.1, lead, 27);
  assert.ok(convoy.stops(oncoming));
  assert.ok(!convoy.stops({ ...oncoming, conn: {} }), 'a crossing is kept free');
  assert.ok(!convoy.stops(same), 'nor does it stop in front of the gang');
  convoy.update(13, lead, 27);
  assert.ok(!convoy.stops(oncoming), 'patience ends');
  const other = { ...oncoming };
  assert.ok(convoy.stops(other));
  lead.z = 80;
  convoy.update(0.1, lead, 27);
  assert.ok(!convoy.stops(other), 'the gang is past');
  lead.speed = 0;
  convoy.update(2, lead, 27);
  assert.ok(!convoy.stops({ ...oncoming, z: 100 }), 'the gang stands still');
});

test('a round starts in another part of the city than the one before', () => {
  const { RoundStart } = load('round-start.js');
  const far = net.map((e) => ({ ...e, sx: e.sx + 2000 }));
  const memory = new Map();
  const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
  const portals = [{ x: 0, z: 185 }, { x: 2000, z: 185 }];
  let last = null;
  for (let i = 0; i < 20; i++) {
    const spot = new RoundStart([...net, ...far], portals, storage).next();
    if (last) assert.ok(Math.hypot(spot.x - last.x, spot.z - last.z) > 500);
    last = spot;
  }
});

test('a helicopter lands on a free spot in sight that faces its way', () => {
  const { landingSpots, pickSpot } = load('helicopter-ride.js');
  const spots = landingSpots(net.slice(0, 1), () => 0);
  assert.ok(spots.length > 10 && spots.every((s) => s.z >= 10 && s.z <= 172));
  const at = { x: 0, z: 60, heading: 0 };
  const first = pickSpot(spots, at, [], () => true);
  assert.ok(Math.hypot(first.x, first.z - 60) < 10);
  assert.notEqual(pickSpot(spots, at, [first], () => true), first);
  assert.ok(pickSpot(spots, at, [], (s) => s.z > 100).z > 100);
  assert.ok(pickSpot(spots, { x: 5000, z: 0, heading: 0 }, [], () => false), 'there is always somewhere');
});
