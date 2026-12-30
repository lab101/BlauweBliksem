import * as THREE from 'three/webgpu';
import { createDebrisBodies } from './debris-bodies.js';
import { Model } from './track-model.js';
import { hash } from './track-noise.js';

const WIND = { x: 2.6, z: -0.9 }, WEEDS = 14, AROUND = 170; // m/s; m around the car where tumbleweeds roll
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _axis = new THREE.Vector3(), _step = new THREE.Quaternion();

function coneShape() {
  const m = new Model();
  m.paint(0x1b1a19, { rough: 0.9, wear: 0.3 }).box(0, 0, 0, 0.36, 0.035, 0.36);
  m.paint(0xe5591c, { rough: 0.6, wear: 0.3 }).lathe([[0.135, 0.035], [0.105, 0.2]], { sides: 14 }).paint(0xe9e5da, { rough: 0.5, wear: 0.3 }).lathe([[0.105, 0.2], [0.075, 0.35]], { sides: 14 }).paint(0xe5591c, { rough: 0.6, wear: 0.3 }).lathe([[0.075, 0.35], [0.035, 0.55], [0, 0.56]], { sides: 14 });
  return m.geometry();
}

// A ball of dry twigs
function weedShape() {
  const m = new Model();
  for (let i = 0; i < 95; i++) {
    const r = (n) => hash(i, n, 77), a = r(1) * 6.28, y = r(2) * 2 - 1, w = Math.sqrt(1 - y * y), n = new THREE.Vector3(Math.cos(a) * w, y, Math.sin(a) * w), t = new THREE.Vector3(r(3) - 0.5, r(4) - 0.5, r(5) - 0.5).cross(n).normalize();
    m.paint([0x9a7a4c, 0x86683f, 0xb08d5a][i % 3], { rough: 0.95, wear: 0, pattern: 'plant' });
    let from = null;
    for (let k = 0; k <= 4; k++) {
      const b = (k / 4 - 0.5) * 1.7, out = 0.3 + r(6) * 0.2, to = n.clone().multiplyScalar(Math.cos(b) * out).addScaledVector(t, Math.sin(b) * out).toArray();
      if (from) m.pipe(from, to, 0.006, { sides: 3 });
      from = to;
    }
  }
  return m.geometry();
}

// What a car can send flying: cones by the pits and in the bends, and tumbleweeds on the wind
class LooseThings {
  constructor({ scene, ground, material, particles, onHit }) {
    Object.assign(this, { ground, particles, onHit });
    const groundAt = (x, z) => ground.height(x, z);
    this.bodies = createDebrisBodies(scene, groundAt);
    this.cones = this.coneSites().map(({ x, z }) => ({ x, z, y: groundAt(x, z), gone: 0 }));
    this.coneMesh = new THREE.InstancedMesh(coneShape(), material, this.cones.length);
    this.weedMesh = new THREE.InstancedMesh(weedShape(), material, WEEDS);
    for (const mesh of [this.coneMesh, this.weedMesh]) {
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      scene.add(mesh);
    }
    this.weeds = Array.from({ length: WEEDS }, (_, i) => ({ x: Infinity, z: 0, y: 0, vx: 0, vy: 0, vz: 0, size: 0.8 + hash(i, 1, 5) * 0.75, turn: new THREE.Quaternion() }));
    this.bodies.prepare({ geometry: this.coneMesh.geometry, material });
    this.reset();
  }

  coneSites() {
    const { path, sides, map: { start, pit } } = this.ground, sites = [];
    for (let x = pit.from - 60; x < pit.from + 60; x += 7) sites.push({ x, z: start.z - 7.9 });
    for (let x = pit.to - 58; x < pit.to + 64; x += 7) sites.push({ x, z: start.z - 7.9 });
    // Just past the kerb on the inside of tight bends
    path.points.forEach((p, i) => {
      if (Math.abs(p.bend) < 1 / 130 || i % 5) return;
      const side = Math.sign(p.bend), off = side * (sides[side > 0 ? 0 : 1].width[i] + 2.1);
      sites.push({ x: p.x + p.tz * off, z: p.z - p.tx * off });
    });
    return sites;
  }

  reset() {
    this.cones.forEach((cone, i) => {
      cone.gone = 0;
      this.showCone(i);
    });
  }

  showCone(i) {
    const { x, y, z, gone } = this.cones[i];
    this.coneMesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_axis.set(0, 1, 0), hash(i, 2, 9) * 6), _s.setScalar(gone ? 0 : 1)));
    this.coneMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, car) {
    const { position: { x, z }, heading, speed } = car, sin = Math.sin(heading), cos = Math.cos(heading), vx = sin * speed + car.vx, vz = cos * speed + car.vz;
    const touches = (px, pz, r) => {
      const dx = px - x, dz = pz - z;
      return Math.abs(dx * cos - dz * sin) < car.halfWidth + r && Math.abs(dx * sin + dz * cos) < car.halfLength + r;
    };
    this.cones.forEach((cone, i) => {
      if (cone.gone) {
        // Set up again once nobody is near
        cone.gone += dt;
        if (cone.gone > 20 && Math.hypot(cone.x - x, cone.z - z) > 260) { cone.gone = 0; this.showCone(i); }
        return;
      }
      if (Math.abs(cone.x - x) > 5 || Math.abs(cone.z - z) > 5 || !touches(cone.x, cone.z, 0.14)) return;
      cone.gone = 1e-6;
      this.showCone(i);
      const pace = Math.hypot(vx, vz);
      this.bodies.add({
        pieces: [{ geometry: this.coneMesh.geometry, material: this.coneMesh.material, matrix: _m.makeTranslation(cone.x, cone.y, cone.z).clone() }],
        a: [cone.x, cone.y + 0.12, cone.z], b: [cone.x, cone.y + 0.5, cone.z], ra: 0.15, rb: 0.05, bounce: 0.45, lifetime: 9,
        velocity: _p.set(vx * 0.95 + (Math.random() - 0.5) * 3, 1.6 + pace * 0.12, vz * 0.95 + (Math.random() - 0.5) * 3), spin: _axis.set(vz * 0.35, (Math.random() - 0.5) * 6, -vx * 0.35)
      });
      this.onHit(cone, pace);
    });
    this.bodies.update(dt);
    this.roll(dt, x, z, sin, cos, touches, vx, vz);
  }

  roll(dt, x, z, sin, cos, touches, vx, vz) {
    const { ground } = this;
    this.weeds.forEach((w, i) => {
      if (Math.hypot(w.x - x, w.z - z) > AROUND) {
        // Comes back ahead of the car, up the wind
        const far = AROUND * (0.45 + Math.random() * 0.5), aside = (Math.random() - 0.62) * 110;
        Object.assign(w, { x: x + sin * far + cos * aside, z: z + cos * far - sin * aside, vx: WIND.x, vy: 0, vz: WIND.z });
        w.y = ground.height(w.x, w.z) + 0.5 * w.size;
      }
      const r = 0.47 * w.size, floor = ground.height(w.x, w.z) + r, gust = 1 + Math.sin(w.x * 0.05 + i) * 0.6;
      w.vx += (WIND.x * gust - w.vx) * dt * 0.7;
      w.vz += (WIND.z * gust - w.vz) * dt * 0.7;
      w.vy -= 7 * dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z += w.vz * dt;
      if (w.y < floor) {
        w.y = floor;
        w.vy = Math.abs(w.vy) > 0.6 ? Math.abs(w.vy) * 0.5 : Math.random() < dt * 1.3 ? 1.2 + Math.random() * 1.6 : 0;
      }
      if (w.y < ground.height(x, z) + 1.6 && touches(w.x, w.z, r)) {
        Object.assign(w, { vx: vx * 1.05, vz: vz * 1.05, vy: 2.5 + Math.hypot(vx, vz) * 0.13 });
        this.particles.chunks(9, { x: w.x, y: w.y, z: w.z, ground: floor - r, spread: 0.3, vx: vx * 0.7, vz: vz * 0.7, burst: 2.5, size: [0.015, 0.05], shape: [0.4, 0.4, 3], colors: [0x9a7a4c, 0x86683f, 0xb08d5a] });
      }
      const pace = Math.hypot(w.vx, w.vz);
      if (pace > 0.05) w.turn.premultiply(_step.setFromAxisAngle(_axis.set(w.vz / pace, 0, -w.vx / pace), pace / r * dt));
      this.weedMesh.setMatrixAt(i, _m.compose(_p.set(w.x, w.y, w.z), w.turn, _s.setScalar(w.size)));
    });
    this.weedMesh.instanceMatrix.needsUpdate = true;
  }
}

export { LooseThings };
