const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { loadModule } = require('./helpers/module.cjs');

const load = (file, imports = {}) => loadModule(readFileSync(join(__dirname, '../js', file), 'utf8'), { imports });
const kinds = load('shop-kinds.js'), food = load('food-areas.js', { './shop-kinds.js': kinds });

test('every shop of a food area exists and is picked there', () => {
  for (const { name, box: [x0, x1, z0, z1], shops } of food.FOOD_AREAS) {
    for (const [i, shop] of shops.entries()) {
      const pick = food.foodPick((x0 + x1) / 2, (z0 + z1) / 2, (i + 0.5) / shops.length, 0);
      assert.equal(kinds.SHOP_KINDS[Math.floor(pick * kinds.SHOP_KINDS.length)].name, shop, name);
    }
  }
  assert.equal(food.foodPick(5000, 5000, 0.5, 0), null);
});
