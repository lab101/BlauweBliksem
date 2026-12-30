import * as THREE from 'three/webgpu';

const SAVED = 'nyc-motion-blur';
const FROM = 8, FULL = 36; // m/s
const DRIVING = 0.095, NITRO = 0.065; // share of the way to the vanishing point a pixel is smeared over
const AHEAD = 120; // m
const ENDS = [-1, 1];

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

// Streaks at the edges of the screen that grow with speed, around a sharp vehicle
class MotionBlur {
  constructor(onChange) {
    this.onChange = onChange;
    this.enabled = true;
    try { this.enabled = localStorage.getItem(SAVED) !== 'off'; } catch { /* Private browsing. */ }
    this.strength = { value: 0 };
    this.middle = { value: new THREE.Vector2(0.5, 0.5) }; // where the street runs to
    this.vehicle = { value: new THREE.Vector2(0.5, 0.6) };
    this.sharp = { value: 0.2 }; // radius kept clear, in screen heights
    this.point = new THREE.Vector3();
    this.corner = new THREE.Vector2();
    onChange?.(this.enabled);
  }

  toggle() {
    this.enabled = !this.enabled;
    try { localStorage.setItem(SAVED, this.enabled ? 'on' : 'off'); } catch { /* Storage is optional. */ }
    this.onChange?.(this.enabled);
  }

  // Screen place of a point, or null when it is behind the camera
  place(camera, x, y, z, target) {
    const p = this.point.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    if (p.z > -0.5) return false;
    p.applyMatrix4(camera.projectionMatrix);
    target.set(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
    return true;
  }

  // car: what the player drives, or null when nothing should blur
  update(dt, camera, car, nitro) {
    const speed = car ? Math.hypot(car.speed, car.vx ?? 0, car.vz ?? 0) : 0, pace = clamp((speed - FROM) / (FULL - FROM), 0, 1);
    const wanted = this.enabled ? pace * DRIVING + (nitro ? pace * NITRO : 0) : 0;
    this.strength.value += (wanted - this.strength.value) * (1 - Math.exp(-dt * (wanted > this.strength.value ? 4 : 6)));
    if (!wanted && this.strength.value < 0.002) this.strength.value = 0;
    if (!car) return;

    const { x, y, z } = car.position, way = Math.sign(car.speed) || 1;
    const seen = this.place(camera, x + Math.sin(car.heading) * AHEAD * way, y + 1.5, z + Math.cos(car.heading) * AHEAD * way, this.middle.value);
    if (!seen) this.middle.value.set(0.5, 0.5);
    this.middle.value.clampScalar(0.2, 0.8);
    const outside = camera.position.distanceTo(car.position) > 3 && this.place(camera, x, y + 0.8, z, this.vehicle.value);
    if (!outside) this.vehicle.value.set(0.5, 0.8);
    this.sharp.value = outside ? this.around(camera, car) : 0.3;
  }

  // The radius that holds the whole vehicle
  around(camera, { position, heading, halfWidth, halfLength }) {
    const sin = Math.sin(heading), cos = Math.cos(heading), { corner } = this;
    let most = 0.1;
    for (const end of ENDS) {
      for (const side of ENDS) {
        const x = position.x + sin * halfLength * end + cos * halfWidth * side, z = position.z + cos * halfLength * end - sin * halfWidth * side;
        if (!this.place(camera, x, position.y + 0.1, z, corner)) continue;
        corner.sub(this.vehicle.value);
        most = Math.max(most, Math.hypot(corner.x * camera.aspect, corner.y));
      }
    }
    return Math.min(most, 0.6);
  }
}

export { MotionBlur };
