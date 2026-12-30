import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, blob, paint } from './motorcycle-model.js';

// Things in the scenes on the street, in metres, standing on y = 0. Instruments are made as someone who stands at
// (0, 0) and faces +z holds them: their left hand is at +x.
const STEEL = 0xc9ced2, BLACK = 0x17181b, WOOD = 0x8a5a32, BRASS = 0xe0ac3c;
const box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex);
const drum = (r, h, x, y, z, hex, low = r) => paint(new THREE.CylinderGeometry(r, low, h, 20).translate(x, y + h / 2, z), hex);
const ring = (r, tube, hex) => paint(new THREE.TorusGeometry(r, tube, 7, 26), hex);
const line = (points, r, hex) => points.slice(1).map((p, i) => bar(points[i], p, r, hex));
const flat = (points, depth, hex) => paint(new THREE.ExtrudeGeometry(new THREE.Shape().setFromPoints(new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true).getPoints(40).map((p) => new THREE.Vector2(p.x, p.y))), { depth, bevelEnabled: false }), hex);

// Leans on its stand, front to +x
function bicycle(hex, basket = false) {
  const R = 0.34, back = [-0.52, R, 0], front = [0.52, R, 0], crank = [-0.08, 0.3, 0], seat = [-0.24, 0.82, 0], head = [0.36, 0.86, 0], parts = [];
  for (const [x, y] of [back, front]) {
    parts.push(ring(R - 0.02, 0.019, BLACK).translate(x, y, 0), ring(R - 0.05, 0.009, STEEL).translate(x, y, 0), paint(new THREE.CylinderGeometry(0.028, 0.028, 0.1, 10).rotateX(Math.PI / 2).translate(x, y, 0), STEEL));
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI, c = Math.cos(a) * (R - 0.05), s = Math.sin(a) * (R - 0.05); parts.push(bar([x - c, y - s, 0], [x + c, y + s, 0], 0.0022, STEEL)); }
  }
  for (const [a, b, r] of [[seat, crank, 0.017], [seat, head, 0.017], [crank, [0.39, 0.72, 0], 0.02], [seat, back, 0.011], [crank, back, 0.012], [head, [0.4, 0.7, 0], 0.021]]) parts.push(bar(a, b, r, hex));
  parts.push(
    bar([0.41, 0.68, 0.045], front, 0.012, hex), bar([0.41, 0.68, -0.045], front, 0.012, hex), bar(seat, [-0.27, 0.95, 0], 0.013, STEEL), blob(0.12, [1.15, 0.3, 0.65], [-0.28, 0.97, 0], BLACK),
    bar(head, [0.33, 1.0, 0], 0.014, STEEL), ...line([[0.24, 1.0, -0.29], [0.37, 1.02, -0.18], [0.35, 1.0, 0], [0.37, 1.02, 0.18], [0.24, 1.0, 0.29]], 0.012, STEEL), bar([0.24, 1.0, -0.3], [0.3, 1.01, -0.24], 0.018, BLACK), bar([0.24, 1.0, 0.3], [0.3, 1.01, 0.24], 0.018, BLACK),
    paint(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 22).rotateX(Math.PI / 2).translate(-0.08, 0.3, 0.05), STEEL), bar([-0.08, 0.3, 0.06], [-0.02, 0.15, 0.07], 0.011, STEEL), bar([-0.08, 0.3, -0.06], [-0.14, 0.45, -0.07], 0.011, STEEL),
    box(0.09, 0.02, 0.07, -0.02, 0.14, 0.11, BLACK), box(0.09, 0.02, 0.07, -0.14, 0.44, -0.11, BLACK), bar([-0.2, 0.3, 0.03], [-0.26, 0.01, 0.17], 0.009, BLACK)
  );
  if (basket) parts.push(box(0.24, 0.02, 0.34, 0.56, 0.78, 0, WOOD), ...[-1, 1].flatMap((s) => [box(0.24, 0.17, 0.012, 0.56, 0.79, s * 0.17, WOOD), box(0.012, 0.17, 0.34, 0.56 + s * 0.12, 0.79, 0, WOOD)]));
  return mergeGeometries(parts);
}

function guitar(hex) {
  const parts = [flat([[-0.22, 0], [-0.17, 0.15], [0, 0.13], [0.13, 0.12], [0.2, 0], [0.13, -0.12], [0, -0.13], [-0.17, -0.15]], 0.085, hex), paint(new THREE.CircleGeometry(0.046, 18).translate(0.06, 0, 0.088), BLACK), box(0.02, 0.1, 0.012, -0.09, -0.05, 0.086, 0x2a1810),
    box(0.42, 0.045, 0.022, 0.4, -0.022, 0.075, 0x3a2013), box(0.13, 0.065, 0.02, 0.67, -0.032, 0.066, 0x221510), box(0.7, 0.026, 0.002, 0.26, -0.013, 0.099, 0xe8e2d2)];
  return mergeGeometries(parts).rotateZ(0.42).translate(-0.09, 1.05, 0.13);
}

const saxophone = () => mergeGeometries([
  ...line([[0, 1.5, 0.14], [0, 1.51, 0.22], [0.01, 1.45, 0.28]], 0.012, BRASS), ...line([[0.01, 1.45, 0.28], [-0.05, 1.15, 0.27], [-0.09, 0.9, 0.27]], 0.026, BRASS), ...line([[-0.09, 0.9, 0.27], [-0.09, 0.82, 0.3], [-0.08, 0.81, 0.36], [-0.07, 0.88, 0.4]], 0.036, BRASS),
  bar([-0.07, 0.87, 0.4], [-0.04, 1.1, 0.45], 0.036, BRASS, 0.085), ...[1.35, 1.27, 1.19, 1.06, 0.98].map((y) => blob(0.017, [1, 0.5, 1], [-0.01 - (1.45 - y) * 0.15, y, 0.305], 0xfff4d0))
]);

function drums() {
  const parts = [drum(0.17, 0.15, 0, 0.78, 0.42, 0xb3202a), drum(0.172, 0.008, 0, 0.93, 0.42, 0xf6f1e4), drum(0.23, 0.42, 0.42, 0.2, 0.4, 0xb3202a), drum(0.232, 0.008, 0.42, 0.62, 0.4, 0xf6f1e4), paint(new THREE.CylinderGeometry(0.26, 0.26, 0.32, 24).rotateX(Math.PI / 2).translate(-0.05, 0.27, 0.62), 0xb3202a), paint(new THREE.CircleGeometry(0.245, 24).translate(-0.05, 0.27, 0.785), 0xf6f1e4),
    paint(new THREE.CylinderGeometry(0.02, 0.21, 0.03, 24).rotateX(0.18).translate(-0.46, 1.16, 0.48), BRASS), bar([-0.46, 0, 0.5], [-0.46, 1.16, 0.48], 0.01, STEEL), bar([0, 0.78, 0.42], [0, 0.45, 0.42], 0.012, STEEL)];
  for (const [x, z, h] of [[-0.46, 0.5, 0.25], [0, 0.42, 0.45], [0.42, 0.4, 0.3]]) for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; parts.push(bar([x, h, z], [x + Math.cos(a) * 0.2, 0.01, z + Math.sin(a) * 0.2], 0.008, STEEL)); }
  for (const r of [0.172, 0.232]) parts.push(paint(new THREE.TorusGeometry(r, 0.008, 6, 24).rotateX(Math.PI / 2).translate(r < 0.2 ? 0 : 0.42, r < 0.2 ? 0.93 : 0.62, r < 0.2 ? 0.42 : 0.4), STEEL));
  return mergeGeometries(parts);
}

const amplifier = () => mergeGeometries([box(0.5, 0.46, 0.26, 0, 0, 0, 0x2b2421), box(0.44, 0.3, 0.01, 0, 0.03, 0.131, 0x8a7b60), box(0.44, 0.07, 0.01, 0, 0.36, 0.131, 0xc9b27a), ...[-0.15, -0.07, 0.01, 0.09].map((x) => paint(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10).rotateX(Math.PI / 2).translate(x, 0.395, 0.14), BLACK)), paint(new THREE.SphereGeometry(0.01, 8, 6).translate(0.17, 0.395, 0.138), 0xff3020, 2), box(0.2, 0.03, 0.03, 0, 0.46, 0, BLACK)]);

// An open case with some money in it
const moneyCase = () => mergeGeometries([box(0.95, 0.09, 0.4, 0, 0, 0, BLACK), box(0.9, 0.012, 0.35, 0, 0.085, 0, 0x8d1f33), paint(new THREE.BoxGeometry(0.95, 0.38, 0.05).rotateX(-0.5).translate(0, 0.26, -0.3), BLACK), paint(new THREE.BoxGeometry(0.89, 0.33, 0.01).rotateX(-0.5).translate(0, 0.262, -0.268), 0x8d1f33),
  ...Array.from({ length: 12 }, (_, i) => paint(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 9).translate(((i * 7) % 11 - 5) * 0.065, 0.1, ((i * 5) % 7 - 3) * 0.04), i % 3 ? BRASS : STEEL)), ...[[-0.2, 0.05, 0.5], [0.13, -0.06, 1.2], [0.28, 0.07, 0.2]].map(([x, z, a]) => paint(new THREE.BoxGeometry(0.15, 0.003, 0.066).rotateY(a).translate(x, 0.105, z), 0x6f9468))]);

const ropePost = () => mergeGeometries([drum(0.15, 0.03, 0, 0, 0, BRASS, 0.17), drum(0.022, 0.92, 0, 0.03, 0, BRASS), blob(0.04, [1, 1, 1], [0, 0.98, 0], BRASS)]);
const ROPE = 1.4; // m from post to post
const rope = () => mergeGeometries(line(Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [(t - 0.5) * ROPE, 0.88 - Math.sin(t * Math.PI) * 0.2, 0]; }), 0.021, 0x9c1226));
const carpet = () => mergeGeometries([box(1.3, 0.014, 2.1, 0, 0, 1.05, 0x9c1226), box(0.05, 0.016, 2.1, -0.6, 0, 1.05, BRASS), box(0.05, 0.016, 2.1, 0.6, 0, 1.05, BRASS)]);
// An upside down bike being repaired needs tools
const toolbox = () => mergeGeometries([box(0.42, 0.17, 0.2, 0, 0, 0, 0xc4241c), box(0.43, 0.02, 0.21, 0, 0.17, 0, BLACK), ...line([[-0.12, 0.18, 0], [-0.12, 0.26, 0], [0.12, 0.26, 0], [0.12, 0.18, 0]], 0.012, STEEL), bar([0.3, 0.015, 0.12], [0.5, 0.015, 0.2], 0.012, STEEL), drum(0.03, 0.55, -0.36, 0, 0.05, 0x2f7fd0), box(0.22, 0.025, 0.03, -0.36, 0.56, 0.05, BLACK), box(0.2, 0.02, 0.08, -0.36, 0, 0.05, BLACK)]);

// A warning triangle on its feet, facing -z
function triangle() {
  const at = (r, i) => [Math.sin(i * 2.0944) * r, 0.2 + Math.cos(i * 2.0944) * r], shape = new THREE.Shape([0, 1, 2].map((i) => new THREE.Vector2(...at(0.29, i))));
  shape.holes.push(new THREE.Path([0, 2, 1].map((i) => new THREE.Vector2(...at(0.165, i)))));
  const light = new THREE.Shape([0, 1, 2].map((i) => new THREE.Vector2(...at(0.2, i))));
  light.holes.push(new THREE.Path([0, 2, 1].map((i) => new THREE.Vector2(...at(0.155, i)))));
  return mergeGeometries([paint(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }), 0xf0201a, 0.5), paint(new THREE.ExtrudeGeometry(light, { depth: 0.018, bevelEnabled: false }).translate(0, 0, -0.003), 0xffa08a, 0.5), box(0.4, 0.02, 0.03, 0, 0.0, 0.006, BLACK), box(0.03, 0.015, 0.26, -0.16, 0, 0, BLACK), box(0.03, 0.015, 0.26, 0.16, 0, 0, BLACK)]);
}

// What is under the hood, 1.3 m wide and 1 m long, its top about level with the wings
const engineBay = () => mergeGeometries([box(1.3, 0.02, 1, 0, 0, 0, 0x0c0d0f), box(0.52, 0.09, 0.5, 0.02, 0.02, -0.05, 0x3c4045), ...[-0.15, -0.05, 0.05, 0.15].map((x) => drum(0.028, 0.03, x + 0.02, 0.11, -0.05, 0xb3202a)), box(0.24, 0.1, 0.18, 0.48, 0.02, -0.3, BLACK), drum(0.018, 0.02, 0.42, 0.12, -0.3, 0xd8202a), drum(0.018, 0.02, 0.54, 0.12, -0.3, 0x2f7fd0), box(0.26, 0.08, 0.26, -0.47, 0.02, -0.2, 0x26282c), drum(0.06, 0.09, -0.5, 0.02, 0.25, 0xe8ecea), drum(0.04, 0.02, -0.5, 0.11, 0.25, 0x2f7fd0), box(1.1, 0.05, 0.07, 0, 0.02, 0.43, 0x55595e), ...line([[0.2, 0.08, 0.15], [0.32, 0.12, 0.3], [0.3, 0.07, 0.42]], 0.028, BLACK), ...line([[-0.3, 0.08, -0.2], [-0.2, 0.12, -0.05], [-0.1, 0.1, 0]], 0.02, BLACK)]);
// The lid itself, 1 m wide and long, hinged at z = 0 and closed over +z; its paint comes per car. Its prop stays apart
const hoodLid = () => paint(new THREE.BoxGeometry(1, 0.03, 1, 6, 1, 6).translate(0, 0, 0.5), 0xffffff);

const PROPS = { greenBike: () => bicycle(0x118a55), redBike: () => bicycle(0xc4241c, true), blueBike: () => bicycle(0x2b57a5), yellowBike: () => bicycle(0xe8b020), guitar: () => guitar(0xc4782a), blackGuitar: () => guitar(0x24262b), saxophone, drums, amplifier, moneyCase, ropePost, rope, carpet, toolbox };

export { PROPS, ROPE, triangle, engineBay, hoodLid };
