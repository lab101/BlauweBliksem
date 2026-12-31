import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, STEP } from '../js/height-field.js';
import { LampMap, MOST } from '../js/lamp-map.js';

const lamp = (more = {}) => ({ x: FIELD.minX + 400, y: 4, z: FIELD.minZ + 400, dist: 14, decay: 1.35, power: 9, ...more });

// Reads the light at a place out of the tiles that were written
function sheet() {
  const all = new Map();
  return {
    write: (tile) => all.set(`${tile.x},${tile.y}`, tile),
    count: () => all.size,
    at(x, z) {
      const u = Math.floor((x - FIELD.minX) / STEP), v = Math.floor((z - FIELD.minZ) / STEP), tile = all.get(`${u - u % 64},${v - v % 64}`);
      if (!tile) return null;
      const i = ((v - tile.y) * tile.width + u - tile.x) * 4, [across, along, root, green] = tile.texels.slice(i, i + 4);
      return { across: across - 128, along: along - 128, power: (root / 255) ** 2 * MOST, green };
    }
  };
}

test('a lamp lights the street below it, less further away and nothing out of reach', () => {
  const one = lamp(), out = sheet();
  new LampMap([one]).drawAll(out.write);
  const below = out.at(one.x, one.z), aside = out.at(one.x + 7, one.z);
  assert.ok(below.power > 0.8 && below.power < 2, String(below.power));
  assert.ok(aside.power > 0.05 && aside.power < below.power / 2);
  assert.ok(aside.across < -60, 'the light comes from the side of the lamp');
  assert.equal(out.at(one.x + 20, one.z)?.power ?? 0, 0);
});

test('a lamp over the edge of a tile lights both sides', () => {
  const edge = FIELD.minX + 64 * STEP * 3, one = lamp({ x: edge }), out = sheet();
  new LampMap([one]).drawAll(out.write);
  assert.ok(Math.abs(out.at(edge - 1, one.z).power - out.at(edge + 1, one.z).power) < 0.05);
});

test('a lamp that is knocked over goes dark, its neighbour stays on, and it comes back when mended', () => {
  const one = lamp(), other = lamp({ x: FIELD.minX + 430 }), out = sheet(), map = new LampMap([one, other]);
  map.drawAll(out.write);
  const before = out.at(one.x, one.z).power, beside = out.at(other.x, other.z).power;
  one.broken = true;
  map.update(out.write);
  assert.equal(out.at(one.x, one.z).power, 0);
  assert.equal(out.at(other.x, other.z).power, beside);
  let writes = 0;
  map.update(() => writes++);
  assert.equal(writes, 0, 'nothing is drawn again when nothing changed');
  one.broken = false;
  map.update(out.write);
  assert.equal(out.at(one.x, one.z).power, before);
});

test('a lamp with a cone shines down, not sideways, and the subway globes stay green', () => {
  const out = sheet(), one = lamp({ y: 9, dist: 25, decay: 1.25, power: 26, cone: [Math.cos(0.96), Math.cos(0.17)], tx: FIELD.minX + 400, tz: FIELD.minZ + 400 });
  const globe = lamp({ x: FIELD.minX + 900, green: true });
  new LampMap([one, globe]).drawAll(out.write);
  assert.ok(out.at(one.x, one.z).power > 1);
  assert.equal(out.at(one.x + 17, one.z).power, 0);
  assert.equal(out.at(globe.x, globe.z).green, 255);
  assert.equal(out.at(one.x, one.z).green, 0);
});
