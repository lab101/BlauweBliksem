import assert from 'node:assert/strict';
import test from 'node:test';
import { MenuInput } from '../js/menu-input.js';
import { WheelSettings } from '../js/wheel-settings.js';

const wheel = (more = {}) => ({ steering: 0, pedals: [0, 0, 0], buttons: 0, dpad: null, ...more });
const menu = () => { const connection = { input: wheel() }; return { connection, input: new MenuInput(connection, new WheelSettings({ getItem: () => null, setItem() {} })) }; };
const press = ({ connection, input }, more) => { connection.input = wheel(more); return input.update(1 / 60); };

test('a world is chosen with the d-pad and buttons of the wheel', () => {
  const m = menu();
  press(m);
  assert.equal(press(m, { dpad: 'right' }).step, 1);
  assert.equal(press(m, { dpad: 'right' }).step, 0, 'once for each press');
  press(m);
  assert.equal(press(m, { dpad: 'left' }).step, -1);
  assert.equal(press(m, { buttons: 1 << 1 }).choose, true);
  assert.equal(press(m, { buttons: 1 << 2 }).back, true);
});

test('or by turning it and pressing the gas', () => {
  const m = menu();
  press(m);
  assert.equal(press(m, { steering: 0.9 }).step, 1);
  press(m);
  assert.equal(press(m, { steering: -0.9 }).step, -1);
  assert.equal(press(m, { pedals: [1, 1, 1] }).choose, true);
});

test('what was already held when the menu opened first has to let go', () => {
  const m = menu();
  m.connection.input = wheel({ buttons: 1 << 1, pedals: [1, 1, 1] });
  m.input.reset();
  assert.equal(m.input.update(1 / 60).choose, false);
  press(m);
  assert.equal(press(m, { buttons: 1 << 1 }).choose, true);
});
