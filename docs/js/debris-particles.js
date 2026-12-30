import * as THREE from 'three/webgpu';
import { attribute, color, mix, smoothstep, uv, vec2 } from 'three/tsl';
import { cityUniforms, transparentEffectMRT } from './tsl-materials.js';

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const scale = new THREE.Vector3();
const axis = new THREE.Vector3();
const forward = new THREE.Vector3(0, 0, 1);
const tint = new THREE.Color();

const random = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function upload(attr, count) {
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, count * attr.itemSize);
  attr.needsUpdate = true;
}

// Fixed-size pool: when full, new particles replace old ones.
class Pool {
  constructor(capacity) {
    this.capacity = capacity;
    this.live = [];
    this.cursor = 0;
    this.warmup = 3; // drawn during the first frames, so its shaders are ready before the first hit
  }

  add(particle) {
    if (this.live.length < this.capacity) this.live.push(particle);
    else this.live[this.cursor = (this.cursor + 1) % this.capacity] = particle;
  }

  update(dt) {
    const { live, mesh } = this;
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      p.life -= dt;
      if (p.life <= 0) {
        live[i] = live[live.length - 1];
        live.pop();
      } else {
        this.move(p, dt);
      }
    }
    for (let i = 0; i < live.length; i++) this.write(i, live[i]);
    if (this.warmup > 0) this.warmup--;
    mesh.visible = live.length > 0 || this.warmup > 0;
    if (live.length) this.flush(live.length);
  }
}

class SolidPool extends Pool {
  constructor(scene, geometry, material, capacity, { gravity, drag = 0, bounce = 0.3, flutter = 0, stretch = 0 }) {
    super(capacity);
    Object.assign(this, { gravity, drag, bounce, flutter, stretch });
    const mesh = this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.array.fill(0);
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, tint.set(0xffffff));
    mesh.count = 1;
    mesh.frustumCulled = false;
    mesh.receiveShadow = !material.isMeshBasicNodeMaterial;
    scene.add(mesh);
  }

  move(p, dt) {
    const damping = Math.exp(-this.drag * dt);
    p.vx *= damping;
    p.vz *= damping;
    p.vy = p.vy * damping - this.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (this.flutter && p.y > p.ground + 0.05) {
      p.phase += dt * 4;
      p.x += Math.sin(p.phase) * this.flutter * dt;
      p.z += Math.cos(p.phase * 0.8) * this.flutter * dt;
    }
    p.angle += p.spin * dt;
    if (p.y < p.ground) {
      p.y = p.ground;
      p.vy = p.vy < -1 ? -p.vy * this.bounce : 0;
      const grip = p.vy ? 0.7 : Math.exp(-8 * dt);
      p.vx *= grip;
      p.vz *= grip;
      p.spin *= grip;
    }
  }

  write(i, p) {
    const fade = Math.min(1, p.life / 0.5);
    position.set(p.x, p.y, p.z);
    if (this.stretch) {
      const speed = Math.hypot(p.vx, p.vy, p.vz);
      rotation.setFromUnitVectors(forward, axis.set(p.vx, p.vy, p.vz).divideScalar(speed || 1));
      scale.set(p.sx * fade, p.sy * fade, p.sz * Math.min(3, 0.4 + speed * this.stretch) * fade);
    } else {
      rotation.setFromAxisAngle(axis.set(p.ax, p.ay, p.az), p.angle);
      scale.set(p.sx, p.sy, p.sz).multiplyScalar(fade);
    }
    this.mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
    p.color.toArray(this.mesh.instanceColor.array, i * 3);
  }

  flush(count) {
    this.mesh.count = count;
    upload(this.mesh.instanceMatrix, count);
    upload(this.mesh.instanceColor, count);
  }
}

// Soft camera-facing puffs
class PuffPool extends Pool {
  constructor(scene, capacity, { glow, lift }) {
    super(capacity);
    this.lift = lift;
    const geometry = new THREE.PlaneGeometry(1, 1);
    this.places = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.tints = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    geometry.setAttribute('aPlace', this.places);
    geometry.setAttribute('aTint', this.tints);
    const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    if (glow) material.blending = THREE.AdditiveBlending;
    material.mrtNode = transparentEffectMRT;
    const place = attribute('aPlace', 'vec4');
    const shade = attribute('aTint', 'vec4');
    material.positionNode = place.xyz;
    material.scaleNode = vec2(place.w, place.w);
    const daylight = mix(color(0xffffff), color(0x2c2f38), smoothstep(0.35, 1.1, cityUniforms.uInteriorGlow));
    material.colorNode = glow ? shade.xyz : shade.xyz.mul(daylight);
    material.opacityNode = smoothstep(0.5, 0.05, uv().sub(0.5).length()).mul(shade.w);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.count = 1;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = glow ? 4 : 3;
    scene.add(this.mesh);
  }

  move(p, dt) {
    const damping = Math.exp(-p.drag * dt);
    p.vx *= damping;
    p.vz *= damping;
    p.vy = p.vy * damping + this.lift * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
  }

  write(i, p) {
    const t = 1 - p.life / p.duration;
    this.places.setXYZW(i, p.x, p.y, p.z, p.size * (1 + p.grow * t));
    tint.copy(p.color);
    if (p.end) tint.lerp(p.end, t);
    this.tints.setXYZW(i, tint.r, tint.g, tint.b, p.alpha * (1 - t) * Math.min(1, t * 12 + 0.3));
  }

  flush(count) {
    this.mesh.count = count;
    upload(this.places, count);
    upload(this.tints, count);
  }
}

const colors = new Map();
function colorOf(hex) {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex));
  return colors.get(hex);
}

function createDebrisParticles(scene) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const leafShape = new THREE.CircleGeometry(0.5, 5).scale(0.55, 1, 1);
  const pools = {
    chunk: new SolidPool(scene, box, new THREE.MeshStandardNodeMaterial({ roughness: 0.75 }), 1400, { gravity: 15, drag: 0.2 }),
    leaf: new SolidPool(scene, leafShape, new THREE.MeshStandardNodeMaterial({ roughness: 0.8, side: THREE.DoubleSide }), 4000,
      { gravity: 3.4, drag: 2.1, bounce: 0, flutter: 0.9 }),
    spark: new SolidPool(scene, box, new THREE.MeshBasicNodeMaterial(), 900, { gravity: 16, drag: 0.4, bounce: 0.45, stretch: 0.12 }),
    water: new SolidPool(scene, box, new THREE.MeshStandardNodeMaterial({ roughness: 0.15 }), 700, { gravity: 9.8, bounce: 0.15, stretch: 0.14 }),
    dust: new PuffPool(scene, 600, { glow: false, lift: 0.25 }),
    flame: new PuffPool(scene, 700, { glow: true, lift: 1.5 })
  };

  /**
   * Throws `count` pieces of a solid kind (chunk, leaf, spark, water) from around (x, y, z).
   * spread: metres around the start; vx, vy, vz: shared velocity; burst: random speed on top; size: [min, max];
   * shape: size ratios per axis; life: [min, max] seconds.
   */
  function solid(kind, count, { x, y, z, ground = 0, spread = 0.3, rise = spread, vx = 0, vy = 0, vz = 0, burst = 3, up = burst,
    size = [0.05, 0.12], shape = [1, 1, 1], life = [2, 4], colors: palette }) {
    const pool = pools[kind];
    for (let i = 0; i < count; i++) {
      const angle = random(0, Math.PI * 2), reach = Math.sqrt(Math.random());
      const speed = random(0, burst), share = random(0.35, 1);
      const a = random(0, Math.PI * 2), h = random(-1, 1), w = Math.sqrt(1 - h * h);
      const s = random(size[0], size[1]);
      pool.add({
        x: x + Math.cos(angle) * reach * spread, y: Math.max(ground, y + random(-rise, rise)), z: z + Math.sin(angle) * reach * spread,
        vx: vx * share + Math.cos(angle) * speed, vy: vy * share + random(0, up), vz: vz * share + Math.sin(angle) * speed,
        ax: w * Math.cos(a), ay: h, az: w * Math.sin(a), angle: a, spin: random(-12, 12), phase: a,
        sx: s * shape[0], sy: s * shape[1], sz: s * shape[2],
        ground: ground + 0.02 + Math.random() * 0.02, life: random(life[0], life[1]), color: colorOf(pick(palette))
      });
    }
  }

  function puff(kind, count, { x, y, z, spread = 0.4, vx = 0, vy = 0, vz = 0, burst = 1, size = [0.6, 1.4], grow = 2, alpha = 0.4,
    drag = 1.5, life = [0.8, 1.8], color: hex, end }) {
    for (let i = 0; i < count; i++) {
      const duration = random(life[0], life[1]);
      pools[kind].add({
        x: x + random(-spread, spread), y: y + random(-spread, spread) * 0.5, z: z + random(-spread, spread),
        vx: vx + random(-burst, burst), vy: vy + random(0, burst), vz: vz + random(-burst, burst),
        size: random(size[0], size[1]), grow, alpha, drag, duration, life: duration,
        color: colorOf(hex), end: end === undefined ? null : colorOf(end)
      });
    }
  }

  function update(dt) {
    for (const pool of Object.values(pools)) pool.update(dt);
  }

  return {
    chunks: (count, options) => solid('chunk', count, options),
    leaves: (count, options) => solid('leaf', count, options),
    sparks: (count, options) => solid('spark', count, { life: [0.3, 0.9], size: [0.018, 0.036], shape: [1, 1, 6], colors: [0xffd257, 0xffa62b, 0xfff2b8], ...options }),
    water: (count, options) => solid('water', count, options),
    dust: (count, options) => puff('dust', count, options),
    flames: (count, options) => puff('flame', count, options),
    update,
    pools
  };
}

export { createDebrisParticles };
