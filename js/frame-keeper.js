const FRAME = 1000 / 60, LATE = FRAME * 1.13; // ms
const BUSY = FRAME * 0.95; // ms of the game's own work: then the graphics chip is not what it waits for
const LOOK = 20; // frames
const PAUSE = 270, LONG_PAUSE = 600; // ms; tried out on an M3 Max: 180 is not always enough, and 270 nearly always
const SETTLE = 2, FIRST_REST = 4, LONGEST_REST = 240; // s

// Keeps the game at 60 frames a second on a Mac. That slows its graphics chip down until it just makes the frames in
// time. After one busy moment frames wait for each other, the chip takes their slower pace for the wanted one, and it
// stays at a third of its speed. When it has nothing to do for a quarter of a second it starts again at full speed
class FrameKeeper {
  constructor(on = /Mac/.test(globalThis.navigator?.platform ?? '')) {
    Object.assign(this, { on, until: 0, count: 0, sum: 0, work: 0, paused: -Infinity, rest: FIRST_REST, judged: true, helped: false, long: false });
  }

  // Whether this frame is left out. now: ms
  waits(now) {
    return now < this.until;
  }

  // After each frame. gap: ms since the one before, work: ms the game was busy with it
  frame(now, gap, work) {
    if (!this.on) return;
    // A pause or a hidden page, not a slow frame
    if (gap > 200) return this.look();
    this.count++;
    this.sum += gap;
    this.work += work;
    if (this.count < LOOK) return;
    const late = this.sum / this.count > LATE && this.work / this.count < BUSY, since = (now - this.paused) / 1000;
    this.look();
    if (!late) this.helped = true;
    if (since < SETTLE) return;
    if (!this.judged) {
      // No use: a computer that cannot do better should not stop for it again and again
      this.judged = true;
      const again = !this.helped && !this.long && this.rest === FIRST_REST; // once more, and longer
      this.rest = this.helped ? FIRST_REST : again ? this.rest : Math.min(this.rest * 3, LONGEST_REST);
      this.long = again;
      if (again && late) return this.pause(now, LONG_PAUSE);
    }
    if (!late || since < this.rest) return;
    this.long = false;
    this.pause(now, PAUSE);
  }

  pause(now, time) {
    this.paused = now;
    this.until = now + time;
    this.judged = this.helped = false;
  }

  look() {
    this.count = this.sum = this.work = 0;
  }
}

export { FrameKeeper };
