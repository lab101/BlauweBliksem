const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const source = readFileSync(join(__dirname, '../js/wheel-controls.js'), 'utf8');
const buttons = loadModule(readFileSync(join(__dirname, '../js/wheel-buttons.js'), 'utf8'));
const LEFT_PADDLE = 1 << 4, RIGHT_PADDLE = 1 << 5, OPTIONS = 1 << 9;

function harness({ mode = 'car', speed = 0 } = {}) {
  const document = { hidden: false };
  const keys = {};
  const calls = [];
  const entity = { speed };
  const controller = {
    activeMode: mode,
    getActiveEntity: () => entity,
    setWheelInput(action, value) { keys[action] = Math.max(0, Math.min(1, value)); },
    clearWheelInput() { for (const key of Object.keys(keys)) keys[key] = 0; }
  };
  const callbacks = { onAction: (action) => calls.push(action) };
  const connection = { input: null };
  const settings = {
    values: { sensitivity: 2, sharpness: 1.5, softness: 0, smoothing: 0 },
    bindings: buttons.cleanBindings(null),
    gasPedal: null,
    setGasPedal(index) { this.gasPedal = index; }
  };
  const { WheelControls } = loadModule(source, { globals: { document }, imports: { './wheel-buttons.js': buttons } });
  const controls = new WheelControls(controller, connection, settings, callbacks);
  const send = (input = {}) => {
    connection.input = { steering: 0, pedals: [0, 0, 0], dpad: null, buttons: 0, ...input };
    controls.update(1 / 60);
  };
  return { controls, connection, controller, document, entity, keys, calls, send, settings };
}

test('steering is analog, scaled by sensitivity and quiet at the centre', () => {
  const { keys, send } = harness();
  send({ steering: 0.0086 });
  assert.equal(keys.left + keys.right, 0);
  send({ steering: 0.25 });
  assert.ok(keys.right > 0.45 && keys.right < 0.5);
  assert.equal(keys.left, 0);
  send({ steering: -0.9 });
  assert.equal(keys.left, 1);
});

for (const gas of [0, 2]) {
  test(`outer pedal ${gas} becomes the gas when it is pressed first, the other one reverse`, () => {
    const { keys, send } = harness();
    const pedals = [0, 0, 0];
    send();
    pedals[gas] = 1;
    send({ pedals });
    assert.equal(keys.forward, 1);
    send({ pedals: [1, 0, 1].map((v, i) => (i === gas ? 0 : v)) });
    assert.equal(keys.forward, 0);
    assert.equal(keys.backward, 1);
  });
}

test('the brake of a strong car is let go in time, so it stops without rolling back', () => {
  const { entity, keys, send } = harness({ speed: 0.3 });
  entity.drive = { brake: 30 };
  send({ pedals: [0, 1, 0] });
  assert.ok(keys.backward > 0.3 && keys.backward * 30 / 60 < 0.3);
});

test('the brake works against the motion and does nothing once stopped', () => {
  const { entity, keys, send } = harness({ speed: 20 });
  const braking = { pedals: [0, 1, 0] };
  send(braking);
  assert.equal(keys.backward, 1);
  entity.speed = -5;
  send(braking);
  assert.equal(keys.forward, 1);
  assert.equal(keys.backward, 0);
  entity.speed = 0;
  send(braking);
  assert.equal(keys.forward + keys.backward, 0);
});

test('paddles ascend and descend in the helicopter', () => {
  const { keys, send } = harness({ mode: 'helicopter' });
  send({ buttons: RIGHT_PADDLE });
  assert.equal(keys.up, 1);
  send({ buttons: LEFT_PADDLE });
  assert.equal(keys.down, 1);
  assert.equal(keys.up, 0);
});

test('a button held while connecting is not a press', () => {
  const { calls, send } = harness();
  send({ buttons: OPTIONS });
  assert.equal(calls.length, 0);
  send();
  send({ buttons: OPTIONS });
  assert.deepEqual(calls, ['map']);
});

test('losing the wheel, hiding the page or opening the map releases everything', () => {
  const { connection, controls, document, keys, send } = harness();
  const driving = { steering: 1, pedals: [1, 0, 0] };
  const released = () => Object.values(keys).every((v) => v === 0);
  send();
  send(driving);
  assert.ok(!released());
  connection.input = null;
  controls.update(1 / 60);
  assert.ok(released());
  send(driving);
  document.hidden = true;
  controls.update(1 / 60);
  assert.ok(released());
  document.hidden = false;
  send(driving);
  controls.setEnabled(false);
  send(driving);
  assert.ok(released());
});

test('the right-hand buttons switch car and do nitro, donuts and radio, never the camera', () => {
  const { calls, controls, send } = harness();
  send();
  for (const button of [0, 1, 2, 3]) {
    send({ buttons: 1 << button });
    if (button === 1) assert.ok(controls.isHeld('nitro'));
    send();
  }
  assert.deepEqual(calls, ['car', 'nitro', 'donuts', 'radio']);
  assert.equal(controls.isHeld('nitro'), false);
  send({ dpad: 'right' });
  assert.equal(calls.at(-1), 'vehicle');
});

test('learning a button reports it once without running its action', () => {
  const { calls, controls, send } = harness();
  const learned = [];
  send();
  controls.learn((input) => learned.push(input));
  send({ buttons: 1 << 7 });
  send({ buttons: 1 << 7 });
  assert.deepEqual(learned, [7]);
  controls.learn((input) => learned.push(input));
  send({ dpad: 'left' });
  assert.deepEqual(learned, [7, 17]);
  assert.deepEqual(calls, []);
});

test('binding a used button swaps the two actions and is remembered', () => {
  const store = new Map();
  const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const settingsSource = readFileSync(join(__dirname, '../js/wheel-settings.js'), 'utf8');
  const { WheelSettings } = loadModule(settingsSource, { globals: { localStorage }, imports: { './wheel-buttons.js': buttons } });
  const settings = new WheelSettings();
  settings.bind('car', settings.bindings.nitro);
  assert.equal(settings.bindings.car, 1);
  assert.equal(settings.bindings.nitro, 0);
  settings.bind('horn', 5);
  assert.equal(new WheelSettings().bindings.car, 1);
  assert.equal(new WheelSettings().bindings.horn, 5);
});

test('switching cars takes over the button the horn had, once', () => {
  assert.equal(buttons.cleanBindings(null).horn, null);
  const old = buttons.cleanBindings({ nitro: 1, donuts: 2, horn: 7, radio: 3 });
  assert.equal(old.car, 7);
  assert.equal(old.horn, null);
  const later = buttons.cleanBindings({ ...old, horn: 5 });
  assert.equal(later.car, 7);
  assert.equal(later.horn, 5);
  assert.equal(buttons.isPressed(1, null), false);
});
