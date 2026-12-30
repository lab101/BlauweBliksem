import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/car-switch-item.js', import.meta.url), 'utf8');
const { shownAt, TURN } = await import('data:text/javascript,' + encodeURIComponent(source.replace(/^import .*$/gm, '')));
const cars = [{ kind: 'sports' }, { kind: 'taxi' }, { kind: 'bus' }, { kind: 'icecream', special: true }];

test('the switch goes through every normal vehicle but the current one', () => {
  const seen = (current) => [0, 1, 2, 3].map((i) => shownAt(cars, current, (i + 0.5) * TURN).kind);
  assert.deepEqual(seen(cars[0]), ['taxi', 'bus', 'taxi', 'bus']);
  assert.deepEqual(seen(cars[3]), ['sports', 'taxi', 'bus', 'sports']);
});
