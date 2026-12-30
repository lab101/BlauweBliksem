const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const shapes = readFileSync(join(__dirname, '../js/dog-shapes.js'), 'utf8');
const dogs = readFileSync(join(__dirname, '../js/dogs.js'), 'utf8');

test('there are several breeds, each with a coat', () => {
  const breeds = [...shapes.matchAll(/^  (\w+): \{ hip: .*coats: \[\[0x/gm)].map((m) => m[1]);
  assert.ok(breeds.length >= 6);
  assert.equal(new Set(breeds).size, breeds.length);
});

test('one in fourteen people has a dog', () => {
  assert.match(dogs, /ONE_IN = 14\b/);
});
