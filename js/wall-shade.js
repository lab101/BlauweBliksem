import * as THREE from 'three/webgpu';
import { attribute, float, smoothstep, sqrt } from 'three/tsl';
import { transparentEffectMRT } from './tsl-materials.js';

const GROUND = 0.234, REACH = 1.9, CELL = 500; // m
const FULL = 0.86; // darkest, right at the wall
const HEIGHT = 1.5; // m of the wall that takes this light away
const ROUND = Math.PI / 5;

// The soft shade on the pavement along the foot of every house, worked out once from their outlines
class WallShade {
  constructor() {
    this.cells = new Map();
  }

  // ring: the corners of a house, with its walls facing right of the way round (x, y = world x, z); open: whether
  // the wall from corner i stands free
  add(ring, open) {
    const n = ring.length, ways = ring.map((a, i) => {
      const b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return [-(b.y - a.y) / l, (b.x - a.x) / l];
    });
    ring.forEach((a, i) => {
      if (!open[i]) return;
      const b = ring[(i + 1) % n], [nx, nz] = ways[i], cell = this.at(a);
      this.quad(cell, a, b, nx, nz);
      // Round the corner to the next wall
      const next = (i + 1) % n, [mx, mz] = ways[next], turn = Math.atan2(nx * mz - nz * mx, nx * mx + nz * mz);
      if (!open[next] || !this.outward(a, b, ring[(i + 2) % n], nx, nz)) return;
      const steps = Math.max(1, Math.ceil(Math.abs(turn) / ROUND)), middle = this.point(cell, b.x, b.y, 0);
      let last = this.point(cell, b.x + nx * REACH, b.y + nz * REACH, 1);
      for (let s = 1; s <= steps; s++) {
        const t = turn * s / steps, c = Math.cos(t), k = Math.sin(t);
        const at = this.point(cell, b.x + (nx * c - nz * k) * REACH, b.y + (nx * k + nz * c) * REACH, 1);
        cell.index.push(middle, last, at);
        last = at;
      }
    });
  }

  // Whether the house turns away at b, which leaves a gap between the shade of both walls
  outward(a, b, c, nx, nz) {
    return (c.x - b.x) * nx + (c.y - b.y) * nz < -0.01;
  }

  at(p) {
    const key = Math.floor(p.x / CELL) + ',' + Math.floor(p.y / CELL);
    if (!this.cells.has(key)) this.cells.set(key, { position: [], away: [], index: [] });
    return this.cells.get(key);
  }

  point(cell, x, z, away) {
    cell.position.push(x, GROUND, z);
    cell.away.push(away);
    return cell.away.length - 1;
  }

  quad(cell, a, b, nx, nz) {
    const o = this.point(cell, a.x, a.y, 0);
    this.point(cell, b.x, b.y, 0);
    this.point(cell, a.x + nx * REACH, a.y + nz * REACH, 1);
    this.point(cell, b.x + nx * REACH, b.y + nz * REACH, 1);
    cell.index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }

  build() {
    const group = new THREE.Group(), material = new THREE.MeshBasicNodeMaterial({ color: 0x07080a, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    group.name = 'WallShade';
    const away = attribute('away', 'float').mul(REACH);
    // How much of the light a wall this high keeps from the ground at its foot
    const taken = float(1).sub(away.div(sqrt(away.mul(away).add(HEIGHT * HEIGHT))));
    material.opacityNode = taken.mul(smoothstep(REACH, REACH * 0.4, away)).mul(FULL);
    material.mrtNode = transparentEffectMRT;
    let first;
    for (const { position, away: far, index } of this.cells.values()) {
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      shape.setAttribute('away', new THREE.Float32BufferAttribute(far, 1));
      shape.setIndex(index);
      shape.computeBoundingSphere();
      const mesh = new THREE.Mesh(shape, material);
      mesh.name = 'WallShade';
      mesh.userData.cullDistance = 420;
      if (first) mesh.userData.sharesPipelineWith = first; else first = mesh;
      group.add(mesh);
    }
    this.cells.clear();
    return group;
  }
}

export { WallShade };
