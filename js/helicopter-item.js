import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BLUE = 0x1f6bff, YELLOW = 0xffd21f, GLASS = 0x9fdcff, DARK = 0x20242c;

function painted(geometry, hex) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry;
  const shade = new THREE.Color(hex), colors = new Float32Array(shape.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i);
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

// A toy helicopter, about 2 m long
function helicopterItem() {
  const parts = [
    painted(new THREE.SphereGeometry(0.44, 20, 14).scale(0.9, 0.9, 1.2), BLUE),
    painted(new THREE.SphereGeometry(0.36, 18, 12).scale(0.95, 0.85, 1.05).translate(0, 0.06, 0.24), GLASS),
    painted(new THREE.CylinderGeometry(0.06, 0.15, 0.95, 10).rotateX(-Math.PI / 2).translate(0, 0.08, -0.85), BLUE),
    painted(new THREE.BoxGeometry(0.06, 0.42, 0.22).translate(0, 0.24, -1.28), YELLOW),
    painted(new THREE.BoxGeometry(0.44, 0.05, 0.16).translate(0, 0.08, -1.18), YELLOW),
    painted(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 8).translate(0, 0.48, 0), DARK),
    painted(new THREE.SphereGeometry(0.09, 10, 8).translate(0, 0.6, 0), YELLOW)
  ];
  for (const turn of [0.5, 0.5 + Math.PI / 2]) parts.push(painted(new THREE.BoxGeometry(2, 0.03, 0.15).rotateY(turn).translate(0, 0.58, 0), YELLOW));
  for (const side of [-1, 1]) {
    parts.push(painted(new THREE.CapsuleGeometry(0.04, 0.95, 4, 8).rotateX(Math.PI / 2).translate(side * 0.34, -0.58, 0.05), DARK));
    for (const z of [-0.22, 0.28]) parts.push(painted(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6).rotateZ(side * 0.3).translate(side * 0.29, -0.45, z), DARK));
  }
  return mergeGeometries(parts);
}

export { helicopterItem };
