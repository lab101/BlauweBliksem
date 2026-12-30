import { isPressed, pressedInputs } from './wheel-buttons.js';

const LEFT_PADDLE = 1 << 4, RIGHT_PADDLE = 1 << 5;
const STEER_DEAD_ZONE = 0.012; // The wheel rests slightly off centre
const PEDAL_DEAD_ZONE = 0.03;
const BRAKE_RATE = 11; // m/s², for what has no brakes of its own

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const pedal = (v) => clamp((v - PEDAL_DEAD_ZONE) / (0.97 - PEDAL_DEAD_ZONE), 0, 1);

function shapeSteering(raw, { sensitivity, softness }) {
  const amount = Math.min(1, Math.max(0, Math.abs(raw) - STEER_DEAD_ZONE) * sensitivity);
  return Math.sign(raw) * amount ** (1 + softness / 100);
}

// Steering wheel and pedals: gas, brake in the middle, reverse. The brake never backs the car up.
class WheelControls {
  constructor(controllerManager, connection, settings, callbacks = {}) {
    this.controller = controllerManager;
    this.connection = connection;
    this.settings = settings;
    this.callbacks = callbacks;
    this.enabled = true;
    this.active = false;
    this.steer = 0;
    this.inputs = 0;
    this.previous = null;
    this.learning = null;
    this.released = [false, false, false];
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) this.release();
  }

  release() {
    if (this.active) this.controller.clearWheelInput();
    this.active = false;
    this.steer = 0;
  }

  // The first outer pedal ever pressed becomes the gas, the other one reverse.
  findGasPedal(pedals) {
    for (const i of [0, 2]) {
      if (pedals[i] < 0.15) this.released[i] = true;
      else if (this.released[i] && pedals[i] > 0.5) {
        this.settings.setGasPedal(i);
        return;
      }
    }
  }

  // Hands the next pressed button to `done` instead of its action; null cancels.
  learn(done) {
    this.learning = done;
  }

  isHeld(action) {
    return this.active && !this.learning && isPressed(this.inputs, this.settings.bindings[action]);
  }

  handleButtons() {
    const { previous, inputs } = this;
    this.previous = inputs;
    if (previous === null) return;
    const pressed = inputs & ~previous;
    if (inputs !== previous) this.callbacks.onInputs?.(inputs);
    if (!pressed) return;
    if (this.learning) {
      const done = this.learning;
      this.learning = null;
      this.previous = null;
      done(31 - Math.clz32(pressed));
      return;
    }
    if (this.callbacks.onPress?.()) return;
    for (const [action, input] of Object.entries(this.settings.bindings)) {
      if (isPressed(pressed, input) && (this.enabled || action === 'map' || action === 'worlds')) this.callbacks.onAction?.(action);
    }
  }

  update(dt) {
    const input = this.connection.input;
    if (!input || document.hidden) {
      this.previous = null;
      this.inputs = 0;
      this.release();
      return;
    }
    this.inputs = pressedInputs(input);
    if (this.settings.gasPedal === null) this.findGasPedal(input.pedals);
    this.handleButtons();
    if (!this.enabled) return;

    const { smoothing, sharpness } = this.settings.values;
    this.controller.steerSharpness = sharpness;
    const target = shapeSteering(input.steering, this.settings.values);
    this.steer += (target - this.steer) * (smoothing ? 1 - Math.exp(-dt / (smoothing * 0.0025)) : 1);

    const { gasPedal } = this.settings;
    const gas = gasPedal === null ? 0 : pedal(input.pedals[gasPedal]);
    const reverse = gasPedal === null ? 0 : pedal(input.pedals[2 - gasPedal]);
    const brake = pedal(input.pedals[1]);
    const mode = this.controller.activeMode;
    const brakes = brake > 0 && (mode === 'car' || mode === 'cyclist' || Boolean(this.controller.getActiveEntity().fly));
    const drive = brakes ? this.brake(brake, dt) : gas - reverse;

    const held = (button) => (this.inputs & button ? 1 : 0);
    const flies = mode === 'helicopter';
    this.controller.setWheelInput('forward', drive);
    this.controller.setWheelInput('backward', -drive);
    this.controller.setWheelInput('right', this.steer);
    this.controller.setWheelInput('left', -this.steer);
    this.controller.setWheelInput('up', flies ? held(RIGHT_PADDLE) : mode === 'person' ? Number(this.isHeld('nitro')) : 0);
    this.controller.setWheelInput('down', flies ? held(LEFT_PADDLE) : 0);
    this.active = true;
  }

  // Wheel, pedals and buttons for a menu, also while driving is switched off
  menu() {
    const { input } = this.connection, { gasPedal } = this.settings;
    if (!input) return null;
    return { steer: shapeSteering(input.steering, this.settings.values), gas: gasPedal === null ? 0 : pedal(input.pedals[gasPedal]), brake: pedal(input.pedals[1]), inputs: pressedInputs(input) };
  }

  // Pushes against the current motion, never harder than what stops the vehicle within this frame.
  brake(strength, dt) {
    const { speed, drive } = this.controller.getActiveEntity();
    const limit = Math.max(0, Math.abs(speed) - 0.05) / (Math.max(BRAKE_RATE, (drive?.brake ?? 0) * 1.05) * dt);
    return -Math.sign(speed) * Math.min(strength, limit);
  }
}

export { WheelControls, shapeSteering };
