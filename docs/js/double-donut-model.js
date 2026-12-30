import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RING = 0.36, TUBE = 0.21, APART = 0.45;
const DOUGH = 0xc98a4b, SPRINKLES = [0xffffff, 0x4fc3f7, 0xffeb3b, 0x81c784];
const shade = new THREE.Color();

function paint(geometry, hex) {
  shade.set(hex);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// An upright donut glazed on both faces
function donut(glaze, seed) {
  const parts = [paint(new THREE.TorusGeometry(RING, TUBE, 14, 32), DOUGH)];
  for (const face of [-1, 1]) {
    parts.push(paint(new THREE.TorusGeometry(RING, TUBE * 1.05, 12, 32).scale(1, 1, 0.8).translate(0, 0, face * TUBE * 0.32), glaze));
    for (let i = 0; i < 18; i++) {
      const angle = i * 2.4 + seed, across = Math.sin(i * 5.3 + seed) * 0.7;
      const reach = RING + TUBE * across, out = TUBE * (0.34 + 0.84 * Math.sqrt(1 - across * across));
      parts.push(paint(new THREE.BoxGeometry(0.035, 0.12, 0.035).rotateZ(i * 1.7).translate(Math.cos(angle) * reach, Math.sin(angle) * reach, face * out), SPRINKLES[i % SPRINKLES.length]));
    }
  }
  return mergeGeometries(parts);
}

// Two donuts side by side, one a little in front of the other
function doubleDonutGeometry() {
  return mergeGeometries([donut(0xff5fae, 0).translate(-APART, 0.16, 0.13), donut(0x7a3d1f, 1).translate(APART, -0.16, -0.13)]).scale(1.1, 1.1, 1.1);
}

export { doubleDonutGeometry };
