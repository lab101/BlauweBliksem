import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const shade = new THREE.Color();

function part(geometry, colorAt) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = g.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 3) {
    const x = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
    const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
    const z = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    shade.set(colorAt(x, y, z));
    for (let k = 0; k < 3; k++) shade.toArray(colors, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

// A wrapped sweet lying along x: a striped ball between two twisted paper ends. White parts take the instance's colour.
function candyGeometry(size, detail = 1) {
  const swirl = (x, y, z) => (Math.sin(Math.atan2(y, z) * 4 + x / size * 5) > 0 ? 0xffffff : 0xfff3dc);
  const stripe = (x, y, z) => (Math.sin(Math.atan2(y, z) * 4 + x / size * 5) > 0 ? 0xffffff : 0x8a8a8a);
  const parts = [part(new THREE.SphereGeometry(size, 16 * detail, 10 * detail).scale(1.15, 1, 1), stripe)];
  for (const side of [-1, 1]) {
    const fan = new THREE.CylinderGeometry(size * 0.85, size * 0.16, size * 0.95, 12 * detail, 1, true);
    const { position } = fan.attributes;
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > 0) position.setY(i, position.getY(i) + Math.cos(i * Math.PI) * size * 0.14); // crimped edge
    }
    fan.computeVertexNormals();
    parts.push(part(fan.rotateZ(-side * Math.PI / 2).translate(side * size * 1.5, 0, 0), swirl));
  }
  return mergeGeometries(parts);
}

export { candyGeometry };
