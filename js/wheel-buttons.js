// Wheel inputs numbered as in the server's button bits, followed by the d-pad directions
const INPUT_NAMES = ['□', '✕', '○', '△', 'Left paddle', 'Right paddle', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'PS', 'Pad',
  'D-pad ▲', 'D-pad ▶', 'D-pad ▼', 'D-pad ◀'];
const DPAD = { up: 14, right: 15, down: 16, left: 17 }, DPAD_RIGHT = DPAD.right, DPAD_LEFT = DPAD.left;

const WHEEL_ACTIONS = {
  nitro: { label: 'Nitro', input: 1 },
  donuts: { label: 'Fire donuts', input: 2 },
  car: { label: 'Switch car', input: 0 },
  radio: { label: 'Radio Minerva', input: 3 },
  vehicle: { label: 'Walk, drive, cycle, fly', input: DPAD.right },
  horn: { label: 'Horn', input: null },
  camera: { label: 'Camera', input: DPAD.down },
  recenter: { label: 'Centre view', input: DPAD.up },
  map: { label: 'Map', input: 9 },
  worlds: { label: 'Choose a world', input: 8 }
};

const pressedInputs = ({ buttons, dpad }) => buttons | (dpad ? 1 << DPAD[dpad] : 0);

// Whether an action's button is among `inputs`; actions without a button never are
const isPressed = (inputs, input) => input !== null && Boolean(inputs & (1 << input));

function cleanBindings(saved) {
  // Switching cars took over the horn's button
  if (saved && saved.car === undefined) saved = { ...saved, car: saved.horn, horn: null };
  const bindings = {};
  for (const [action, { input }] of Object.entries(WHEEL_ACTIONS)) {
    // A new action leaves a button alone that already does something else
    const none = saved?.[action] === null || (saved && saved[action] === undefined && Object.values(saved).includes(input));
    bindings[action] = none ? null : Number.isInteger(saved?.[action]) && INPUT_NAMES[saved[action]] ? saved[action] : input;
  }
  return bindings;
}

export { isPressed, DPAD_LEFT, DPAD_RIGHT, INPUT_NAMES, WHEEL_ACTIONS, pressedInputs, cleanBindings };
