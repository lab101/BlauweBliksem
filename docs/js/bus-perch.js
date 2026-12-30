const ROOF = 2.98, ALONG = 3.4; // m up, and in front of the bus's middle
const JUMP = 8; // m in one frame: the bus was put somewhere else
const SPIN = 0.35; // rad out of its lane: it crashed

// A place on the roof of a bus that drives along
class BusPerch {
  // source: a bus of the traffic, or the player's vehicle
  constructor(source) {
    this.source = source;
    this.vx = this.vz = 0;
    Object.assign(this, this.spot());
  }

  // The nearest bus to the player that still has a good roof; their own first
  static near(buses, player, reach) {
    if (player.type === 'car' && player.kind === 'bus') return new BusPerch(player);
    const { x, z } = player.position, far = (v) => Math.hypot(v.x - x, v.z - z);
    const best = buses.filter((v) => far(v) < reach && BusPerch.whole(v)).sort((a, b) => far(a) - far(b))[0];
    return best ? new BusPerch(best) : null;
  }

  static whole(v) {
    return v.edge !== null && Math.abs(v.yawOffset || 0) < SPIN;
  }

  spot() {
    const { source } = this, at = source.position ?? source, heading = source.position ? source.heading : source.yaw + source.yawOffset;
    return { x: at.x + Math.sin(heading) * ALONG, y: (at.y || 0) + ROOF, z: at.z + Math.cos(heading) * ALONG, heading };
  }

  // Goes along with the bus; false once it can't be sat on any more
  follow(dt) {
    const { source, x, z } = this, next = this.spot(), far = Math.hypot(next.x - x, next.z - z);
    if (far > JUMP || (source.position ? source.kind !== 'bus' : !BusPerch.whole(source))) return false;
    const soft = Math.min(1, dt * 8);
    if (dt > 0) {
      this.vx += ((next.x - x) / dt - this.vx) * (this.vx || this.vz ? soft : 1);
      this.vz += ((next.z - z) / dt - this.vz) * (this.vx || this.vz ? soft : 1);
    }
    Object.assign(this, next);
    return true;
  }
}

export { BusPerch };
