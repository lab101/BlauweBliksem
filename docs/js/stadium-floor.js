import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, fract, mix, normalWorldGeometry, positionView, positionWorld, smoothstep, varying, vec3 } from 'three/tsl';
import { COLUMNS, FLOOR, GATE, HALF_X, HALF_Z, PLACE, ROWS, SIDEWALK, STANDS, X, Z, dirt, outside } from './stadium-layout.js';
import { bumpNormal, tableNoise, tableNoiseFine } from './tsl-materials.js';

const CELL = 1.6; // m under the stands to which the dirt goes on
const LUMPS = 2600;

// 1 in the tracks that wind along the floor, two wheels wide
const ruts = (xz, wide, mid) => {
  const across = xz.y.add(wide.y.sub(0.5).mul(16)).add(xz.x.mul(0.07).sin().mul(3)), lane = abs(fract(across.div(7.5)).sub(0.5)).mul(7.5);
  return smoothstep(0.5, 0.2, abs(lane.sub(1.25)).add(mid.x.mul(0.12))).mul(smoothstep(0.38, 0.56, mid.z));
};

// How the dirt lies, in metres: clods, crumbs, and the ruts of the wheels with their treads
const relief = Fn(([xz]) => {
  const wide = tableNoise(xz.mul(0.055)), mid = tableNoise(xz.mul(0.33).add(wide.xy.mul(2)));
  const clods = tableNoiseFine(xz.mul(2.1).add(mid.xy)), crumbs = tableNoiseFine(xz.mul(6.7)), grains = tableNoiseFine(xz.mul(19));
  const rut = ruts(xz, wide, mid), tread = xz.x.add(xz.y.mul(0.35)).mul(9).sin().mul(0.5).add(0.5);
  return clods.x.sub(0.35).max(0).mul(0.16).add(crumbs.y.sub(0.3).max(0).mul(0.055)).add(grains.z.mul(0.012))
    .mul(rut.mul(0.75).oneMinus()).sub(rut.mul(0.07)).add(rut.mul(tread).mul(0.022));
});

function dirtMaterial() {
  const material = new THREE.MeshStandardNodeMaterial(), steep = normalWorldGeometry.y.oneMinus(), rise = varying(attribute('rise', 'float'));
  const { xz } = positionWorld, wide = tableNoise(xz.mul(0.055)), mid = tableNoise(xz.mul(0.33).add(wide.xy.mul(2)));
  const damp = smoothstep(0.52, 0.7, tableNoise(xz.mul(0.09).add(7)).x.mul(0.7).add(mid.y.mul(0.3))).mul(smoothstep(0.9, 0.2, rise));
  material.colorNode = Fn(() => {
    const small = tableNoise(xz.mul(1.7)), fine = tableNoise(xz.mul(7.3)), rut = ruts(xz, wide, mid), high = relief(xz);
    const earth = mix(vec3(0.115, 0.06, 0.031), vec3(0.27, 0.165, 0.092), wide.x.mul(0.35).add(mid.x.mul(0.4)).add(small.x.mul(0.25))).toVar();
    earth.assign(mix(earth, vec3(0.36, 0.245, 0.15), smoothstep(0.6, 0.8, mid.z.mul(0.6).add(small.z.mul(0.4))).mul(0.45)));
    // Packed darker on the ramps, dry on their tops
    earth.mulAssign(mix(1, 0.76, smoothstep(0.02, 0.12, steep)));
    earth.assign(mix(earth, vec3(0.37, 0.265, 0.165), smoothstep(1.6, 3.4, rise).mul(0.4)));
    earth.mulAssign(mix(1, 0.62, rut));
    earth.mulAssign(mix(1, 0.48, damp));
    // Dark between the clods
    earth.mulAssign(smoothstep(-0.03, 0.09, high).mul(0.55).add(0.62));
    return earth.mul(mix(0.78, 1.2, fine.x));
  })();
  const away = positionView.z.negate();
  material.normalNode = bumpNormal(relief(xz).mul(smoothstep(75, 18, away)).mul(1.15));
  material.roughnessNode = mix(0.97, 0.5, damp);
  return material;
}

const dice = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };

// Loose lumps, most of them along the walls and beside the ramps
function lumps() {
  const shape = new THREE.IcosahedronGeometry(1, 1), at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), k = 0.86 + 0.22 * Math.sin(x * 5.1 + 1) * Math.cos(y * 4.3 + z * 5.7);
    at.setXYZ(i, x * k, y * k * 0.72, z * k);
  }
  shape.computeVertexNormals();
  const places = [], pose = new THREE.Object3D();
  for (let n = 0; places.length < LUMPS && n < LUMPS * 30; n++) {
    const u = (dice(n) * 2 - 1) * HALF_X, v = (dice(n + 0.37) * 2 - 1) * HALF_Z, out = outside(u, v);
    if (out > -0.4 || (Math.abs(v) < GATE && Math.abs(u) > HALF_X - 12)) continue;
    const beside = PLACE.jumps.some(([x, z, turned, , ramp, gap, half]) => Math.abs((turned ? v - z : u - x)) < gap / 2 + ramp && Math.abs(Math.abs(turned ? u - x : v - z) - half - 1.6) < 1.4);
    if (dice(n + 0.71) > (beside ? 0.9 : Math.max(0.05, 1 + out / 5))) continue;
    places.push([u, v, 0.05 + dice(n + 0.13) ** 4 * (beside || out > -4 ? 0.3 : 0.12), n]);
  }
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshStandardNodeMaterial({ roughness: 1 }), places.length), tint = new THREE.Color();
  places.forEach(([u, v, size, n], i) => {
    pose.position.set(X + u, FLOOR + dirt(u, v) + size * 0.3, Z + v);
    pose.rotation.set(dice(n + 2) * 6, dice(n + 3) * 6, dice(n + 4) * 6);
    pose.scale.setScalar(size);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, tint.setRGB(0.2, 0.12, 0.066).multiplyScalar(0.65 + dice(n + 5) * 0.8));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function createFloor() {
  const position = [], rise = [], index = [], on = (i, j) => outside(i - HALF_X, j - HALF_Z) < CELL;
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLUMNS; i++) {
    const y = dirt(i - HALF_X, j - HALF_Z);
    position.push(X + i - HALF_X, FLOOR + y, Z + j - HALF_Z);
    rise.push(y);
  }
  for (let j = 0; j + 1 < ROWS; j++) for (let i = 0; i + 1 < COLUMNS; i++) {
    if (![[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].some(([a, b]) => on(a, b))) continue;
    const k = j * COLUMNS + i;
    index.push(k, k + COLUMNS, k + 1, k + 1, k + COLUMNS, k + COLUMNS + 1);
  }
  // Out through the gates
  for (const end of [-1, 1]) {
    const from = position.length / 3;
    for (const [d, y] of [[-0.2, FLOOR], [STANDS + 9, SIDEWALK + 0.015]]) for (const side of [-1, 1]) {
      position.push(X + end * (HALF_X + d), y, Z + side * end * GATE);
      rise.push(0);
    }
    index.push(from, from + 1, from + 2, from + 2, from + 1, from + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('rise', new THREE.Float32BufferAttribute(rise, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, dirtMaterial());
  mesh.receiveShadow = mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh, lumps());
  return group;
}

export { createFloor };
