import { Customer } from './customer.js';
import { childOf } from './people-types.js';
import { FLAVOURS } from './ice-cream-flavours.js';

// The right hand, in heights of the child from its feet: x to its left, y up, z ahead
const HAND = { down: [-0.25, 0.75, 0.05], ask: [-0.12, 1.5, 0.42], hold: [-0.14, 1.0, 0.32], lick: [-0.04, 1.17, 0.27] };
const LICK = [2.6, 1.1]; // s: every so often, and how long

// A child at the side of the road who wants an ice cream, and eats it once it has one
class IceCreamKid extends Customer {
  constructor(stop, home, random = Math.random) {
    super(stop, random, childOf(Math.floor(random() * 4000)));
    Object.assign(this, { x: home.x, z: home.z, ax: home.x, az: home.z, home, solid: false });
    this.flavour = Math.floor(random() * FLAVOURS.length);
    this.grown = 0; // the balloon, 0-1
    this.asks = this.cone = this.served = false;
    this.path = [];
    this.arm = null;
    this.cheers = 0;
  }

  // Along its path; true at the end
  follow(dt, pace) {
    if (this.path.length && this.walkTo(dt, this.path[0].x, this.path[0].z, pace)) this.path.shift();
    return !this.path.length;
  }

  get licks() { return this.cone && this.phase % LICK[0] < LICK[1]; }

  // Where its right hand is, for the ice cream in it
  hand(y) {
    const [side, up, ahead] = this.arm ?? HAND.ask, { s, yaw } = this.rig, sin = Math.sin(yaw), cos = Math.cos(yaw);
    return { x: this.x + (side * cos + ahead * sin) * s, y: y + up * s, z: this.z + (ahead * cos - side * sin) * s, heading: yaw, tip: this.licks ? -0.35 : 0 };
  }

  act(dt, ground, shouts) {
    this.grown += ((shouts ? 1 : 0) - this.grown) * (1 - Math.exp(-dt * 14));
    if (this.grown < 0.02) this.grown = 0;
    this.cheers = Math.max(0, this.cheers - dt);
    const waits = !this.asks && !this.served;
    this.update(dt, ground, { wave: waits, hold: shouts || this.cheers > 0 });
    if (waits) return;
    this.arm ??= [...HAND.down];
    const to = !this.cone ? HAND.ask : this.licks ? HAND.lick : HAND.hold, share = 1 - Math.exp(-dt * 9), { s } = this.rig;
    this.arm.forEach((v, i) => { this.arm[i] = v + (to[i] - v) * share; });
    this.rig.reach(1, this.arm[0] * s, this.arm[1] * s, this.arm[2] * s);
  }
}

export { IceCreamKid };
