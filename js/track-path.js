import { TRACK } from './track-map.js';

const STEP = 2; // m between the points of the middle line
const EASE = 15, EASE_HEIGHT = 55; // m over which bends begin and slopes change
const CELL = 24;

const wrap = (v, n) => ((v % n) + n) % n;
const smooth = (t) => t * t * (3 - 2 * t);

// Straight lines joined by arcs, a point every metre
function outline(corners) {
  const n = corners.length, points = [];
  const turns = corners.map((c, i) => {
    const a = corners[wrap(i - 1, n)], b = corners[(i + 1) % n];
    const inX = c.x - a.x, inZ = c.z - a.z, outX = b.x - c.x, outZ = b.z - c.z, li = Math.hypot(inX, inZ), lo = Math.hypot(outX, outZ);
    const ix = inX / li, iz = inZ / li, ox = outX / lo, oz = outZ / lo, angle = Math.atan2(ix * oz - iz * ox, ix * ox + iz * oz), reach = c.r * Math.tan(Math.abs(angle) / 2);
    return { ...c, ix, iz, ox, oz, angle, reach, after: lo };
  });
  turns.forEach((c, i) => {
    const next = turns[(i + 1) % n], room = c.after - c.reach - next.reach;
    if (room < 0) throw new Error(`Corners ${i} and ${(i + 1) % n} of the track do not fit`);
    const side = Math.sign(c.angle), arc = Math.abs(c.angle) * c.r, sx = c.x - c.ix * c.reach, sz = c.z - c.iz * c.reach;
    const cx = sx - c.iz * side * c.r, cz = sz + c.ix * side * c.r;
    for (let d = 0; d < arc; d++) {
      const a = d / c.r * side, cos = Math.cos(a), sin = Math.sin(a), rx = sx - cx, rz = sz - cz;
      points.push({ x: cx + rx * cos - rz * sin, z: cz + rx * sin + rz * cos, y: c.y });
    }
    for (let d = 0; d < room; d++) {
      const t = smooth(d / room);
      points.push({ x: c.x + c.ox * (c.reach + d), z: c.z + c.oz * (c.reach + d), y: c.y + (next.y - c.y) * t });
    }
  });
  return points;
}

function averaged(list, reach) {
  const n = list.length, out = new Float64Array(n), count = reach * 2 + 1;
  let sum = 0;
  for (let i = -reach; i <= reach; i++) sum += list[wrap(i, n)];
  for (let i = 0; i < n; i++) {
    out[i] = sum / count;
    sum += list[wrap(i + reach + 1, n)] - list[wrap(i - reach, n)];
  }
  return out;
}

// The middle line of the road as points at equal distances, starting at the finish line
class TrackPath {
  constructor(map = TRACK) {
    this.map = map;
    const rough = outline(map.corners);
    const twice = (key, reach) => averaged(averaged(rough.map((p) => p[key]), reach), reach);
    const xs = twice('x', EASE), zs = twice('z', EASE), ys = twice('y', EASE_HEIGHT), n = rough.length;
    const along = [0];
    for (let i = 1; i <= n; i++) along.push(along[i - 1] + Math.hypot(xs[i % n] - xs[i - 1], zs[i % n] - zs[i - 1]));
    this.length = along[n];
    this.count = Math.round(this.length / STEP);
    this.step = this.length / this.count;
    // The point nearest to where the line has to be
    let first = 0;
    const off = (i) => Math.hypot(xs[i] - map.start.x, zs[i] - map.start.z);
    for (let i = 1; i < n; i++) if (off(i) < off(first)) first = i;
    this.points = [];
    let at = first, from = along[first];
    for (let k = 0; k < this.count; k++) {
      const want = from + k * this.step;
      const d = (i) => along[i % n] + (i >= n ? this.length : 0);
      while (d(at + 1) <= want) at++;
      const t = (want - d(at)) / (d(at + 1) - d(at)), a = at % n, b = (at + 1) % n;
      this.points.push({ s: k * this.step, x: xs[a] + (xs[b] - xs[a]) * t, y: ys[a] + (ys[b] - ys[a]) * t, z: zs[a] + (zs[b] - zs[a]) * t });
    }
    this.measure();
    this.index();
  }

  // Direction, bend (1/m, to the left is positive), slope and camber at every point
  measure() {
    const { points, count, step, map: { camber } } = this;
    points.forEach((p, i) => {
      const a = points[wrap(i - 1, count)], b = points[(i + 1) % count], long = Math.hypot(b.x - a.x, b.z - a.z);
      p.tx = (b.x - a.x) / long;
      p.tz = (b.z - a.z) / long;
      p.heading = Math.atan2(p.tx, p.tz);
      p.slope = (b.y - a.y) / (2 * step);
    });
    const bends = points.map((p, i) => {
      const a = points[wrap(i - 2, count)], b = points[(i + 2) % count];
      return Math.atan2(b.tx * a.tz - b.tz * a.tx, b.tx * a.tx + b.tz * a.tz) / (4 * step);
    });
    averaged(bends, 3).forEach((bend, i) => {
      points[i].bend = bend;
      points[i].camber = Math.max(-camber.most, Math.min(camber.most, bend * camber.gain));
    });
  }

  index() {
    this.cells = new Map();
    this.points.forEach((p, i) => {
      const key = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(i);
    });
  }

  // The point at a distance along the lap: place, direction and the rest
  at(s, out = {}) {
    const { points, count, step } = this, f = wrap(s, this.length) / step, i = Math.floor(f) % count, t = f - Math.floor(f), a = points[i], b = points[(i + 1) % count];
    for (const key of ['x', 'y', 'z', 'bend', 'camber', 'slope']) out[key] = a[key] + (b[key] - a[key]) * t;
    const tx = a.tx + (b.tx - a.tx) * t, tz = a.tz + (b.tz - a.tz) * t, long = Math.hypot(tx, tz);
    out.tx = tx / long;
    out.tz = tz / long;
    out.heading = Math.atan2(tx, tz);
    out.s = wrap(s, this.length);
    return out;
  }

  // Where (x, z) is along the lap: s, and off: m to the left of the middle. Null further away than `reach`
  nearest(x, z, reach = 60, out = {}) {
    const { points, count, cells, step } = this, cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), rings = Math.ceil(reach / CELL);
    let best = -1, least = reach * reach;
    for (let ring = 0; ring <= rings; ring++) {
      if (best >= 0 && (ring - 1) * CELL > Math.sqrt(least)) break;
      for (let i = -ring; i <= ring; i++) for (let k = -ring; k <= ring; k++) {
        if (Math.max(Math.abs(i), Math.abs(k)) !== ring) continue;
        const list = cells.get(`${cx + i},${cz + k}`);
        if (!list) continue;
        for (const at of list) {
          const p = points[at], d = (p.x - x) ** 2 + (p.z - z) ** 2;
          if (d < least) [least, best] = [d, at];
        }
      }
    }
    if (best < 0) return null;
    const p = points[best], ahead = (x - p.x) * p.tx + (z - p.z) * p.tz, other = points[wrap(best + (ahead < 0 ? -1 : 1), count)], t = Math.min(1, Math.abs(ahead) / step);
    const mx = p.x + (other.x - p.x) * t, mz = p.z + (other.z - p.z) * t;
    let tx = p.tx + (other.tx - p.tx) * t, tz = p.tz + (other.tz - p.tz) * t;
    const long = Math.hypot(tx, tz);
    tx /= long;
    tz /= long;
    out.s = wrap(p.s + ahead, this.length);
    out.off = (x - mx) * tz - (z - mz) * tx;
    out.far = Math.hypot(x - mx, z - mz);
    out.y = p.y + (other.y - p.y) * t;
    out.bend = p.bend + (other.bend - p.bend) * t;
    out.camber = p.camber + (other.camber - p.camber) * t;
    out.tx = tx;
    out.tz = tz;
    out.index = best;
    return out;
  }
}

export { TrackPath, wrap };
