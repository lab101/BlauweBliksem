import * as THREE from 'three/webgpu';
import { Model, meshOf } from './track-model.js';
import { hash } from './track-noise.js';
import { wrap } from './track-path.js';

const PIECE = 48; // points of the path in a mesh
const RUBBER = { rough: 0.92, wear: 0.5 }, STEEL = { rough: 0.5, metal: 0.75, wear: 0.4 }, CONCRETE = { rough: 0.92, wear: 0.6, pattern: 'concrete' };
const RAIL = [[0.05, 0.42], [0.0, 0.47], [0.075, 0.535], [0.0, 0.6], [0.075, 0.665], [0.0, 0.73], [0.05, 0.78]]; // towards the road, up

// What stands along both edges of the circuit: steel rails, concrete in front of the stands and the pits, tyres where
// cars fly off. Every bit of it stops a car
function createBarriers(ground, material) {
  const { path, sides, map: { pit, start } } = ground, { points, count } = path, group = new THREE.Group(), colliders = [];
  const every = 2, across = (p, off) => [p.x + p.tz * off, p.z - p.tx * off];
  for (const { side, fence, width } of sides) {
    const kind = points.map((p, i) => {
      const onStraight = Math.abs(p.z - start.z) < 4 && p.tx > 0.99;
      if (onStraight && side > 0 && Math.abs(p.x - pit.building.x) < pit.building.long / 2 + 1) return 'none';
      if (onStraight && p.x > -330 && p.x < 330) return 'wall';
      let outside = 0;
      for (let k = -4; k <= 14; k += 2) outside = Math.max(outside, -points[wrap(i - k, count)].bend * side);
      return outside > 1 / 135 ? 'tyres' : 'rail';
    });
    const place = (i) => { const n = wrap(i, count), p = points[n], [x, z] = across(p, fence[n] * side); return { x, z, y: ground.height(x, z), i: n }; };
    for (let from = 0; from < count; from += PIECE) {
      const m = new Model();
      for (let i = from; i < Math.min(count, from + PIECE); i += every) {
        const a = place(i), b = place(Math.min(i + every, i + every >= count ? count : i + every)), what = kind[i], long = Math.hypot(b.x - a.x, b.z - a.z), turn = Math.atan2(b.x - a.x, b.z - a.z);
        const cs = Math.cos(turn), sn = Math.sin(turn), deep = what === 'tyres' ? 0.75 : 0.3, back = what === 'tyres' ? 0.1 : 0;
        // The stop itself, a little thicker than it looks so that nothing gets through
        const hx = deep / 2 + 0.6, hz = long / 2 + 0.25, cx = (a.x + b.x) / 2 + cs * side * (0.6 + back), cz = (a.z + b.z) / 2 - sn * side * (0.6 + back), ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
        colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: -50, maxY: a.y + 9, obb: { cx, cz, hx, hz, cs, sn }, barrier: what });
        if (what === 'none') continue;
        const slope = -Math.atan2(b.y - a.y, long), to = -side; // local x that points to the road
        m.at(a.x, a.y, a.z, () => {
          if (what === 'wall') {
            m.paint(0xb9b2a4, CONCRETE);
            // Wide foot, narrow top
            for (const s of [-1, 1]) {
              m.face([s * 0.34, -0.2, s > 0 ? long : 0], [0, 0, -s * long], [0, 0.32, 0]);
              m.face([s * 0.34, 0.12, s > 0 ? long : 0], [0, 0, -s * long], [-s * 0.18, 0.24, 0]);
              m.face([s * 0.16, 0.36, s > 0 ? long : 0], [0, 0, -s * long], [-s * 0.05, 0.6, 0]);
            }
            m.face([-0.11, 0.96, long], [0.22, 0, 0], [0, 0, -long]);
            m.paint(i % 8 < 4 ? 0x1c4fae : 0xeae4d6, { rough: 0.7, wear: 0.6 }).face([to * 0.131, 0.7, to > 0 ? long : 0], [0, 0, -to * long], [-to * 0.018, 0.22, 0]);
            // Posts with cables that keep parts away from the stands
            m.paint(0x8d9196, STEEL).beam([0, 0.9, 0.1], [0, 3.5, 0.1], 0.07).beam([0, 3.5, 0.1], [to * 0.55, 4.05, 0.1], 0.06);
            for (const y of [1.3, 1.75, 2.2, 2.65, 3.1, 3.5]) m.pipe([0, y, 0.1], [0, y, long + 0.1], 0.011, { sides: 3 });
            for (const z of [long * 0.33, long * 0.67]) m.pipe([0, 0.95, z], [0, 3.5, z], 0.007, { sides: 3 });
            return;
          }
          const behind = what === 'tyres' ? -to * 0.55 : 0;
          m.paint(0xa9adb0, STEEL);
          for (const [z, up] of [[0, 0], [long / 2, 0]]) m.box(behind - to * 0.14, -0.5 + up, z, 0.1, 1.24, 0.14, { open: 'b' }).box(behind - to * 0.05, 0.5, z, 0.09, 0.22, 0.1);
          for (let k = 0; k + 1 < RAIL.length; k++) {
            const [ox, oy] = RAIL[k], [ux, uy] = RAIL[k + 1];
            for (const s of [1, -1]) m.face([behind + to * ox, oy, s * to > 0 ? long + 0.04 : 0], [0, 0, -s * to * (long + 0.04)], [to * (ux - ox), uy - oy, 0], { fine: 4 });
          }
          if (what !== 'tyres') {
            if (i % 12 === 0) m.paint(0xd23a22, { rough: 0.4, wear: 0.2 }).box(behind + to * 0.09, 0.56, 0.2, 0.02, 0.08, 0.1);
            return;
          }
          // Two rows of stacked tyres, held together by painted belts
          for (let k = 0, n = Math.round(long / 0.66); k < n; k++) {
            const z = (k + 0.5) * long / n, row = Math.floor(i / 2) * 7 + k;
            for (let level = 0; level < 4; level++) {
              const pale = Math.floor(row / 6) % 3;
              m.paint(level === 3 || pale === 0 ? [0xb92c1f, 0xd9d3c6][Math.floor(row / 6) % 2] : 0x1b1a19, RUBBER);
              m.tyre((hash(row, level, 3) - 0.5) * 0.05 + to * 0.05, level * 0.235 - 0.03, z, 0.325, 0.235);
            }
          }
          if (i % 4 === 0) m.paint(0x2a2826, { rough: 0.8, wear: 0.4 }).box(to * 0.385, 0.5, long / 2, 0.02, 0.3, long, {});
        }, { ry: turn, rx: slope });
      }
      if (m.size) group.add(meshOf(`TrackBarrier${side > 0 ? 'L' : 'R'}-${from}`, m, material));
    }
  }
  // The wall between the pits and the track
  const wall = new Model(), y = ground.height(0, start.z - 10.2), from = pit.from + 62, to = pit.to - 62, z = start.z - 10.2;
  wall.paint(0xc2bbad, CONCRETE);
  for (let x = from; x < to; x += 4) wall.box(x + 2, y - 0.2, z, 3.97, 1.2, 0.3);
  wall.paint(0x1c4fae, { rough: 0.6, wear: 0.5 });
  for (let x = from; x < to; x += 8) wall.box(x + 2, y + 0.55, z, 3.97, 0.28, 0.33);
  wall.paint(0x8d9196, STEEL).beam([from, y + 1.45, z], [to, y + 1.45, z], 0.05);
  for (let x = from; x <= to; x += 2) wall.beam([x, y + 0.9, z], [x, y + 1.45, z], 0.04);
  for (const end of [from - 0.4, to + 0.4]) for (let k = 0; k < 3; k++) for (let level = 0; level < 4; level++) wall.paint(level % 2 ? 0xd9d3c6 : 0xb92c1f, RUBBER).tyre(end, y + level * 0.235, z + (k - 1) * 0.6, 0.325, 0.235);
  group.add(meshOf('TrackPitWall', wall, material));
  colliders.push({ minX: from - 0.8, maxX: to + 0.8, minZ: z - 0.25, maxZ: z + 0.25, minY: -50, maxY: y + 5, barrier: 'wall' });
  return { group, colliders };
}

export { createBarriers };
