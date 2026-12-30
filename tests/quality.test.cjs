const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const { QualitySettings, LEVELS } = loadModule(readFileSync(join(__dirname, '../js/quality-settings.js'), 'utf8'));
const storage = (saved = {}) => ({ getItem: (key) => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; } });

test('quality starts high, takes a level for everything or per item, and is remembered', () => {
  const store = storage(), seen = [];
  const settings = new QualitySettings(store, (levels) => seen.push({ ...levels }));
  assert.equal(settings.all, 'high');
  settings.setAll('low');
  assert.ok(Object.entries(seen[0]).every(([, level]) => level === 'low'));
  settings.next('shadows');
  assert.equal(settings.levels.shadows, 'medium');
  assert.equal(settings.all, null);
  const later = new QualitySettings(store);
  assert.equal(later.levels.shadows, 'medium');
  assert.equal(later.levels.lights, 'low');
  for (let i = 0; i < LEVELS.length; i++) later.next('lights');
  assert.equal(later.levels.lights, 'low');
});

test('a broken saved quality falls back to high', () => {
  assert.equal(new QualitySettings(storage({ 'nyc-quality': '{"shadows":"nope"' })).all, 'high');
  assert.equal(new QualitySettings(storage({ 'nyc-quality': '{"shadows":"nope"}' })).all, 'high');
});
