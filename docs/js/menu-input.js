import { ShopInput } from './shop-input.js';
import { DPAD_LEFT, DPAD_RIGHT, pressedInputs } from './wheel-buttons.js';
import { shapeSteering } from './wheel-controls.js';

const CROSS = 1, CIRCLE = 2, OPTIONS = 9;
const PAD = { choose: [0, 9], back: [1], left: 14, right: 15 };
const any = (bits, ...buttons) => buttons.some((button) => bits & (1 << button));

function padBits() {
  const pads = navigator.getGamepads?.() ?? [];
  let bits = 0, steer = 0;
  for (const pad of pads) {
    if (!pad?.connected || pad.mapping !== 'standard' || /044f|thrustmaster/i.test(pad.id)) continue;
    pad.buttons.forEach((button, i) => { if (button.pressed) bits |= 1 << i; });
    if (Math.abs(pad.axes[0] ?? 0) > Math.abs(steer)) steer = pad.axes[0];
  }
  return { bits, steer };
}

// Turns the steering wheel, its pedals and buttons, and a gamepad into steps through a menu. What was pressed on arrival
// first has to let go
class MenuInput {
  constructor(connection, settings) {
    Object.assign(this, { connection, settings, turns: new ShopInput(), stick: new ShopInput() });
    this.reset();
  }

  reset() {
    this.turns.reset();
    this.stick.reset();
    this.wheel = this.pad = ~0;
  }

  update(dt) {
    const input = this.connection?.input, { gasPedal, values } = this.settings, out = { step: 0, choose: false, back: false };
    if (input) {
      const now = pressedInputs(input), pressed = now & ~this.wheel;
      this.wheel = now;
      const { step, buy } = this.turns.update(dt, { steer: shapeSteering(input.steering, values), gas: input.pedals[gasPedal ?? 0], brake: 0 });
      out.step = any(pressed, DPAD_RIGHT) ? 1 : any(pressed, DPAD_LEFT) ? -1 : step;
      out.choose = buy || any(pressed, CROSS, OPTIONS);
      out.back = any(pressed, CIRCLE);
    }
    const { bits, steer } = padBits(), pressed = bits & ~this.pad;
    this.pad = bits;
    const { step } = this.stick.update(dt, { steer, gas: 0, brake: 0 });
    out.step ||= any(pressed, PAD.right) ? 1 : any(pressed, PAD.left) ? -1 : step;
    out.choose ||= any(pressed, ...PAD.choose);
    out.back ||= any(pressed, ...PAD.back);
    return out;
  }
}

export { MenuInput };
