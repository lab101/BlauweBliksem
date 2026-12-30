import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const shade = new THREE.Color();
const up = new THREE.Vector3(0, 1, 0);

// Repeatable noise, so the fur looks the same every time
const noise = (i) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

function tint(geometry, hex) {
  shade.set(hex);
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  part.deleteAttribute('uv');
  const values = new Float32Array(part.attributes.position.count * 3);
  for (let i = 0; i < values.length; i += 3) shade.toArray(values, i);
  part.setAttribute('color', new THREE.BufferAttribute(values, 3));
  return part;
}

// A fluffy ellipsoid: a dark core covered in tufts that hang down a little and are lit like the surface below them
function fluff([cx, cy, cz], [rx, ry, rz], { density = 5, length = 0.75, color }) {
  const core = tint(new THREE.SphereGeometry(1, 24, 18), 0xffffff);
  const { position: point, color: paint } = core.attributes;
  for (let i = 0; i < point.count; i++) {
    shade.set(color(point.getX(i), point.getY(i), point.getZ(i))).multiplyScalar(0.7).toArray(paint.array, i * 3);
  }
  core.scale(rx, ry, rz);
  const area = 4 * Math.PI * ((rx * ry) ** 1.6 / 3 + (rx * rz) ** 1.6 / 3 + (ry * rz) ** 1.6 / 3) ** (1 / 1.6);
  const count = Math.round(area * density * 2.4);
  const positions = [], normals = [], colors = [];
  const at = new THREE.Vector3(), normal = new THREE.Vector3(), lean = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), corner = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * (i + 0.5) / count, ring = Math.sqrt(1 - y * y), angle = i * 2.399963;
    const ux = Math.cos(angle) * ring, uz = Math.sin(angle) * ring;
    at.set(ux * rx, y * ry, uz * rz);
    normal.set(ux / rx, y / ry, uz / rz).normalize();
    lean.set(noise(i) - 0.5, noise(i + 0.3) * -0.9, noise(i + 0.6) - 0.5).multiplyScalar(0.8).add(normal).normalize();
    a.crossVectors(normal, Math.abs(normal.y) > 0.9 ? lean.set(1, 0, 0).add(normal).normalize() : up).normalize();
    b.crossVectors(normal, a);
    const tall = length * (0.7 + noise(i + 0.9) * 0.7), wide = length * 0.24;
    const tip = corner.copy(at).addScaledVector(lean, tall).toArray();
    const base = [0, 1, 2].map((k) => {
      const t = k * Math.PI * 2 / 3 + noise(i) * 6;
      return corner.copy(at).addScaledVector(a, Math.cos(t) * wide).addScaledVector(b, Math.sin(t) * wide).toArray();
    });
    shade.set(color(ux, y, uz)).multiplyScalar(0.82 + noise(i + 0.2) * 0.36);
    const root = [shade.r * 0.7, shade.g * 0.7, shade.b * 0.76], end = shade.toArray();
    for (let k = 0; k < 3; k++) {
      positions.push(...base[k], ...base[(k + 1) % 3], ...tip);
      colors.push(...root, ...root, ...end);
      for (let n = 0; n < 3; n++) normals.push(normal.x, normal.y, normal.z);
    }
  }
  const tufts = new THREE.BufferGeometry();
  tufts.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tufts.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  tufts.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return [core, tufts].map((g) => g.translate(cx, cy, cz));
}

const ball = (hex, [x, y, z], [rx, ry, rz]) => tint(new THREE.SphereGeometry(1, 18, 14).scale(rx, ry, rz).translate(x, y, z), hex);

// A lightning bolt facing +z
function bolt(size, x, y, z, tilt = 0, hex = 0xffe45c) {
  const outline = [[2.2, 10.2], [-7.4, -1.4], [-1.4, -1.4], [-3.2, -10.2], [7.4, 2.4], [0.8, 2.4]];
  const shape = new THREE.Shape(outline.map(([px, py]) => new THREE.Vector2(px * size / 20, py * size / 20)));
  return tint(new THREE.ExtrudeGeometry(shape, { depth: size / 4, bevelThickness: size / 30, bevelSize: size / 36, bevelSegments: 2 }).rotateX(tilt).translate(x, y, z), hex);
}

// Adds a pivot to `parent`, carrying the merged parts if there are any
function createJoints() {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  return (parent, [x, y, z], parts) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    if (parts) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.castShadow = mesh.receiveShadow = true;
      pivot.add(mesh);
    }
    parent.add(pivot);
    return pivot;
  };
}

export { ball, bolt, createJoints, fluff, noise, tint };
