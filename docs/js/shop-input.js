const TURN = 0.4, CENTRE = 0.2; // steering
const FIRST = 0.6, NEXT = 0.32; // s until a turned wheel moves on again
const PRESSED = 0.6, LOOSE = 0.15; // pedals

// Turns a steering wheel and its pedals into steps through the shop. Whatever was turned or pressed on arrival first
// has to let go.
class ShopInput {
  constructor() { this.reset(); }

  reset() {
    this.centred = false;
    this.side = 0;
    this.wait = 0;
    this.ready = { gas: false, brake: false };
  }

  pedal(name, value) {
    if (value < LOOSE) this.ready[name] = true;
    if (!this.ready[name] || value < PRESSED) return false;
    this.ready[name] = false;
    return true;
  }

  update(dt, { steer, gas, brake }) {
    let step = 0;
    if (Math.abs(steer) < CENTRE) {
      this.centred = true;
      this.side = 0;
    } else if (this.centred && Math.abs(steer) > TURN) {
      const side = Math.sign(steer);
      if (side !== this.side) [step, this.side, this.wait] = [side, side, FIRST];
      else if ((this.wait -= dt) <= 0) [step, this.wait] = [side, NEXT];
    }
    return { step, buy: this.pedal('gas', gas), leave: this.pedal('brake', brake) };
  }
}

export { ShopInput };
