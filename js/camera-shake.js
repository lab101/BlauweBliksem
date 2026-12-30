const FADE = 0.4; // s
const SWAY = 0.09, TURN = 0.011; // m and rad at full strength
const RUMBLE = { from: 18, full: 55, sway: 0.011, turn: 0.0011 }; // m/s, m and rad: the road at speed

// How much a crash at this speed (m/s) shakes the camera, 0 to 1
const crashShake = (speed) => Math.min(1, Math.max(0, (speed - 2) / 20));

// A short, light camera shake. A new knock only takes over when it is stronger, so many together never add up.
class CameraShake {
  constructor() {
    this.strength = 0;
    this.time = 0;
    this.speed = 0; // m/s of the car over the road
  }

  add(strength) {
    this.strength = Math.min(1, Math.max(this.strength, strength));
  }

  // Run after the camera is placed for this frame
  update(dt, camera) {
    this.time += dt;
    const { time: t, strength: s } = this;
    this.rumble(t, camera);
    if (s < 0.01) {
      this.strength = 0;
      return;
    }
    camera.translateX(SWAY * s * Math.sin(t * 71));
    camera.translateY(SWAY * s * Math.sin(t * 87 + 1));
    camera.rotateX(TURN * s * Math.sin(t * 79 + 2));
    camera.rotateZ(TURN * s * Math.sin(t * 63 + 4));
    this.strength *= Math.exp(-dt * 3 / FADE);
  }

  rumble(t, camera) {
    const pace = Math.min(1, Math.max(0, (Math.abs(this.speed) - RUMBLE.from) / (RUMBLE.full - RUMBLE.from)));
    if (!pace) return;
    camera.translateY(RUMBLE.sway * pace * (Math.sin(t * 47) + 0.6 * Math.sin(t * 73 + 1)));
    camera.rotateZ(RUMBLE.turn * pace * Math.sin(t * 39 + 2));
  }
}

export { CameraShake, crashShake };
