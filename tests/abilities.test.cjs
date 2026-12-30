const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const read = (file) => readFileSync(join(__dirname, '../js', file), 'utf8');
const { Meter } = loadModule(read('ability-meters.js'), {});

test('an emptied meter blocks its ability until it has recharged a quarter', () => {
  const meter = new Meter(10);
  for (let i = 0; i < 20; i++) meter.use(1 / 20);
  assert.equal(meter.level, 0);
  assert.equal(meter.empty, true);
  meter.update(0.7);
  assert.equal(meter.level, 0, 'waits a moment before recharging');
  for (let i = 0; i < 22; i++) meter.update(0.1);
  assert.equal(meter.empty, true);
  for (let i = 0; i < 6; i++) meter.update(0.1);
  assert.equal(meter.empty, false);
  for (let i = 0; i < 100; i++) meter.update(0.1);
  assert.equal(meter.level, 1);
});

test('a double donut makes room for twice as many', () => {
  const meter = new Meter(10);
  meter.use(0.5);
  meter.resize(2);
  let shots = 0;
  for (; !meter.empty; shots++) meter.use(1 / 20);
  assert.equal(shots, 40);
  meter.resize(1);
  assert.equal(meter.level, 1);
});

test('a pickup fills an empty meter at once', () => {
  const meter = new Meter(10);
  meter.use(1);
  meter.fill();
  assert.equal(meter.level, 1);
  assert.equal(meter.empty, false);
});
