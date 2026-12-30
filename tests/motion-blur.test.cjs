const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const point = () => ({ x: 0, y: 0, set(x, y) { Object.assign(this, { x, y }); }, clampScalar() {}, sub() {} });
const saved = {};
const { MotionBlur } = loadModule(readFileSync(join(__dirname, '../js/motion-blur.js'), 'utf8'), {
  imports: { 'three/webgpu': { Vector2: class { constructor() { Object.assign(this, point()); } }, Vector3: class {} }, 'three/tsl': { uniform: (value) => ({ value }) } },
  globals: { localStorage: { getItem: (key) => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; } } }
});
MotionBlur.prototype.place = () => false;
const camera = { position: { distanceTo: () => 6 } };
const after = (blur, speed, nitro) => {
  for (let i = 0; i < 180; i++) blur.update(1 / 60, camera, { speed, heading: 0, position: { x: 0, y: 0, z: 0 } }, nitro);
  return blur.strength.value;
};

test('the blur grows with speed, is strongest with nitro and gone at a standstill or when switched off', () => {
  const blur = new MotionBlur();
  const slow = after(blur, 8), fast = after(blur, 34), nitro = after(blur, 60, true);
  assert.equal(slow, 0);
  assert.ok(fast > 0.02 && nitro > fast * 1.5);
  assert.equal(after(blur, 0), 0);
  blur.toggle();
  assert.equal(after(blur, 60, true), 0);
  assert.equal(new MotionBlur().enabled, false);
});
