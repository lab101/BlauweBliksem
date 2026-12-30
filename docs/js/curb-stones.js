import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, clamp, cross, dFdx, dFdy, float, mix, normalGeometry, normalize, positionGeometry, positionView, positionWorld, sin, smoothstep, step, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import { prand } from './random.js';
import { cityUniforms, tableNoise } from './tsl-materials.js';

// The granite stones along the sidewalks, one by one: rounded edges, a few sunk or askew, a few with a piece broken
// off. Only near the camera; further off the plain curb under them does.
const LONG = 1.5, SEEN = 85, MOVED = 12, ROOM = 2600, CELL = 64; // m, m, m, stones, m
const INSET = 0.15; // m: how far the plain curb stays behind the stones' face
const TOP = 0.185;

// Across the stone from its foot over the rounded edge to the slab: [inward, height]
const PROFILE = [[0, 0], [0, 0.125], [0.006, 0.152], [0.022, 0.173], [0.05, TOP], [0.12, TOP], [0.27, TOP]];
const FACING = [[-1, 0], [-1, 0.05], [-0.9, 0.44], [-0.5, 0.87], [-0.08, 1], [0, 1], [0, 1]];
const STEPS = 14;

function stoneGeometry() {
  const position = [], normal = [], index = [], n = PROFILE.length;
  for (let i = 0; i <= STEPS; i++) PROFILE.forEach(([inward, y], k) => {
    position.push(inward, y, i / STEPS - 0.5);
    normal.push(...FACING[k], 0);
  });
  for (let i = 0; i < STEPS; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  shape.setIndex(index);
  return shape;
}

function stoneMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ metalness: 0.04, side: THREE.DoubleSide });
  // foot: x, z, and the direction inward. stone: length, sunk (m), tilt, where it is broken (-1..1, or 9 for whole)
  const foot = attribute('foot', 'vec4'), stone = attribute('stone', 'vec4'), g = positionGeometry, along = g.z.mul(stone.x);
  const edge = smoothstep(0.1, 0.16, g.y).mul(smoothstep(0.2, 0.05, g.x));
  // Close to its ends a stone is a little rounder, and the whole edge is slightly uneven
  const world = foot.xy.add(vec2(foot.w.negate(), foot.z).mul(along)), uneven = sin(world.x.add(world.y).mul(9)).mul(sin(world.x.sub(world.y).mul(5.3))).mul(0.004);
  const ends = smoothstep(0.44, 0.5, abs(g.z)).mul(0.012), far = abs(along.sub(stone.w.mul(0.5))), jag = sin(along.mul(31).add(foot.x)).mul(0.05);
  const bite = smoothstep(0.36, 0.16, far.add(jag)).mul(step(stone.w, 5)), broken = bite.mul(edge);
  const inward = g.x.add(edge.mul(ends.add(uneven.add(0.004)))).add(broken.mul(0.1)).add(stone.y.mul(0.18));
  const height = g.y.sub(edge.mul(ends)).sub(broken.mul(0.055)).sub(step(0.05, g.y).mul(stone.y)).add(stone.z.mul(g.z).mul(step(0.05, g.y)));
  material.positionNode = vec3(world.x.add(foot.z.mul(inward)), height, world.y.add(foot.w.mul(inward)));

  const chipped = varying(broken), end = varying(along.abs().sub(stone.x.mul(0.5))), low = varying(g.y), tone = varying(sin(foot.x.mul(12.9).add(foot.y.mul(7.7))).mul(0.5).add(0.5)), worn = varying(edge);
  const grain = tableNoise(positionWorld.xz.mul(5).add(positionWorld.y.mul(3))), blotch = tableNoise(positionWorld.xz.mul(0.7));
  material.colorNode = Fn(() => {
    const granite = mix(vec3(0.072, 0.072, 0.061), vec3(0.128, 0.127, 0.108), clamp(tone.mul(0.55).add(blotch.x.mul(0.45)), 0, 1)).mul(grain.x.mul(0.35).add(0.83)).toVar();
    granite.assign(mix(granite, granite.mul(1.22), worn.mul(0.6)));
    granite.assign(mix(granite, vec3(0.2, 0.195, 0.175).mul(grain.y.mul(0.5).add(0.72)), smoothstep(0.25, 0.7, chipped).mul(0.75)));
    // Tyre marks and dirt low on the face, and dirt in the joints
    granite.mulAssign(mix(0.55, 1, smoothstep(0, 0.13, low)));
    return granite.mul(smoothstep(-0.007, -0.016, end).mul(0.65).add(0.35)).mul(mix(1, 0.78, smoothstep(0.2, 0.8, cityUniforms.uRoadWetness)));
  })();
  material.roughnessNode = mix(float(0.74), 0.55, smoothstep(0.2, 0.8, cityUniforms.uRoadWetness)).add(grain.z.sub(0.5).mul(0.2));
  // Smooth over the rounded edge, rough where a piece broke off
  const face = normalize(cross(dFdx(positionView), dFdy(positionView))), n = normalGeometry;
  const smooth = transformNormalToView(varying(vec3(foot.z.mul(n.x), n.y, foot.w.mul(n.x)))).normalize();
  material.normalNode = mix(smooth, face.mul(step(0, face.z).mul(2).sub(1)), smoothstep(0.1, 0.4, chipped)).normalize();
  return material;
}

// outlines: [[{ x, z }]] of the sidewalks. Returns { mesh, update(eye) }
function createCurbStones(outlines) {
  const edges = [], cells = new Map(), key = (x, z) => x * 100003 + z;
  for (const outline of outlines) {
    const area = outline.reduce((sum, a, i) => { const b = outline[(i + 1) % outline.length]; return sum + a.x * b.z - b.x * a.z; }, 0), way = area > 0 ? 1 : -1;
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length], length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 0.4) return;
      const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length, edge = { a, dx, dz, length, nx: -dz * way, nz: dx * way, id: edges.length };
      edges.push(edge);
      let last = null;
      for (let s = 0; s <= length + CELL / 4; s += CELL / 4) {
        const at = Math.min(s, length), k = key(Math.floor((a.x + dx * at) / CELL), Math.floor((a.z + dz * at) / CELL));
        if (k === last) continue;
        last = k;
        if (cells.has(k)) cells.get(k).add(edge); else cells.set(k, new Set([edge]));
      }
    });
  }
  const geometry = stoneGeometry();
  const own = (name) => {
    const data = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, data);
    return data;
  };
  const foot = own('foot'), stone = own('stone');
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, stoneMaterial());
  mesh.name = 'CurbStones';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  let lastX = Infinity, lastZ = Infinity;
  function update({ x, z }) {
    if (Math.hypot(x - lastX, z - lastZ) < MOVED) return;
    lastX = x;
    lastZ = z;
    const reach = SEEN + MOVED, near = new Set();
    for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
      for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) for (const edge of cells.get(key(cx, cz)) || []) near.add(edge);
    }
    let n = 0;
    for (const { a, dx, dz, length, nx, nz, id } of near) {
      const middle = (x - a.x) * dx + (z - a.z) * dz, off = (x - a.x) * nx + (z - a.z) * nz, half = reach * reach - off * off;
      if (half <= 0) continue;
      const many = Math.max(1, Math.round(length / LONG)), long = length / many, side = Math.sqrt(half);
      const to = Math.min(many, Math.ceil((middle + side) / long));
      for (let k = Math.max(0, Math.floor((middle - side) / long)); k < to && n < ROOM; k++, n++) {
        const s = (k + 0.5) * long, dice = prand(id, k, 1), rough = prand(Math.floor((a.x + dx * s) / 22), Math.floor((a.z + dz * s) / 22), 2); // some stretches are older
        const sunk = dice < 0.05 + rough * 0.1 ? 0.015 + prand(id, k, 3) * 0.035 : prand(id, k, 3) * 0.004;
        const bitten = prand(id, k, 5) < 0.05 + rough * rough * 0.25;
        foot.setXYZW(n, a.x + dx * s, a.z + dz * s, nx, nz);
        stone.setXYZW(n, long, sunk, (prand(id, k, 4) - 0.5) * (sunk > 0.01 ? 0.03 : 0.006), bitten ? (prand(id, k, 6) - 0.5) * 1.9 * long * 0.5 : 9);
      }
    }
    geometry.instanceCount = n;
    for (const data of [foot, stone]) {
      data.clearUpdateRanges();
      data.addUpdateRange(0, n * 4);
      data.needsUpdate = true;
    }
  }
  return { mesh, update };
}

export { createCurbStones, INSET };
