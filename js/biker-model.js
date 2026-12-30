import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BIKES, bar, blob, paint } from './motorcycle-model.js';

const BOOT = 0x120f0e, GLOVE = 0x171310, INK = 0x24413f, GLASS = 0x0c0d10, STEEL = 0xc9ced4;
const HEAD = [0, 1.63, -0.12];

const cap = (radius, down, hex, from = 0, wide = Math.PI * 2) => paint(new THREE.SphereGeometry(radius, 18, 10, from, wide, 0, Math.PI * down).scale(1, 1, 1.12).translate(0, 1.67, -0.13), hex);
const stripe = (radius, hex) => cap(radius, 0.5, hex, Math.PI * 0.43, Math.PI * 0.14);

const HEADGEAR = {
  half: ({ lid, mark }) => [cap(0.14, 0.52, lid), stripe(0.143, mark)],
  open: ({ lid, mark }) => [cap(0.15, 0.56, lid), stripe(0.153, mark), blob(0.13, [1.12, 1.3, 0.75], [0, 1.62, -0.19], lid)],
  full: ({ lid, mark }) => [blob(0.155, [0.98, 1.12, 1.08], [0, 1.635, -0.11], lid), blob(0.12, [1.1, 0.42, 0.62], [0, 1.665, -0.005], 0x3a2c12), cap(0.177, 0.33, mark, Math.PI * 0.43, Math.PI * 0.14)],
  spike: ({ lid }) => [cap(0.142, 0.54, lid), bar([0, 1.8, -0.13], [0, 1.93, -0.13], 0.022, STEEL, 0.003), cap(0.15, 0.08, STEEL)],
  bandana: ({ lid }) => [cap(0.126, 0.47, lid), blob(0.035, [1, 0.8, 1], [0, 1.67, -0.27], lid), bar([0.01, 1.66, -0.28], [0.06, 1.53, -0.36], 0.014, lid, 0.03), bar([-0.01, 1.66, -0.28], [-0.05, 1.55, -0.38], 0.014, lid, 0.03)],
  bare: ({ hair, hairs }) => (hair === 'mohawk' ? [] : [cap(0.128, 0.46, hairs), blob(0.12, [1, 1.1, 0.62], [0, 1.65, -0.19], hairs)])
};
const BEARDS = {
  none: () => [],
  stubble: (hex) => [blob(0.1, [0.95, 0.62, 0.86], [0, 1.565, -0.065], hex)],
  moustache: (hex) => [-1, 1].flatMap((side) => [bar([0, 1.605, 0.0], [side * 0.055, 1.585, -0.01], 0.018, hex), bar([side * 0.055, 1.585, -0.01], [side * 0.062, 1.51, -0.02], 0.015, hex, 0.008)]),
  short: (hex) => [blob(0.11, [0.98, 0.85, 0.82], [0, 1.55, -0.04], hex)],
  full: (hex) => [blob(0.12, [0.95, 1.25, 0.75], [0, 1.52, -0.02], hex)],
  braid: (hex) => [blob(0.115, [0.95, 0.95, 0.75], [0, 1.55, -0.02], hex), ...[0, 1, 2, 3].map((i) => blob(0.04 - i * 0.005, [1, 1.1, 1], [0, 1.45 - i * 0.055, 0.035 + i * 0.006], hex)), blob(0.018, [1.3, 1, 1.3], [0, 1.235, 0.06], STEEL)]
};
// Hair blows back in the wind
const HAIRS = {
  none: () => [],
  long: (hex) => [blob(0.11, [1.15, 1.25, 0.6], [0, 1.55, -0.23], hex), ...[-1, 0, 1].map((k) => bar([k * 0.06, 1.55, -0.25], [k * 0.1, 1.4, -0.46], 0.045, hex, 0.012))],
  tail: (hex) => [blob(0.045, [1, 1, 1], [0, 1.6, -0.27], hex), bar([0, 1.6, -0.28], [0.02, 1.47, -0.52], 0.045, hex, 0.01)],
  plait: (hex) => Array.from({ length: 7 }, (_, i) => blob(0.043 - i * 0.003, [1, 1.1, 1], [i % 2 ? 0.01 : -0.01, 1.55 - i * 0.05, -0.27 - i * 0.035], hex)),
  mohawk: (hex) => Array.from({ length: 6 }, (_, i) => { const a = -0.7 + i * 0.42; return bar([0, 1.66 + Math.cos(a) * 0.1, -0.12 - Math.sin(a) * 0.11], [0, 1.66 + Math.cos(a) * 0.24, -0.14 - Math.sin(a) * 0.25], 0.035, hex, 0.008); })
};

// A member of the gang (gang-looks.js) sitting on their bike
function bikerGeometry(look) {
  const { build, skin, hairs, shirt, vest, legs, arms, inked } = look, { hand: [hx, hy, hz], foot: [fx, fy, fz] } = BIKES[look.bike.bike];
  const parts = [
    blob(0.2, [1.1 * build, 0.8, 0.95 * build], [0, 0.93, -0.22], legs),
    blob(0.24, [1.02 * build, 1.3, 0.78], [0, 1.2, -0.2], vest),
    blob(0.2, [0.62 * build, 1.2, 0.68 * build], [0, 1.2, -0.135], shirt),
    blob(0.12, [2 * build, 0.75, 0.95], [0, 1.42, -0.19], vest),
    bar([0, 1.45, -0.17], [0, 1.56, -0.14], 0.062, skin),
    blob(0.11, [0.92, 1.12, 1], HEAD, skin), blob(0.024, [0.8, 1.1, 1], [0, 1.62, 0.0], skin),
    bar([-0.17 * build, 0.98, -0.05], [0.17 * build, 0.98, -0.05], 0.03, BOOT),
    ...HEADGEAR[look.head](look), ...BEARDS[look.beard](hairs), ...HAIRS[look.hair](hairs)
  ];
  if (look.head !== 'full') parts.push(paint(new THREE.BoxGeometry(0.19, 0.045, 0.03).translate(0, 1.655, -0.012), GLASS));
  const sleeve = arms === 'bare' ? skin : shirt, cuff = arms === 'long' ? shirt : skin;
  for (const side of [-1, 1]) {
    const hip = [side * 0.11 * build, 0.9, -0.2], knee = [side * 0.27, 0.78, fz > 0.45 ? 0.24 : 0.2], foot = [side * fx, fy, fz];
    const shoulder = [side * 0.23 * build, 1.42, -0.17], hand = [side * hx, hy, hz], elbow = [side * (Math.max(hx, 0.23 * build) + 0.06), (1.42 + hy) / 2 - 0.1, (hz - 0.17) / 2 - 0.02];
    const thick = 0.6 + build * 0.4;
    parts.push(
      bar(hip, knee, 0.1 * thick, legs, 0.075), blob(0.077, [1, 1, 1], knee, legs), bar(knee, foot, 0.075, legs, 0.06),
      bar([foot[0], fy + 0.16, fz - 0.06 + (fz > 0.45 ? 0 : 0.03)], foot, 0.074, BOOT, 0.07), blob(0.075, [0.8, 0.75, 1.7], [foot[0], fy - 0.03, fz + 0.05], BOOT),
      blob(0.085 * thick, [1, 1, 1], shoulder, sleeve), bar(shoulder, elbow, 0.075 * thick, sleeve, 0.06 * thick),
      blob(0.06 * thick, [1, 1, 1], elbow, cuff), bar(elbow, hand, 0.055 * thick, cuff, 0.045), blob(0.06, [1, 0.9, 1.1], hand, GLOVE)
    );
    // Tattoos
    if (inked) for (const t of [0.22, 0.4, 0.62]) {
      const at = (k, i) => elbow[i] + (hand[i] - elbow[i]) * k;
      parts.push(bar([at(t, 0), at(t, 1), at(t, 2)], [at(t + 0.1, 0), at(t + 0.1, 1), at(t + 0.1, 2)], 0.0565 * thick, INK, 0.0555 * thick));
    }
  }
  return mergeGeometries(parts);
}

// Where the patch sits on the back
const patchGeometry = () => new THREE.PlaneGeometry(0.36, 0.36).rotateY(Math.PI).rotateX(0.04).translate(0, 1.23, -0.405);

export { bikerGeometry, patchGeometry };
