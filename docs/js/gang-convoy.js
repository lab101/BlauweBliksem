const AHEAD = 48, BESIDE = 26; // m in front of the gang, and to its sides, where traffic stops
const LONGEST = 12, REST = 25; // s a driver waits at most, and before it does so again
const STUCK = 1.5; // s the gang stands still before the others drive on

// Traffic stops to let the gang pass, and then drives on. Nobody stops on a crossing, or right in the gang's way.
class GangConvoy {
  constructor() {
    this.waiting = new WeakMap(); // driver -> when it stopped
    this.still = 0;
    this.on = false;
    this.clock = 0;
  }

  // lead: the first rider. length: m from it to the last
  update(dt, lead, length = 0) {
    this.clock += dt;
    this.still = lead && lead.speed < 1.5 ? this.still + dt : 0;
    this.on = Boolean(lead) && this.still < STUCK;
    if (!this.on) return;
    Object.assign(this, { x: lead.x, z: lead.z, dx: Math.sin(lead.heading), dz: Math.cos(lead.heading), length });
  }

  stops(v) {
    if (!this.on || v.conn || !v.edge) return false;
    const x = v.x - this.x, z = v.z - this.z, along = x * this.dx + z * this.dz, across = Math.abs(x * this.dz - z * this.dx);
    if (along > AHEAD || along < -this.length - 4 || across > BESIDE) return false;
    // In a single lane going the same way it would only block the road
    if (v.edge.dx * this.dx + v.edge.dz * this.dz > 0.7 && v.edge.lanes.length < 2 && across < 5) return false;
    const since = this.waiting.get(v);
    if (since === undefined || this.clock - since > LONGEST + REST) this.waiting.set(v, this.clock);
    return this.clock - this.waiting.get(v) < LONGEST;
  }
}

export { GangConvoy };
