const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const { hedgePieces } = loadModule(readFileSync(join(__dirname, '../js/hedges.js'), 'utf8'));

for (const turn of [0, 0.5, 2.1]) {
  test(`pieces cover a hedge turned by ${turn}`, () => {
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const outline = [[-15, -2], [15, -2], [15, 2], [-15, 2]].map(([x, z]) => ({ x: 100 + x * cos - z * sin, z: x * sin + z * cos }));
    const pieces = hedgePieces(outline);
    const area = pieces.reduce((sum, p) => sum + p.length * p.width, 0);
    assert.ok(Math.abs(area - 120) < 0.01);
    assert.ok(pieces.every((p) => p.length < 2 && p.width < 2));
    // Three.js turns the box's long axis to (cos yaw, -sin yaw)
    assert.ok(Math.abs(Math.cos(pieces[0].yaw) * sin + Math.sin(pieces[0].yaw) * cos) < 1e-9);
  });
}
