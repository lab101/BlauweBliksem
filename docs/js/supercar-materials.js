import * as THREE from 'three/webgpu';
import { abs, clamp, dot, float, floor, fract, fwidth, length, max, mix, normalGeometry, positionGeometry, select, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { createSportsCarMaterials } from './sports-car-materials.js';
import { createSupercarPaint } from './supercar-paint.js';
import { TAIL } from './supercar-lines.js';

const HEX = 0.024, TOW = 0.011; // m: width of a honeycomb's cell, and of a strand of carbon

// Where a point is on the face it belongs to
function onFace() {
  const p = positionGeometry, n = abs(normalGeometry);
  return select(n.y.greaterThan(0.6), p.xz, select(n.x.greaterThan(0.6), p.zy, p.xy));
}

// Honeycomb of thin metal with darkness behind it
function honeycomb() {
  const size = vec2(1, Math.sqrt(3)), p = onFace().div(HEX), cell = (q) => fract(q.div(size)).sub(0.5).mul(size);
  const a = cell(p), b = cell(p.sub(size.mul(0.5))), g = select(dot(a, a).lessThan(dot(b, b)), a, b), q = abs(g);
  const edge = float(0.5).sub(max(q.x, dot(q, vec2(0.5, Math.sqrt(3) / 2)))), soft = length(fwidth(p));
  const wire = smoothstep(soft.mul(0.5).add(0.09), float(0.075).sub(soft.mul(0.3)), edge), wall = smoothstep(0.3, 0.08, edge).mul(smoothstep(-0.2, 0.4, g.y.negate()));
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0.5 });
  material.colorNode = mix(vec3(0.0015).add(wall.mul(0.022)), vec3(0.034, 0.035, 0.038), mix(wire, 0.24, smoothstep(0.35, 0.9, soft)));
  return material;
}

// Twill of carbon under a clear lacquer
function twill() {
  const p = onFace().div(TOW), soft = length(fwidth(p)), strand = step(0.5, fract(floor(p.x).add(floor(p.y)).div(4)));
  const round = mix(abs(fract(p.y).sub(0.5)), abs(fract(p.x).sub(0.5)), strand);
  const shade = mix(0.006, 0.026, strand).mul(float(1.2).sub(round)), material = new THREE.MeshPhysicalNodeMaterial({ metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  material.colorNode = vec3(mix(shade, 0.013, smoothstep(0.4, 1.1, soft)));
  material.roughnessNode = mix(0.42, 0.55, strand);
  return material;
}

// Steel that turned gold and blue from the heat, most at the tip
function heated() {
  const near = clamp(positionGeometry.z.sub(TAIL - 0.105).div(0.1), 0, 1), material = new THREE.MeshStandardNodeMaterial({ roughness: 0.24, metalness: 1, side: THREE.DoubleSide });
  material.colorNode = mix(mix(vec3(0.16, 0.2, 0.42), vec3(0.42, 0.2, 0.3), smoothstep(0, 0.2, near)), mix(vec3(0.62, 0.42, 0.2), vec3(0.55, 0.54, 0.52), smoothstep(0.45, 0.85, near)), smoothstep(0.15, 0.45, near));
  return material;
}

function createSupercarMaterials() {
  const { carState, materials } = createSportsCarMaterials(createSupercarPaint());
  return {
    carState,
    materials: {
      ...materials,
      mesh: honeycomb(),
      weave: twill(),
      titan: heated(),
      lens: new THREE.MeshPhysicalNodeMaterial({ color: 0x140304, roughness: 0.06, clearcoat: 1 }),
      louvre: new THREE.MeshPhysicalNodeMaterial({ color: 0x050607, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.8 }),
      reflector: new THREE.MeshStandardNodeMaterial({ color: 0x8c0a08, roughness: 0.18 }),
      cover: new THREE.MeshStandardNodeMaterial({ color: 0xb4460f, roughness: 0.38, metalness: 0.2 })
    }
  };
}

export { createSupercarMaterials };
