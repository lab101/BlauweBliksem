const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const load = (file, imports = {}) => loadModule(readFileSync(join(__dirname, '../js', file), 'utf8'), { imports });
const { WantedLevel } = load('wanted-level.js');
const { ChaseRoutes } = load('chase-routes.js');
const { tactic } = load('police-tactics.js');
const { Gearbox } = load('speedometer.js', { './gauge-painter.js': {}, './gauge-styles.js': {} });

const road = (from, to, [sx, sz], [ex, ez]) => {
  const len = Math.hypot(ex - sx, ez - sz);
  return { from, to, sx, sz, dx: (ex - sx) / len, dz: (ez - sz) / len, len, lanes: [0], moves: [] };
};
const run = (wanted, seconds, seen) => { for (let t = 0; t < seconds; t += 0.1) wanted.update(0.1, seen); };

test('trouble brings stars, one lamp post does not', () => {
  const wanted = new WantedLevel();
  assert.equal(Boolean(wanted.commit('object')), false);
  assert.equal(wanted.stars, 0);
  for (let i = 0; i < 40; i++) {
    wanted.commit('explosion');
    run(wanted, 2, true);
  }
  assert.equal(wanted.stars, 5);
});

test('stars stay while the police see the player and go one by one when they do not', () => {
  const wanted = new WantedLevel();
  for (let i = 0; i < 40; i++) {
    wanted.commit('police');
    run(wanted, 2, true);
  }
  const { stars } = wanted;
  run(wanted, 30, true);
  assert.equal(wanted.stars, stars);
  run(wanted, 5, false);
  assert.equal(wanted.stars, stars - 1);
  run(wanted, 8, false);
  assert.equal(wanted.stars, 0);
});

test('a glimpse or a broken lamp post does not start the hiding over, a crime in sight does', () => {
  const after = (happens) => {
    const wanted = new WantedLevel();
    for (let i = 0; i < 40; i++) {
      wanted.commit('police');
      run(wanted, 2, true);
    }
    run(wanted, 3, false);
    happens(wanted);
    run(wanted, 2.5, false);
    return wanted.stars;
  };
  assert.equal(after((wanted) => run(wanted, 0.5, true)), 4);
  assert.equal(after((wanted) => wanted.commit('object')), 4);
  assert.equal(after((wanted) => {
    run(wanted, 0.1, true);
    wanted.commit('object');
  }), 5);
});

test('the chase follows the roads, also against one-way traffic, and gives up where none lead', () => {
  const A = [0, 0], B = [0, 100], C = [100, 100];
  const routes = new ChaseRoutes([road(0, 1, A, B), road(2, 1, C, B), road(8, 9, [500, 500], [500, 560])]);
  routes.aim(100, 100);
  const corner = routes.ahead(0, 50, 70);
  assert.ok(Math.abs(corner.x - 20) < 0.01 && Math.abs(corner.z - 100) < 0.01);
  assert.equal(routes.ahead(500, 520, 10), null);
});

test('police stop around a player who stands still, on different sides', () => {
  const player = { x: 0, z: 0, sin: 0, cos: 1, speed: 0, vx: 0, vz: 0 };
  const goals = [0, 1, 2, 3].map((i) => tactic(i, { x: 1, z: -20, speed: 5 }, player, 30));
  for (const goal of goals) assert.ok(Math.hypot(goal.x, goal.z) < 8);
  for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) assert.ok(Math.hypot(goals[i].x - goals[k].x, goals[i].z - goals[k].z) > 2);
});

test('the gearbox shifts in km/h', () => {
  const box = new Gearbox();
  box.update(0.1, 30);
  assert.equal(box.gear, 0);
  box.update(0.1, 120);
  assert.equal(box.gear, 3);
});
