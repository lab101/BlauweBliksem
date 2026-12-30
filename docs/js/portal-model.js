import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, attribute, float, fract, mix, mx_noise_float, positionGeometry, smoothstep, step, time, vec3 } from 'three/tsl';

const HALF = 5.4, HEIGHT = 8; // of the opening
// The opening, from the foot of one post over the top to the other
const OUTLINE = [[-HALF, 0], [-HALF, 5], [-3, HEIGHT], [3, HEIGHT], [HALF, 5], [HALF, 0]];
const LAMPS = 12;
const BOLT = [[2.2, 10.2], [-7.4, -1.4], [-1.4, -1.4], [-3.2, -10.2], [7.4, 2.4], [0.8, 2.4]];

const shade = new THREE.Color();

function part(geometry, hex, lamp = -1) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const { count } = g.attributes.position;
  shade.set(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('lamp', new THREE.BufferAttribute(new Float32Array(count).fill(lamp), 1));
  return g;
}

// An angular steel gate with a big lightning bolt on top. A strip of lamps climbs both posts.
function frameGeometry() {
  const parts = [];
  OUTLINE.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = OUTLINE[i];
    const length = Math.hypot(bx - ax, by - ay), angle = Math.atan2(by - ay, bx - ax);
    const place = (g, out) => g.translate(length / 2, out, 0).rotateZ(angle).translate(ax, ay, 0);
    parts.push(part(place(new THREE.BoxGeometry(length + 0.7, 1.1, 1.3), 0.55), 0x25396b));
    parts.push(part(place(new THREE.BoxGeometry(length + 0.2, 0.22, 1.7), 0.1), 0xaab6c8));
    parts.push(part(place(new THREE.BoxGeometry(length + 0.9, 0.22, 1.5), 1.1), 0xaab6c8));
  });
  for (let i = 0; i < LAMPS; i++) {
    const t = (i + 0.5) / LAMPS;
    for (const side of [-1, 1]) {
      for (const face of [-1, 1]) parts.push(part(new THREE.BoxGeometry(0.5, 0.3, 0.1).translate(side * (HALF + 0.58), 0.5 + t * 4.4, face * 0.68), 0x0b1222, i));
    }
  }
  const bolt = new THREE.Shape(BOLT.map(([x, y]) => new THREE.Vector2(x * 0.17, y * 0.17)));
  parts.push(part(new THREE.ExtrudeGeometry(bolt, { depth: 0.6, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 }).translate(0, HEIGHT + 2.4, -0.3), 0xffc52e));
  for (const side of [-1, 1]) parts.push(part(new THREE.BoxGeometry(2.1, 1, 2.6).translate(side * (HALF + 0.6), 0.3, 0), 0x39435c));
  return mergeGeometries(parts);
}

// open: 0 to 1, how far the shutter is up; left: 0 to 1, the time it stays open, or how far it has charged
function frameMaterial({ open, left }) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 });
  const lamp = attribute('lamp', 'float');
  const lit = step(-0.5, lamp).mul(step(lamp.add(0.5), left.mul(LAMPS)));
  material.emissiveNode = mix(vec3(0.7, 0.24, 0.03), vec3(0.25, 0.75, 1).mul(3), open).mul(lit);
  return material;
}

function gateGeometry() {
  return new THREE.ShapeGeometry(new THREE.Shape(OUTLINE.map(([x, y]) => new THREE.Vector2(x, y))));
}

// A roller shutter with a hazard stripe, and behind it bolts of lightning running from top to bottom
function gateMaterial({ open }) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
  const { x, y } = positionGeometry;
  const lower = open.mul(HEIGHT * 1.05); // the shutter's bottom edge
  const up = y.sub(lower);

  const slat = fract(up.mul(1.7));
  const steel = vec3(0.12, 0.15, 0.21).mul(slat.mul(0.9).add(0.4)).mul(smoothstep(0, 0.12, slat).mul(0.75).add(0.25));
  const stripes = mix(vec3(0.02, 0.02, 0.025), vec3(0.95, 0.6, 0.04), step(0.5, fract(x.add(y).mul(0.62))));
  const shutter = mix(steel, stripes, step(up, 0.95));

  let bolts = float(0);
  for (let i = 0; i < 6; i++) {
    const clock = time.mul(1.3 + i * 0.17).add(i * 11);
    const wander = mx_noise_float(vec3(clock.mul(0.35), i * 5.1, 0)).mul(2.2);
    const jag = mx_noise_float(vec3(y.mul(0.55), clock, i * 3.7)).mul(1.5).add(mx_noise_float(vec3(y.mul(2.4), clock.mul(2.2), i * 8.3)).mul(0.4));
    const off = abs(x.sub((i - 2.5) * 1.85).sub(wander).sub(jag));
    const pulse = mx_noise_float(vec3(clock.mul(4), i * 2.3, 9)).mul(0.9).add(0.75).max(0.1);
    bolts = bolts.add(float(0.05).div(off.add(0.03)).pow(1.3).mul(pulse));
  }
  const storm = vec3(0.01, 0.015, 0.09).add(vec3(0.03, 0.08, 0.4).mul(smoothstep(0, HEIGHT, y))).add(vec3(0.22, 0.5, 1).mul(bolts));

  const gone = step(up, 0);
  material.colorNode = mix(shutter, vec3(0, 0, 0), gone);
  material.emissiveNode = storm.mul(gone).mul(1.6);
  return material;
}

export { HALF, HEIGHT, frameGeometry, frameMaterial, gateGeometry, gateMaterial };
