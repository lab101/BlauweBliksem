const CLIMB = 3.2, FOLLOW = 20; // m/s a wheel rises over an edge; 1/s the body follows its wheels
const STEP = 0.4, JUMP = 6; // m: higher and further than this is not driving, but being put somewhere else

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

// How a vehicle stands on what is under each of its wheels: with two of them on the sidewalk it leans.
// Wheels: front right, front left, rear right, rear left (x -, +, -, +).
class WheelGround {
  constructor() {
    this.heights = [0, 0, 0, 0]; // m, under each wheel
    this.y = this.pitch = this.roll = 0; // rotations about x and z, nose down and left side up
    this.x = this.z = Infinity;
  }

  // ground(x, z): height there. track, base: half the distances between the wheels
  update(ground, x, z, yaw, track, base, dt) {
    const { heights } = this, sin = Math.sin(yaw), cos = Math.cos(yaw), moved = Math.hypot(x - this.x, z - this.z), put = !(moved < JUMP);
    const most = CLIMB * dt + Math.min(moved, 1) * 0.12;
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? track : -track, along = i < 2 ? base : -base;
      const off = ground(x + cos * side + sin * along, z - sin * side + cos * along) - heights[i];
      heights[i] += put || Math.abs(off) > STEP ? off : clamp(off, -most, most);
    }
    this.x = x;
    this.z = z;
    const [a, b, c, d] = heights, k = put ? 1 : 1 - Math.exp(-dt * FOLLOW);
    const pitch = -Math.atan((a + b - c - d) / 4 / base), roll = track > 0.2 ? Math.atan((b + d - a - c) / 4 / track) : 0;
    const y = (a + b + c + d) / 4;
    this.y = Math.abs(y - this.y) > STEP ? y : this.y + (y - this.y) * k;
    this.pitch += (clamp(pitch, -0.3, 0.3) - this.pitch) * k;
    this.roll += (clamp(roll, -0.3, 0.3) - this.roll) * k;
  }

  // How far a wheel hangs above or below the body's own plane
  offset(i, track, base) {
    return this.heights[i] - this.y + Math.tan(this.pitch) * (i < 2 ? base : -base) - Math.tan(this.roll) * (i % 2 ? track : -track);
  }
}

export { WheelGround };
