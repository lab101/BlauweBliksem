const SECTORS = 3, JUMP = 45; // m further along the lap in one step is no driving
const WRONG_AFTER = 1; // s

// Keeps the time of a race against the clock. It only knows distances along the lap, so it runs without the game.
// events: onCount(3, 2, 1, 0), onSector({ index, delta }), onLap({ time, best, delta, valid })
class Laps {
  constructor(length, { best = null, onCount, onSector, onLap } = {}) {
    Object.assign(this, { length, best, onCount, onSector, onLap });
    this.restart(0);
  }

  // From the grid, `back` m before the line
  restart(back) {
    Object.assign(this, { state: 'count', left: 3.6, shown: 4, lap: 1, time: 0, progress: -back, s: null, splits: [], last: null, valid: true, wrong: 0 });
  }

  get wrongWay() { return this.wrong > WRONG_AFTER; }

  get running() { return this.state === 'run'; }

  // s: m along the lap, or null away from it. way: speed along the lap in m/s
  update(dt, s, way) {
    if (this.state === 'count') {
      this.left -= dt;
      const count = Math.max(0, Math.ceil(this.left));
      if (count < this.shown && count < 4) this.onCount?.(count);
      this.shown = count;
      this.s = s;
      if (this.left > 0) return;
      this.state = 'run';
      this.time = -this.left;
      return;
    }
    this.time += dt;
    this.wrong = way < -3 ? this.wrong + dt : way > 1 ? 0 : Math.max(0, this.wrong - dt);
    if (s === null) return;
    const { length } = this;
    let moved = this.s === null ? 0 : s - this.s;
    if (moved > length / 2) moved -= length;
    if (moved < -length / 2) moved += length;
    this.s = s;
    if (Math.abs(moved) > JUMP) this.valid = false;
    const before = this.progress;
    this.progress += moved;
    const done = this.splits.length + 1, mark = length * done / SECTORS;
    if (moved <= 0 || this.progress < mark) return;
    // The moment of crossing lies somewhere within this step
    const over = dt * Math.min(1, (this.progress - mark) / Math.max(1e-6, this.progress - before)), at = this.time - over;
    this.splits.push(at);
    const delta = this.best ? at - this.best.splits[done - 1] : null;
    if (done < SECTORS) return this.onSector?.({ index: done, delta: this.valid ? delta : null });
    const { valid } = this, better = valid && (!this.best || at < this.best.time);
    this.last = at;
    if (better) this.best = { time: at, splits: this.splits };
    this.onLap?.({ time: at, best: better, delta, valid });
    Object.assign(this, { lap: this.lap + 1, time: over, progress: this.progress - length, splits: [], valid: true });
  }

  // Put back on the road: the clock goes on, and the place does not count as a jump
  placed(s) { this.s = s; this.wrong = 0; }
}

function timeText(seconds) {
  if (seconds === null || !Number.isFinite(seconds)) return '–:––.–––';
  const ms = Math.round(Math.max(0, seconds) * 1000), pad = (v, n) => String(v).padStart(n, '0');
  return `${Math.floor(ms / 60000)}:${pad(Math.floor(ms / 1000) % 60, 2)}.${pad(ms % 1000, 3)}`;
}
const deltaText = (seconds) => `${seconds < 0 ? '−' : '+'}${Math.abs(seconds).toFixed(3)}`;

const SAVED = 'bliksem-circuit-best';
function readBest(storage) {
  try {
    const best = JSON.parse(storage.getItem(SAVED));
    return best?.time > 20 && best.splits?.length === SECTORS ? best : null;
  } catch { return null; }
}
function saveBest(storage, best) {
  try { storage.setItem(SAVED, JSON.stringify(best)); } catch { /* Storage is optional. */ }
}

export { Laps, deltaText, readBest, saveBest, timeText };
