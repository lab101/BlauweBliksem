import { TRACK } from './track-map.js';
import { TrackPath } from './track-path.js';
import { layers, mix, noise, smoothstep } from './track-noise.js';

const NEAR = 150; // m from the road within which the land follows it
const SHOULDER = 75; // m over which it lets go

// The desert as it lies without a road
function desert(x, z) {
  const wide = layers(x / 520, z / 520, 5, 3), dunes = layers(x / 130 + wide * 2, z / 95, 9, 3);
  const away = smoothstep(900, 2600, Math.hypot(x - 100, z + 100));
  return 3 + wide * 20 + dunes * 7 + away * (layers(x / 900, z / 900, 31, 3) * 60 - 14);
}

// The height of everything one drives on, and what it is made of
class TrackGround {
  constructor(map = TRACK, path = new TrackPath(map)) {
    Object.assign(this, { map, path });
    const { land } = map;
    this.columns = Math.round((land.maxX - land.minX) / land.cell) + 1;
    this.rows = Math.round((land.maxZ - land.minZ) / land.cell) + 1;
    this.sides = [this.edges(1), this.edges(-1)];
    this.follow();
    this.shape();
    this.query = {};
  }

  // Per point of the path: how far the asphalt goes from the middle, and where the barrier stands
  edges(side) {
    const { path, map, map: { halfWidth, pit, runOff, kerb, land } } = this, { points, count } = path;
    const width = new Float64Array(count), fence = new Float64Array(count), kerbs = new Float64Array(count), reach = Math.round(26 / path.step);
    points.forEach((p, i) => {
      const lane = side > 0 && p.tx > 0.99 && Math.abs(p.z - map.start.z) < 3 ? smoothstep(pit.from - 75, pit.from, p.x) * (1 - smoothstep(pit.to, pit.to + 75, p.x)) : 0;
      width[i] = halfWidth + lane * (pit.lane + 6);
      let outside = 0, inside = 0, most = 0;
      for (let k = -reach; k <= reach; k++) {
        const { bend } = points[(i + k + count) % count], share = Math.min(1, Math.abs(bend) * 130) * (1 - (Math.abs(k) / reach) ** 2 * 0.5);
        if (bend * side < 0) outside = Math.max(outside, share);
        else inside = Math.max(inside, share);
        most = Math.max(most, bend * side);
      }
      let off = width[i] + mix(mix(runOff.straight, runOff.inside, inside), runOff.bend, outside) * (1 - lane) + lane * 0.4;
      // Inside a tight bend there is less room
      if (most > 0) off = Math.min(off, 0.62 / most);
      fence[i] = off;
      // Kerbs along bends, and on the outside where cars come out of them
      const back = points[(i - Math.round(22 / path.step) + count) % count].bend, here = p.bend;
      const wanted = here * side > kerb.from || (back * -side > kerb.from * 1.15 && Math.abs(here) < Math.abs(back));
      kerbs[i] = wanted && lane === 0 ? 1 : 0;
    });
    const soft = Float64Array.from(kerbs, (_, i) => {
      let sum = 0;
      for (let k = -2; k <= 2; k++) sum += kerbs[(i + k + count) % count];
      return sum / 5;
    });
    const even = Float64Array.from(fence, (_, i) => {
      let sum = 0;
      for (let k = -6; k <= 6; k++) sum += fence[(i + k + count) % count];
      return sum / 13;
    });
    return { side, width, fence: even, kerbs: soft, land };
  }

  side(off) { return this.sides[off > 0 ? 0 : 1]; }

  value(list, near) {
    const f = near.s / this.path.step, i = Math.floor(f) % this.path.count, t = f - Math.floor(f);
    return list[i] + (list[(i + 1) % this.path.count] - list[i]) * t;
  }

  // For every spot near the road: how far it is and how high the road runs there
  follow() {
    const { map: { land }, columns, rows, path } = this, total = columns * rows, reach = Math.ceil(NEAR / land.cell);
    const least = new Float32Array(total).fill(NEAR), sum = new Float32Array(total), weight = new Float32Array(total);
    for (let i = 0; i < path.count; i += 2) {
      const p = path.points[i], ci = Math.round((p.x - land.minX) / land.cell), ck = Math.round((p.z - land.minZ) / land.cell);
      for (let k = Math.max(0, ck - reach); k <= Math.min(rows - 1, ck + reach); k++) {
        const dz = land.minZ + k * land.cell - p.z;
        for (let c = Math.max(0, ci - reach); c <= Math.min(columns - 1, ci + reach); c++) {
          const dx = land.minX + c * land.cell - p.x, d2 = dx * dx + dz * dz;
          if (d2 > NEAR * NEAR) continue;
          const at = k * columns + c, d = Math.sqrt(d2), w = 1 / (d2 * d2 + 40);
          if (d < least[at]) least[at] = d;
          sum[at] += p.y * w;
          weight[at] += w;
        }
      }
    }
    this.away = least;
    this.beside = sum.map((v, i) => (weight[i] ? v / weight[i] : 0));
  }

  // Flat places for what is built there
  pad(x, z) {
    const { pit, buildings } = this.map;
    const box = (minX, maxX, minZ, maxZ, soft) => (1 - smoothstep(0, soft, minX - x)) * (1 - smoothstep(0, soft, x - maxX)) * (1 - smoothstep(0, soft, minZ - z)) * (1 - smoothstep(0, soft, z - maxZ));
    let flat = box(pit.from - 40, pit.to + 40, 192, 300, 30);
    for (const { x: gx, z: gz, long } of buildings.grandstands) flat = Math.max(flat, box(gx - long / 2 - 6, gx + long / 2 + 6, gz - 45, gz + 24, 25));
    const { gasStation: g } = buildings;
    return Math.max(flat, box(g.x - 34, g.x + 34, g.z - 26, 300, 25));
  }

  shape() {
    const { map: { land, halfWidth, verge }, columns, rows, away, beside } = this;
    this.heights = new Float32Array(columns * rows);
    this.lifts = new Float32Array(columns * rows); // how far a spot is free of the road, 0 to 1
    for (let k = 0; k < rows; k++) for (let c = 0; c < columns; c++) {
      const at = k * columns + c, x = land.minX + c * land.cell, z = land.minZ + k * land.cell, d = away[at], wild = desert(x, z);
      const from = halfWidth + verge * 0.6, pad = this.pad(x, z), free = smoothstep(from, from + SHOULDER, d) * (1 - pad), rough = smoothstep(from, from + 22, d) * (1 - pad);
      const humps = (layers(x / 21, z / 21, 77, 3) - 0.42) * 2.1 + (noise(x / 5.5, z / 5.5, 78) - 0.5) * 0.35;
      this.heights[at] = Math.max(0.4, d < NEAR ? mix(beside[at] - 0.12, wild, free) + humps * rough : wild + humps);
      this.lifts[at] = rough;
    }
  }

  // The desert around, or the same as a mesh would show it
  land(x, z) {
    const { map: { land }, columns, rows, heights } = this, fx = (x - land.minX) / land.cell, fz = (z - land.minZ) / land.cell;
    if (fx < 0 || fz < 0 || fx >= columns - 1 || fz >= rows - 1) return Math.max(0.4, desert(x, z) + this.humps(x, z));
    const i = Math.floor(fx), k = Math.floor(fz), u = fx - i, v = fz - k, at = k * columns + i;
    const a = heights[at], b = heights[at + 1], c = heights[at + columns], d = heights[at + columns + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  humps(x, z) { return (layers(x / 21, z / 21, 77, 3) - 0.42) * 2.1 + (noise(x / 5.5, z / 5.5, 78) - 0.5) * 0.35; }

  kerbShape(over) {
    const { width, height } = this.map.kerb, t = over / width;
    return t <= 0 || t >= 1 ? 0 : height * smoothstep(0, 0.35, t) * (1 - smoothstep(0.82, 1, t) * 0.6);
  }

  // Height of the road and its verge at `near`, which TrackPath.nearest gave for (x, z)
  road(near, x, z) {
    const { verge } = this.map, side = this.side(near.off), out = Math.abs(near.off), width = this.value(side.width, near), over = out - width;
    const lean = Math.min(out, this.map.halfWidth + 1.5) * Math.sign(near.off), flat = near.y - lean * near.camber;
    if (over <= 0) return flat;
    if (over >= verge) return this.land(x, z);
    return mix(flat - 0.03, this.land(x, z), smoothstep(0.4, verge, over)) + this.kerbShape(over) * this.value(side.kerbs, near);
  }

  height(x, z) {
    const { map: { halfWidth, verge, pit } } = this, near = this.path.nearest(x, z, halfWidth + verge + pit.lane + 7, this.query);
    return near ? this.road(near, x, z) : this.land(x, z);
  }

  // What lies there: road, kerb, gravel or sand
  surface(near) {
    if (!near) return 'sand';
    const side = this.side(near.off), over = Math.abs(near.off) - this.value(side.width, near);
    if (over <= 0) return 'road';
    if (over < this.map.kerb.width && this.value(side.kerbs, near) > 0.3) return 'kerb';
    return over < this.map.verge * 0.6 ? 'gravel' : 'sand';
  }

  // How much grass grows, 0 to 1
  grass(x, z) {
    const patches = layers(x / 62, z / 62, 101, 4), small = noise(x / 9, z / 9, 103);
    return smoothstep(0.44, 0.66, patches * 0.8 + small * 0.2);
  }

  red(x, z) { return smoothstep(0.4, 0.68, layers(x / 240 + 3, z / 240, 111, 4)); }
}

export { TrackGround, desert };
