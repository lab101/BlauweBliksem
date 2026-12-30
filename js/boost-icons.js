import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Strokes through points on a 1 by 1.6 grid
const STROKES = {
  2: [[[0, 1.25], [0.22, 1.55], [0.75, 1.55], [1, 1.25], [0.95, 0.9], [0, 0], [1, 0]]],
  3: [[[0, 1.6], [1, 1.6], [0.45, 0.98], [0.85, 0.85], [1, 0.45], [0.75, 0.05], [0.25, 0], [0, 0.22]]],
  4: [[[0.75, 0], [0.75, 1.6], [0, 0.5], [1.05, 0.5]]],
  x: [[[0, 0], [0.75, 0.9]], [[0.75, 0], [0, 0.9]]]
};
const SCALE = 0.42, THICK = 0.085;
const up = new THREE.Vector3(0, 1, 0);

function strokes(character, left) {
  return STROKES[character].flatMap((line) => line.slice(1).map((end, i) => {
    const a = new THREE.Vector3(...line[i], 0).multiplyScalar(SCALE), b = new THREE.Vector3(...end, 0).multiplyScalar(SCALE);
    const way = b.clone().sub(a);
    return new THREE.CapsuleGeometry(THICK, way.length(), 5, 10)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.clone().normalize()))
      .translate(left + (a.x + b.x) / 2, (a.y + b.y) / 2 - 0.8 * SCALE, 0);
  }));
}

// "2x", "3x" or "4x" in glowing tube on both faces, so it never reads backwards
function boostIcon(times) {
  const face = mergeGeometries([...strokes(times, -0.48), ...strokes('x', 0.14)]);
  const ring = new THREE.TorusGeometry(0.78, 0.06, 10, 40);
  return mergeGeometries([face.clone().translate(0, 0, 0.14), face.rotateY(Math.PI).translate(0, 0, -0.14), ring]);
}

export { boostIcon };
