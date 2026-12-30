const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const load = (file) => loadModule(readFileSync(join(__dirname, '../js', file), 'utf8'));
const { RoadRoutes } = load('road-routes.js');
const { createBuiltUp } = load('built-up.js');

// Streets every 100 m around square blocks, both ways, without the ones in `closed`
function city(size, closed = []) {
  const node = {}, edges = [];
  for (let i = 0; i <= size; i++) for (let k = 0; k <= size; k++) node[`${i},${k}`] = { x: i * 100, z: k * 100 };
  const add = (from, to) => {
    const dx = (to.x - from.x) / 100, dz = (to.z - from.z) / 100;
    edges.push({ from, to, x0: from.x, z0: from.z, dx, dz, rx: -dz, rz: dx, span: 100, sx: from.x + dx * 8, sz: from.z + dz * 8, len: 84, lanes: [6], half: 8 });
  };
  for (const name of Object.keys(node)) {
    const [i, k] = name.split(',').map(Number);
    for (const other of [`${i + 1},${k}`, `${i},${k + 1}`]) {
      if (!node[other] || closed.includes(`${name}>${other}`)) continue;
      add(node[name], node[other]);
      add(node[other], node[name]);
    }
  }
  return edges;
}
const block = (minX, maxX, minZ, maxZ) => ({ footprints: [{ pts: [{ x: minX, z: minZ }, { x: maxX, z: minZ }, { x: maxX, z: maxZ }, { x: minX, z: maxZ }] }] });
const houses = Array.from({ length: 16 }, (_, i) => block((i % 4) * 100 + 12, (i % 4) * 100 + 88, Math.floor(i / 4) * 100 + 12, Math.floor(i / 4) * 100 + 88));
const long = (pts) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

test('routes stay on the roads and take the shortest way', () => {
  const built = createBuiltUp(houses), routes = new RoadRoutes(city(4), [], built);
  assert.ok(built([{ x: 50, z: 5 }, { x: 50, z: 50 }]));
  const way = routes.find(50, 3, { x: 303, z: 250 });
  assert.equal(built(way), false);
  assert.deepEqual([way[0].x, way[0].z, way.at(-1).x, way.at(-1).z], [50, 3, 303, 250]);
  assert.ok(Math.abs(long(way) - 506) < 1);
  assert.ok(Math.abs(long(routes.find(20, 0, { x: 80, z: 0 })) - 60) < 1e-6, 'straight on along one street');
});

test('routes go around a closed street', () => {
  const routes = new RoadRoutes(city(4, ['1,0>2,0']));
  assert.ok(Math.abs(long(routes.find(50, 0, { x: 250, z: 0 })) - 400) < 1);
});

test('a road with something in the middle is followed along its lane', () => {
  const built = createBuiltUp([block(-2, 2, 15, 85)]), routes = new RoadRoutes(city(1), [], built);
  const way = routes.find(-6, 20, { x: -6, z: 80 });
  assert.equal(built(way), false);
  assert.ok(long(way) < 75);
});

test('side roads join the network, except the ones that are built over', () => {
  const built = createBuiltUp([block(140, 160, -60, -40)]);
  const roads = [{ pts: [{ x: 100, z: 0 }, { x: 100, z: -50 }, { x: 300, z: -50 }] }, { pts: [{ x: 300, z: -50 }, { x: 300, z: 0 }] }];
  const routes = new RoadRoutes(city(4), roads, built);
  const way = routes.find(100, -40, { x: 300, z: -30 });
  assert.equal(built(way), false);
  assert.ok(Math.abs(long(way) - 270) < 1);
  const alone = new RoadRoutes(city(4), [{ pts: [{ x: 600, z: 50 }, { x: 600, z: 90 }] }]);
  assert.ok(alone.find(598, 60, { x: 0, z: 0 }).length > 1, 'a street without a way out is not used');
});
