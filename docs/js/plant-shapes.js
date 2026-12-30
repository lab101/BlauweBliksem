import * as THREE from 'three/webgpu';
import { mulberry32 } from './random.js';

// Low-poly plants of real leaves, each about a metre wide on y = 0. Every corner has a colour, a share of the plant's
// own flower colour (bloom) and a normal that leans outward, so the whole plant catches the light as one soft shape.
// far: for a distance, with a third of the leaves, but wider
function plant(far, seed, draw) {
  let leaves = 0;
  const roll = mulberry32(seed * 7919), position = [], normal = [], shade = [], bloom = [];
  const tone = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const corner = (p, hex, dark, flower) => {
    position.push(p.x, p.y, p.z);
    v.set(p.x * 1.1, 0.32 + p.y * 0.35, p.z * 1.1).normalize();
    normal.push(v.x, v.y, v.z);
    tone.set(hex);
    shade.push(tone.r * dark, tone.g * dark, tone.b * dark);
    bloom.push(flower);
  };
  // A leaf that grows from `from`, turned to `yaw` and raised to `lift` (rad), and sinks towards its tip
  const leaf = ({ from = [0, 0, 0], yaw, lift, long, wide, sink = 0, hex, tip = hex, steps = 2, flower = 0, dark = 0.45, belly = 0.5, stem = false }) => {
    const drawn = !far || stem || leaves++ % 3 === 0, broad = far && !stem ? 1.8 : 1;
    if (far) steps = Math.min(steps, 2);
    const at = new THREE.Vector3(...from), way = new THREE.Vector3(), side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let left = null, right = null, light = dark, colour = hex;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, w = t === 1 ? 0 : wide * broad * 0.5 * (t < belly ? 0.35 + 0.65 * (t / belly) : 1 - ((t - belly) / (1 - belly)) ** 2 * 0.6);
      const l = at.clone().addScaledVector(side, -w), r = at.clone().addScaledVector(side, w), now = Math.min(1, dark + (1 - dark) * t * 1.6), paint = t > 0.55 ? tip : hex;
      if (left && drawn) {
        corner(left, colour, light, flower); corner(right, colour, light, flower); corner(r, paint, now, flower);
        if (w) { corner(left, colour, light, flower); corner(r, paint, now, flower); corner(l, paint, now, flower); }
      }
      left = l; right = r; light = now; colour = paint;
      const pitch = lift - sink * t;
      way.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      at.addScaledVector(way, long / steps);
    }
    return at;
  };
  // A round head of petals or little leaves
  const head = ([x, y, z], r, n, size, look) => {
    for (let i = 0; i < n; i++) {
      const h = 1 - (i + 0.5) / n * (look.half ? 1.05 : 1.7), a = i * 2.4 + roll(), flat = Math.sqrt(Math.max(0, 1 - h * h)), out = r * (0.86 + roll() * 0.2);
      leaf({ from: [x + Math.sin(a) * flat * out, y + h * out, z + Math.cos(a) * flat * out], yaw: a + (roll() - 0.5) * 1.6, lift: h * 1.1 + (roll() - 0.3) * 0.7, long: size, wide: size * 0.72, steps: 2, dark: 0.55 + 0.35 * (h * 0.5 + 0.5), ...look });
    }
  };
  draw({ roll, leaf, head, up });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 3));
  geometry.setAttribute('bloom', new THREE.Float32BufferAttribute(bloom, 1));
  return geometry;
}

const WHITE = 0xffffff, around = Math.PI * 2;

const PLANTS = {
  grass: (far) => plant(far, 3, ({ roll, leaf }) => {
    for (let i = 0; i < 62; i++) {
      const yaw = roll() * around, r = roll() * 0.12;
      leaf({ from: [Math.sin(yaw) * r, 0, Math.cos(yaw) * r], yaw, lift: 1.5 - roll() * 0.5, long: 0.55 + roll() * 0.4, wide: 0.022, sink: 1.1 + roll() * 0.9, steps: 3, hex: 0x5f7f35, tip: 0xa7a85e });
    }
    for (let i = 0; i < 9; i++) {
      const yaw = roll() * around, end = leaf({ yaw, lift: 1.45 - roll() * 0.25, long: 0.8 + roll() * 0.2, wide: 0.022, sink: 0.35, steps: 2, belly: 0.9, stem: true, hex: 0x8a8f4c });
      for (let k = 0; k < 6; k++) leaf({ from: [end.x, end.y - 0.13 + k * 0.022, end.z], yaw: yaw + k * 2.4, lift: 1.35 - k * 0.04, long: 0.13, wide: 0.022, sink: 0.5, hex: 0xb9a578, tip: 0xdccda4, dark: 0.75 });
    }
  }),
  lavender: (far) => plant(far, 5, ({ roll, leaf }) => {
    for (let i = 0; i < 40; i++) { const yaw = roll() * around; leaf({ yaw, lift: 0.5 + roll() * 0.8, long: 0.32 + roll() * 0.12, wide: 0.03, sink: 0.3, hex: 0x6f8a68, tip: 0x93a98a }); }
    for (let i = 0; i < 34; i++) {
      const yaw = roll() * around, end = leaf({ yaw, lift: 1.5 - roll() * 0.55, long: 0.42 + roll() * 0.14, wide: 0.02, sink: 0.2, steps: 2, belly: 0.9, stem: true, hex: 0x7f9a70 });
      for (let k = 0; k < 6; k++) leaf({ from: [end.x, end.y + k * 0.02 - 0.09, end.z], yaw: k * 2.4 + yaw, lift: 0.95, long: 0.045, wide: 0.05, hex: WHITE, flower: 1, dark: 0.7 + k * 0.08, steps: 1 });
    }
  }),
  hosta: (far) => plant(far, 7, ({ roll, leaf }) => {
    for (let i = 0; i < 30; i++) {
      const ring = i / 30, yaw = i * 2.4 + roll() * 0.4;
      leaf({ from: [Math.sin(yaw) * 0.05, 0.02, Math.cos(yaw) * 0.05], yaw, lift: 1.25 - ring * 0.75, long: 0.42 + ring * 0.16, wide: 0.19 + roll() * 0.05, sink: 1.2 + ring * 0.5, steps: 4, belly: 0.62, hex: i % 3 ? 0x3f7a3c : 0x4f8a48, tip: i % 3 ? 0x6fa35a : 0xb9cf8a });
    }
  }),
  shrub: (far) => plant(far, 11, ({ roll, leaf, head }) => {
    head([0, 0.34, 0], 0.4, 190, 0.13, { hex: 0x2f5f2c, tip: 0x5c8f43 });
    head([0, 0.32, 0], 0.27, 50, 0.2, { hex: 0x1c3d1e });
    for (let i = 0; i < 16; i++) { const yaw = roll() * around; leaf({ from: [Math.sin(yaw) * 0.3, 0.55 + roll() * 0.1, Math.cos(yaw) * 0.3], yaw, lift: 0.9, long: 0.18, wide: 0.05, hex: 0x5c8f43, tip: 0x94bd62, dark: 0.8 }); }
  }),
  hydrangea: (far) => plant(far, 13, ({ roll, head }) => {
    head([0, 0.3, 0], 0.38, 110, 0.2, { hex: 0x35692f, tip: 0x5f9447 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 9) * 0.4;
      head([Math.sin(a) * r, 0.7 - r * r * 1.5 + roll() * 0.05, Math.cos(a) * r], 0.095, 26, 0.062, { hex: WHITE, flower: 1 });
    }
  }),
  tulips: (far) => plant(far, 17, ({ roll, leaf }) => {
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 17) * 0.42, from = [Math.sin(a) * r, 0, Math.cos(a) * r], yaw = roll() * around;
      for (let k = 0; k < 3; k++) leaf({ from, yaw: yaw + k * 2.1, lift: 1.3, long: 0.26 + roll() * 0.08, wide: 0.05, sink: 0.8, steps: 2, hex: 0x4f8a4a, tip: 0x86b06c });
      const end = leaf({ from, yaw, lift: 1.52, long: 0.38 + roll() * 0.1, wide: 0.024, sink: 0.12, steps: 2, belly: 0.9, stem: true, hex: 0x6a9a50 });
      for (let k = 0; k < 6; k++) leaf({ from: [end.x, end.y - 0.02, end.z], yaw: k * around / 6, lift: 1.15 - (k % 2) * 0.12, long: 0.105, wide: 0.066, sink: -0.75, steps: 2, belly: 0.5, hex: WHITE, flower: 1, dark: 0.62 });
    }
  }),
  fern: (far) => plant(far, 19, ({ roll, leaf }) => {
    for (let i = 0; i < 15; i++) {
      const yaw = i * 2.4 + roll() * 0.3, long = 0.5 + roll() * 0.14, lift = 1.25 - (i / 15) * 0.6;
      let y = 0, out = 0;
      for (let k = 0; k < 9; k++) {
        const t = k / 9, pitch = lift - t * 1.5;
        y += Math.sin(pitch) * long / 9; out += Math.cos(pitch) * long / 9;
        const from = [Math.sin(yaw) * out, y, Math.cos(yaw) * out], size = 0.17 * Math.sin(Math.PI * (0.2 + t * 0.75));
        for (const s of [-1, 1]) leaf({ from, yaw: yaw + s * 1.15, lift: 0.1, long: size, wide: 0.055, sink: 0.5, steps: 1, hex: 0x4a8a3a, tip: 0x7fb352, dark: 0.5 + t * 0.45 });
      }
    }
  }),
  daisies: (far) => plant(far, 23, ({ roll, leaf }) => {
    for (let i = 0; i < 60; i++) { const yaw = roll() * around, r = roll() * 0.34; leaf({ from: [Math.sin(yaw) * r, 0, Math.cos(yaw) * r], yaw: roll() * around, lift: 0.9, long: 0.2, wide: 0.045, sink: 0.8, hex: 0x4b7f38, tip: 0x7fae55 }); }
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 22) * 0.42, end = leaf({ from: [Math.sin(a) * r, 0, Math.cos(a) * r], yaw: a, lift: 1.4, long: 0.26 + roll() * 0.13, wide: 0.02, steps: 2, belly: 0.9, stem: true, hex: 0x6a9a50 });
      for (let k = 0; k < 7; k++) leaf({ from: [end.x, end.y, end.z], yaw: k * around / 7, lift: 0.35, long: 0.058, wide: 0.05, steps: 2, belly: 0.6, hex: WHITE, flower: 1, dark: 0.85 });
      for (let k = 0; k < 3; k++) leaf({ from: [end.x, end.y + 0.008, end.z], yaw: k * 2.1, lift: 0.6, long: 0.024, wide: 0.03, steps: 1, hex: 0xf2b81f, dark: 1 });
    }
  }),
  // Grass in the cracks of the sidewalk
  tuft: (far) => plant(far, 37, ({ roll, leaf }) => {
    for (let i = 0; i < 22; i++) leaf({ from: [(roll() - 0.5) * 0.12, 0, (roll() - 0.5) * 0.12], yaw: roll() * around, lift: 0.75 + roll() * 0.7, long: 0.12 + roll() * 0.13, wide: 0.014, sink: 0.7, steps: 2, belly: 0.2, hex: 0x4a5a30, tip: 0x9c9a62, dark: 0.6 });
  }),
  // Long grass the mower can't reach
  blades: (far) => plant(far, 41, ({ roll, leaf }) => {
    for (let i = 0; i < 34; i++) { const yaw = roll() * around, r = roll() * 0.13; leaf({ from: [Math.sin(yaw) * r, 0, Math.cos(yaw) * r], yaw, lift: 1.5 - roll() * 0.55, long: 0.26 + roll() * 0.34, wide: 0.02, sink: 0.7 + roll() * 0.9, steps: 3, belly: 0.25, hex: 0x3d6a2c, tip: 0x86ab4c, dark: 0.5 }); }
  }),
  yucca: (far) => plant(far, 29, ({ roll, leaf }) => {
    for (let i = 0; i < 46; i++) { const ring = i / 46; leaf({ from: [0, 0.12 - ring * 0.08, 0], yaw: i * 2.4, lift: 1.5 - ring * 1.25 + roll() * 0.1, long: 0.55 + roll() * 0.12, wide: 0.055, sink: 0.25, steps: 2, belly: 0.3, hex: 0x4c7a63, tip: 0x9dbd8d }); }
  }),
  laurel: (far) => plant(far, 31, ({ roll, leaf, head }) => {
    // A little tree on a stem, for in a pot
    for (let k = 0; k < 4; k++) leaf({ yaw: k * Math.PI / 2, lift: 1.55, long: 0.75, wide: 0.05, steps: 1, hex: 0x5c4630, tip: 0x5c4630, dark: 0.8 });
    head([0, 0.95, 0], 0.34, 170, 0.12, { hex: 0x2d5a2b, tip: 0x558740 });
    head([0, 0.95, 0], 0.22, 40, 0.18, { hex: 0x1b3a1d });
    for (let i = 0; i < 26; i++) leaf({ from: [(roll() - 0.5) * 0.34, 0, (roll() - 0.5) * 0.34], yaw: roll() * around, lift: 0.7, long: 0.16, wide: 0.05, sink: 1.1, hex: 0x4b7f38, tip: 0x86b35c });
  })
};

const KINDS = Object.keys(PLANTS);
const FLOWERS = {
  lavender: [0x6a4fc0, 0x8d6bd8], hydrangea: [0x5f86dc, 0xe08ab4, 0xf2efe6, 0x9a7ad8], tulips: [0xd8232c, 0xf4b81e, 0xf07aa6, 0xf6efe2, 0x7a2f8e], daisies: [0xffffff, 0xf6c33a, 0xf08a3a, 0xe9689c]
};

export { PLANTS, KINDS, FLOWERS };
