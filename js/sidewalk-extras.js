import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, blob, paint } from './motorcycle-model.js';

// Cardboard boxes, the bench and barrel of a bar, and what a breakdancer brings, in metres, standing on y = 0
const CARD = 0xb98a56, INSIDE = 0x9a6f42, TAPE = 0xd9c08c, PAPER = 0xf3efe2, INK = 0x2b2622, STEEL = 0xc9ced2, BLACK = 0x17181b;
const box = (w, h, d, x, y, z, hex, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex, glow);
const can = (r, h, x, y, z, hex, low = r, n = 20) => paint(new THREE.CylinderGeometry(r, low, h, n).translate(x, y + h / 2, z), hex);

// mark: 'up' two arrows, 'glass' a fragile glass, 'label' an address label with bars
function print(w, h, d, mark) {
  const z = d / 2 + 0.003;
  if (mark === 'label') return [box(w * 0.38, h * 0.36, 0.003, -w * 0.2, h * 0.38, z, PAPER), ...Array.from({ length: 9 }, (_, i) => box(0.004 + (i % 3) * 0.003, h * 0.12, 0.002, -w * 0.33 + i * w * 0.032, h * 0.42, z + 0.002, INK)), ...[0, 1].map((i) => box(w * 0.28 - i * 0.05, 0.008, 0.002, -w * 0.2 - i * 0.025, h * (0.61 + i * 0.06), z + 0.002, INK))];
  if (mark === 'glass') return [paint(new THREE.CylinderGeometry(0.045, 0.012, 0.075, 3).rotateY(Math.PI / 6).scale(1, 1, 0.03).translate(w * 0.24, h * 0.6, z), 0xb3301f), box(0.01, 0.06, 0.002, w * 0.24, h * 0.36, z, 0xb3301f), box(0.07, 0.01, 0.002, w * 0.24, h * 0.35, z, 0xb3301f)];
  return [-0.045, 0.045].flatMap((x) => [box(0.014, 0.07, 0.002, w * 0.24 + x, h * 0.36, z, INK), paint(new THREE.CylinderGeometry(0, 0.034, 0.05, 3).scale(1, 1, 0.03).translate(w * 0.24 + x, h * 0.36 + 0.09, z), INK)]);
}
const carton = (w, h, d, marks, hex = CARD) => mergeGeometries([
  box(w, h, d, 0, 0, 0, hex), box(w + 0.003, 0.003, 0.055, 0, h, 0, TAPE), ...[-1, 1].map((s) => box(0.003, h * 0.3, 0.055, s * (w / 2 + 0.001), h * 0.7, 0, TAPE)), box(w - 0.01, 0.0015, 0.004, 0, h, 0.03, INSIDE), ...marks.flatMap((mark) => print(w, h, d, mark))
]);
function openCarton(w, h, d) {
  const t = 0.007, flap = (len, deep, tilt, turn, x, z) => paint(new THREE.BoxGeometry(len, t, deep).translate(0, 0, deep / 2).rotateX(tilt).rotateY(turn).translate(x, h, z), CARD);
  return mergeGeometries([box(w, t, d, 0, 0, 0, INSIDE), ...[-1, 1].flatMap((s) => [box(w, h, t, 0, 0, s * (d - t) / 2, CARD), box(t, h, d, s * (w - t) / 2, 0, 0, CARD)]), box(w - 0.03, h * 0.35, d - 0.03, 0, 0.01, 0, 0xe6ddc9),
    flap(w, d * 0.46, 0.75, 0, 0, d / 2), flap(w, d * 0.46, 0.35, Math.PI, 0, -d / 2), flap(d, w * 0.4, 1.0, Math.PI / 2, w / 2, 0), flap(d, w * 0.4, 0.5, -Math.PI / 2, -w / 2, 0), ...print(w, h, d, 'label')]);
}
// Folded boxes on their edge, tied together, leaning back against the wall (-z)
const flattened = () => mergeGeometries([...Array.from({ length: 8 }, (_, i) => box(0.86 - (i * 37 % 5) * 0.045, 0.62 - (i * 23 % 4) * 0.05, 0.009, ((i * 13) % 5 - 2) * 0.012, 0, -0.045 + i * 0.013, [CARD, 0xa97c4a, 0xc39966][i % 3])),
  box(0.012, 0.66, 0.125, 0.16, 0, 0.001, PAPER), box(0.012, 0.66, 0.125, -0.18, 0, 0.001, PAPER)]).rotateX(-0.2).translate(0, 0.004, 0.06);

const bench = () => mergeGeometries([...[-0.13, 0, 0.13].map((z) => box(1.5, 0.035, 0.11, 0, 0.415, z, 0x7a4a26)), ...[-0.6, 0.6].flatMap((x) => [box(0.045, 0.415, 0.05, x, 0, -0.15, BLACK), box(0.045, 0.415, 0.05, x, 0, 0.15, BLACK), box(0.045, 0.04, 0.34, x, 0.375, 0, BLACK)]), box(1.2, 0.03, 0.03, 0, 0.13, 0, BLACK)]);
function barrel() {
  const shape = [[0.19, 0], [0.235, 0.14], [0.255, 0.36], [0.235, 0.58], [0.19, 0.72]], wood = paint(new THREE.LatheGeometry(shape.map(([r, y]) => new THREE.Vector2(r, y)), 22), 0x8a5a30);
  return mergeGeometries([wood, can(0.27, 0.03, 0, 0.72, 0, 0x5d3719, 0.27, 26), ...[[0.212, 0.06], [0.25, 0.22], [0.25, 0.5], [0.212, 0.65]].map(([r, y]) => can(r + 0.004, 0.035, 0, y - 0.017, 0, 0x35383c, r + 0.004)),
    can(0.035, 0.085, -0.1, 0.75, -0.08, 0xf4d9a0, 0.03, 12), paint(new THREE.SphereGeometry(0.02, 10, 8).scale(0.8, 1.5, 0.8).translate(-0.1, 0.865, -0.08), 0xffb347, 3)]);
}

// Flattened cardboard under a chequered mat
const danceMat = () => mergeGeometries([box(2.7, 0.012, 2.5, 0.06, 0, -0.04, CARD), box(2.3, 0.01, 2.3, 0, 0.012, 0, 0x1d1f24), ...Array.from({ length: 32 }, (_, i) => box(0.27, 0.003, 0.27, -1.005 + (i % 4) * 0.574 + (Math.floor(i / 4) % 2) * 0.287, 0.021, -1.005 + Math.floor(i / 4) * 0.287, i % 5 ? 0xe9e6dc : 0xf2b81c))]);
function boombox() {
  const parts = [box(0.86, 0.4, 0.22, 0, 0.03, 0, 0xb3202a), box(0.8, 0.34, 0.012, 0, 0.06, 0.111, 0x24262b), ...[-0.3, 0.3].map((x) => box(0.08, 0.03, 0.2, x, 0, 0, BLACK)), bar([-0.36, 0.43, 0], [-0.36, 0.54, 0], 0.011, STEEL), bar([0.36, 0.43, 0], [0.36, 0.54, 0], 0.011, STEEL), bar([-0.36, 0.54, 0], [0.36, 0.54, 0], 0.016, BLACK),
    box(0.24, 0.13, 0.014, 0, 0.09, 0.116, 0x8d9399), box(0.18, 0.07, 0.01, 0, 0.12, 0.125, BLACK), box(0.2, 0.035, 0.01, 0, 0.35, 0.12, 0xffb347, 1.6), ...[-0.08, -0.04, 0, 0.04, 0.08].map((x) => box(0.026, 0.02, 0.02, x, 0.25, 0.122, STEEL)), bar([0.38, 0.43, -0.06], [0.62, 0.95, -0.06], 0.004, STEEL)];
  for (const x of [-0.27, 0.27]) for (const [r, d, hex] of [[0.135, 0.02, STEEL], [0.118, 0.03, 0x101114], [0.045, 0.045, 0x5d6167]]) parts.push(paint(new THREE.CylinderGeometry(r, r, d, 24).rotateX(Math.PI / 2).translate(x, 0.23, 0.116), hex));
  return mergeGeometries(parts);
}
// A cap upside down, with what people threw in
const tipCap = () => mergeGeometries([paint(new THREE.SphereGeometry(0.11, 18, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 0.11, 0), 0x2456b8), paint(new THREE.CylinderGeometry(0.1, 0.1, 0.008, 18).scale(1, 1, 1.15).translate(0, 0.1, 0.12), 0x2456b8), ...Array.from({ length: 7 }, (_, i) => can(0.014, 0.005, Math.cos(i * 2.4) * 0.05, 0.075, Math.sin(i * 2.4) * 0.05, i % 3 ? 0xe0ac3c : STEEL, 0.014, 9)), paint(new THREE.BoxGeometry(0.13, 0.003, 0.06).rotateY(0.6).rotateX(0.2).translate(0.01, 0.095, 0), 0x6f9468), blob(0.01, [1, 1, 1], [0, 0.003, 0], 0x2456b8)]);

const SIDEWALK_EXTRAS = {
  carton: () => carton(0.5, 0.36, 0.38, ['label', 'up']), bigCarton: () => carton(0.62, 0.5, 0.46, ['glass', 'label'], 0xc39966), smallCarton: () => carton(0.32, 0.22, 0.26, ['label'], 0xa97c4a), openCarton: () => openCarton(0.5, 0.34, 0.4), flattened,
  bench, barrel, danceMat, boombox, tipCap
};
const CARTONS = { bigCarton: [0.62, 0.5], carton: [0.5, 0.36], smallCarton: [0.32, 0.22], openCarton: [0.5, 0.34] }; // width, height

export { SIDEWALK_EXTRAS, CARTONS };
