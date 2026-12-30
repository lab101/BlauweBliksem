const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const read = (name) => readFileSync(join(__dirname, '../js', name), 'utf8');
const { SHOP_KINDS } = loadModule(read('shop-kinds.js'));

test('every shop sells things there is a model of, in a window that can be set out', () => {
  const goods = read('shop-goods.js'), displays = read('shop-displays.js');
  const models = new Set([...goods.matchAll(/(?:^ {2}|, |,\s)(\w+): (?:\(\) =>|mug)/gm)].map((m) => m[1]));
  for (const kind of SHOP_KINDS) {
    assert.ok(new RegExp(`^ {4}${kind.layout}\\(b\\)`, 'm').test(displays), `${kind.name}: ${kind.layout}`);
    assert.ok(kind.goods.length >= 4, kind.name);
    for (const name of kind.goods) assert.ok(models.has(name), `${kind.name}: ${name}`);
  }
});

test('the pictures on the goods exist', () => {
  const tiles = new Set(/const TILES = \[([^\]]+)\]/.exec(read('shop-textures.js'))[1].match(/\w+/g));
  assert.equal(tiles.size, 32);
});
