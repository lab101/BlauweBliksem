const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

// As much of three.js as a row of objects needs
class Object3D {
  constructor(isMesh = false) { Object.assign(this, { isMesh, children: [], userData: {}, visible: true, position: { x: 0 } }); }
  add(...list) { this.children.push(...list); return this; }
  remove(o) { this.children.splice(this.children.indexOf(o), 1); return this; }
  attach(o) { return this.add(o); }
}
const { CALM, SceneRows, TURN, VIEW, stir } = loadModule(readFileSync(join(__dirname, '../js/scene-rows.js'), 'utf8'), { imports: { 'three/webgpu': { Object3D } } });

// Lets through what has x > 0
const planes = new Float64Array(24).fill(0).map((_, i) => i % 4 === 3 ? 1e6 : 0);
planes[0] = 1;
planes[3] = 0;

function world() {
  const scene = new Object3D(), still = new Object3D(), moving = new Object3D();
  still.userData.still = true;
  const at = (parent, x) => {
    const mesh = new Object3D(true);
    mesh.position.x = x;
    parent.add(mesh);
    return mesh;
  };
  const seen = at(still, 10), behind = at(still, -10), car = at(moving, -10);
  scene.add(still, moving);
  const rows = new SceneRows(), changed = new Map();
  const frame = () => {
    const looked = [];
    rows.each(scene, [planes], (o, row) => {
      looked.push(o);
      if (!changed.has(o)) changed.set(o, rows.frame);
      rows.settle(row, { x: o.position.x, y: 0, z: 0, r: 1 }, changed.get(o), VIEW);
    });
    return looked;
  };
  return { scene, still, moving, seen, behind, car, at, rows, frame };
}

const calm = ({ frame }) => { for (let i = 0; i < CALM + TURN + 2; i++) frame(); };
const looks = ({ frame }, o, n = TURN) => Array.from({ length: n }, () => frame().includes(o)).filter(Boolean).length;

test('all is looked at in the order of the tree at first', () => {
  const w = world();
  assert.deepEqual(w.frame(), [w.seen, w.behind, w.car]);
});

test('what stands still out of view is looked at once in a while, the rest always', () => {
  const w = world();
  calm(w);
  assert.equal(looks(w, w.behind), 1);
  assert.equal(looks(w, w.seen), TURN);
  assert.equal(looks(w, w.car), TURN);
});

test('something stirred, or shown again, is looked at in the next frame', () => {
  const w = world();
  calm(w);
  for (let i = 0; i < TURN; i++) {
    stir(w.behind);
    assert(w.frame().includes(w.behind));
  }
  calm(w);
  for (let i = 0; i < TURN; i++) {
    w.still.visible = false;
    assert.deepEqual(w.frame(), [w.car]);
    w.still.visible = true;
    assert(w.frame().includes(w.behind));
  }
});

test('what comes or goes is noticed at once, and the rest stays asleep', () => {
  const w = world();
  calm(w);
  const late = w.at(w.still, -20);
  assert(w.frame().includes(late));
  assert(looks(w, w.behind) <= 1);
  w.still.remove(late);
  assert(!w.frame().includes(late));
});
