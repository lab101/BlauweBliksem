const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const { WheelGround } = loadModule(readFileSync(join(__dirname, '../js/wheel-ground.js'), 'utf8'));
const curb = (x) => (x > 0 ? 0.22 : 0);
const close = (a, b, message) => assert.ok(Math.abs(a - b) < 0.004, `${message}: ${a}, not ${b}`);

test('a car half on the sidewalk leans, with every wheel on the ground', () => {
  const stand = new WheelGround();
  for (let i = 0; i < 90; i++) stand.update(curb, 0, 0, 0, 0.8, 1.38, 1 / 60);
  close(stand.y, 0.11, 'height');
  assert.ok(stand.roll > 0.1);
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 0.8 : -0.8;
    close(stand.y + Math.tan(stand.roll) * side + stand.offset(i, 0.8, 1.38), curb(side), 'wheel ' + i);
  }
});

test('driving up the curb raises the car without a jump', () => {
  const stand = new WheelGround();
  let last = 0;
  for (let i = 0; i < 200; i++) {
    stand.update(curb, -5 + i * 0.1, 0, Math.PI / 2, 0.8, 1.38, 1 / 60);
    if (i) assert.ok(Math.abs(stand.y - last) < 0.04);
    last = stand.y;
  }
  close(stand.y, 0.22, 'height on the sidewalk');
  close(stand.pitch, 0, 'pitch on the sidewalk');
});
