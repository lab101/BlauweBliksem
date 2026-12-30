import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './motorcycle-model.js';

const CHEESE = 0xffc23a, CRUST = 0xc77b34, SALAMI = 0xc9261f, BASIL = 0x2f9b46, CARD = 0xf3e3c3;

// A slice of pizza of `size` m, standing up with its point down, the same on both sides
function pizzaSlice(size, thick = size * 0.12) {
  const wide = 0.42, deep = thick / size;
  const shape = new THREE.Shape([[0, -0.55], [wide, 0.34], [-wide, 0.34]].map(([x, y]) => new THREE.Vector2(x, y)));
  const parts = [
    paint(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2), CHEESE),
    paint(new THREE.CapsuleGeometry(0.095, wide * 2 - 0.06, 5, 12).rotateZ(Math.PI / 2).scale(1, 1, Math.max(0.35, deep * 6)).translate(0, 0.38, 0), CRUST)
  ];
  for (const [x, y, r, hex] of [[-0.16, 0.14, 0.1, SALAMI], [0.17, 0.06, 0.1, SALAMI], [0, -0.2, 0.085, SALAMI], [0.02, 0.2, 0.045, BASIL], [-0.09, -0.06, 0.04, BASIL]]) {
    parts.push(paint(new THREE.CylinderGeometry(r, r, deep + 0.05, 16).rotateX(Math.PI / 2).translate(x, y, 0), hex));
  }
  return mergeGeometries(parts).scale(size, size, size);
}

// A closed cardboard box, lying flat
function pizzaBox() {
  return mergeGeometries([
    paint(new THREE.BoxGeometry(0.5, 0.07, 0.5), CARD), paint(new THREE.BoxGeometry(0.504, 0.018, 0.504), SALAMI),
    paint(new THREE.CylinderGeometry(0.15, 0.15, 0.074, 20), SALAMI), paint(new THREE.CylinderGeometry(0.11, 0.11, 0.077, 20), CHEESE)
  ]);
}

export { pizzaSlice, pizzaBox };
