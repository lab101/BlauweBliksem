import assert from 'node:assert/strict';
import test from 'node:test';
import { FIELD, STEP, heightField, toByte } from '../js/height-field.js';

const at = (data, x, z) => data[Math.floor((z - FIELD.minZ) / STEP) * FIELD.width + Math.floor((x - FIELD.minX) / STEP)];
const box = (more) => ({ minX: 0, maxX: 40, minZ: 100, maxZ: 130, minY: 0, maxY: 50, ...more });

test('a house stands on the map where it stands in the city, the tallest on top', () => {
  const data = heightField([box(), box({ maxX: 20, maxY: 90 }), box({ maxX: 20, maxY: 30 })]);
  assert.equal(at(data, 10, 115), toByte(90));
  assert.equal(at(data, 30, 115), toByte(50));
  assert.equal(at(data, 50, 115), 0);
  assert.equal(at(data, 30, 95), 0);
});

test('courtyards stay open and turned houses are turned', () => {
  const square = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, z]) => ({ x: 200 + x, z: 200 + z }));
  const yard = heightField([box({ minX: 160, maxX: 240, minZ: 160, maxZ: 240, polygon: { outer: square(40), holes: [square(15)] } })]);
  assert.equal(at(yard, 200, 200), 0);
  assert.equal(at(yard, 170, 200), toByte(50));
  const k = Math.SQRT1_2, turned = heightField([box({ minX: 170, maxX: 230, minZ: 170, maxZ: 230, obb: { cx: 200, cz: 200, hx: 40, hz: 5, cs: k, sn: k } })]);
  assert.equal(at(turned, 220, 180), toByte(50));
  assert.equal(at(turned, 220, 220), 0);
});

test('poles, decks and things in the air keep no light away', () => {
  const data = heightField([box({ maxX: 1 }), box({ minY: 6 }), box({ deck: true }), box({ soft: true })]);
  assert.ok(data.every((v) => v === 0));
});
