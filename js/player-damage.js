const HEAL_DELAY = 4; // s without a hit
const HEAL_TIME = 75; // s from wrecked to healthy

// The player's damage, from 0 to 1. Only the creatures add to it, and it heals by itself.
class PlayerDamage {
  constructor() {
    this.reset();
  }

  reset() {
    this.level = 0;
    this.rest = 0;
  }

  get empty() {
    return false;
  }

  // Returns whether this was one hit too many
  hit(amount) {
    if (this.level >= 1) return false;
    this.level = Math.min(1, this.level + amount);
    this.rest = HEAL_DELAY;
    return this.level > 0.999;
  }

  update(dt) {
    this.rest -= dt;
    if (this.rest <= 0) this.level = Math.max(0, this.level - dt / HEAL_TIME);
  }
}

export { PlayerDamage };
