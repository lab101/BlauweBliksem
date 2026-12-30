const WAIT = 240; // s of play before the first creature comes
const PAUSE = 60; // s between one that is beaten and the next

// Keeps the next creature away until the player has been playing for a while, or calls it
class ArrivalTimer {
  constructor() { this.reset(); }

  get done() { return this.left <= 0; }

  reset(wait = WAIT) { this.left = wait; }

  skip() { this.left = 0; }

  // Returns true at the moment the wait is over
  update(dt) {
    if (this.done) return false;
    this.left -= dt;
    return this.done;
  }
}

export { ArrivalTimer, PAUSE };
