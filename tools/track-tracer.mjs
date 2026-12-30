// Follows light through the still world of the circuit: how much open sky every corner and every bit of ground sees, and
// what sunlight reaches it off the things around. Runs in worker threads that share one tree of boxes
import { parentPort, workerData } from 'node:worker_threads';

const LEAF = 4, BINS = 12;

// Boxes in boxes over all triangles. nodes: 6 numbers of a box; links: first child or first triangle, and how many
function buildTree(corners, count, shared) {
  const middle = new Float32Array(count * 3), low = new Float32Array(count * 3), high = new Float32Array(count * 3), order = new Uint32Array(shared(count * 4));
  for (let t = 0; t < count; t++) {
    order[t] = t;
    for (let c = 0; c < 3; c++) {
      const a = corners[t * 9 + c], b = corners[t * 9 + 3 + c], d = corners[t * 9 + 6 + c];
      low[t * 3 + c] = Math.min(a, b, d);
      high[t * 3 + c] = Math.max(a, b, d);
      middle[t * 3 + c] = (low[t * 3 + c] + high[t * 3 + c]) / 2;
    }
  }
  const nodes = new Float32Array(shared(count * 2 * 24)), links = new Uint32Array(shared(count * 2 * 8)), bins = new Float64Array(BINS * 7), right = new Float64Array(BINS);
  let used = 1;
  const stack = [[0, 0, count]];
  while (stack.length) {
    const [node, from, to] = stack.pop(), box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], mid = [...box];
    for (let i = from; i < to; i++) for (let c = 0, t = order[i] * 3; c < 3; c++) {
      if (low[t + c] < box[c]) box[c] = low[t + c];
      if (high[t + c] > box[c + 3]) box[c + 3] = high[t + c];
      if (middle[t + c] < mid[c]) mid[c] = middle[t + c];
      if (middle[t + c] > mid[c + 3]) mid[c + 3] = middle[t + c];
    }
    nodes.set(box, node * 6);
    let split = -1, best = Infinity, axis = 0;
    if (to - from > LEAF) for (let c = 0; c < 3; c++) {
      const wide = mid[c + 3] - mid[c];
      if (wide < 1e-6) continue;
      for (let b = 0; b < BINS; b++) bins.set([0, Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], b * 7);
      const scale = BINS * 0.9999 / wide, add = (o, t) => { for (let k = 0; k < 3; k++) { if (low[t + k] < bins[o + 1 + k]) bins[o + 1 + k] = low[t + k]; if (high[t + k] > bins[o + 4 + k]) bins[o + 4 + k] = high[t + k]; } };
      for (let i = from; i < to; i++) { const t = order[i] * 3, o = Math.floor((middle[t + c] - mid[c]) * scale) * 7; bins[o]++; add(o, t); }
      const sweep = (start, step, visit) => {
        const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        let n = 0;
        for (let k = 0, i = start; k < BINS - 1; k++, i += step) {
          const o = i * 7;
          n += bins[o];
          for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], bins[o + 1 + a]); b[a + 3] = Math.max(b[a + 3], bins[o + 4 + a]); }
          const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2];
          visit(i, n ? n * (x * y + y * z + z * x) : 0);
        }
      };
      sweep(BINS - 1, -1, (i, cost) => { right[i] = cost; });
      sweep(0, 1, (i, cost) => { if (cost + right[i + 1] < best) { best = cost + right[i + 1]; split = mid[c] + (i + 1) / scale; axis = c; } });
    }
    let at = from;
    if (split >= 0 || best < Infinity) for (let i = from; i < to; i++) if (middle[order[i] * 3 + axis] < split) { const t = order[i]; order[i] = order[at]; order[at++] = t; }
    if (at === from || at === to) {
      if (to - from <= 12) { links[node * 2] = from; links[node * 2 + 1] = to - from; continue; }
      at = (from + to) >> 1;
    }
    links[node * 2] = used;
    links[node * 2 + 1] = 0;
    stack.push([used, from, at], [used + 1, at, to]);
    used += 2;
  }
  return { nodes, links, order };
}

class Tracer {
  constructor({ corners, nodes, links, order }) {
    // The triangles in the order of the tree, as a corner and two sides
    Object.assign(this, { corners, nodes, links, order, stack: new Uint32Array(128), far: 0 });
  }

  // The first triangle along a ray, or -1. any: whichever, as long as something is in the way
  cast(ox, oy, oz, dx, dy, dz, most, any) {
    const { corners, nodes, links, order, stack } = this, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let top = 0, hit = -1, far = most;
    const enter = (n) => {
      const o = n * 6, x0 = (nodes[o] - ox) * ix, x1 = (nodes[o + 3] - ox) * ix, y0 = (nodes[o + 1] - oy) * iy, y1 = (nodes[o + 4] - oy) * iy, z0 = (nodes[o + 2] - oz) * iz, z1 = (nodes[o + 5] - oz) * iz;
      const from = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), to = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), far);
      return from <= to * 1.0000004 ? from : Infinity;
    };
    if (enter(0) === Infinity) return -1;
    stack[top++] = 0;
    while (top) {
      const n = stack[--top], first = links[n * 2], count = links[n * 2 + 1];
      if (!count) {
        const a = enter(first), b = enter(first + 1);
        if (a < b) { if (b !== Infinity) stack[top++] = first + 1; stack[top++] = first; } else { if (a !== Infinity) stack[top++] = first; if (b !== Infinity) stack[top++] = first + 1; }
        continue;
      }
      for (let i = first; i < first + count; i++) {
        const t = order[i], o = t * 9, ax = corners[o], ay = corners[o + 1], az = corners[o + 2];
        const ux = corners[o + 3] - ax, uy = corners[o + 4] - ay, uz = corners[o + 5] - az, vx = corners[o + 6] - ax, vy = corners[o + 7] - ay, vz = corners[o + 8] - az;
        const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const d = (vx * qx + vy * qy + vz * qz) * inv;
        if (d > 1e-4 && d < far) { far = d; hit = t; if (any) return t; }
      }
    }
    this.far = far;
    return hit;
  }
}

const REACH = 420, OFF = 0.02; // m that rays go, and start away from the surface
const golden = 2.399963229728653;

if (parentPort) {
  const { world, sun, sky, groundLight, most } = workerData, tracer = new Tracer(world), { corners, colors, lit } = world;

  // The light every triangle gives back: sun straight on it, and the sky
  function light(from, to) {
    for (let t = from; t < to; t++) {
      const o = t * 9, ux = corners[o + 3] - corners[o], uy = corners[o + 4] - corners[o + 1], uz = corners[o + 5] - corners[o + 2], vx = corners[o + 6] - corners[o], vy = corners[o + 7] - corners[o + 1], vz = corners[o + 8] - corners[o + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const long = Math.hypot(nx, ny, nz) || 1;
      nx /= long; ny /= long; nz /= long;
      const facing = nx * sun.way[0] + ny * sun.way[1] + nz * sun.way[2];
      let share = 0;
      if (facing > 0) {
        const x = (corners[o] + corners[o + 3] + corners[o + 6]) / 3 + nx * OFF, y = (corners[o + 1] + corners[o + 4] + corners[o + 7]) / 3 + ny * OFF, z = (corners[o + 2] + corners[o + 5] + corners[o + 8]) / 3 + nz * OFF;
        if (tracer.cast(x, y, z, ...sun.way, 900, true) < 0) share = facing;
      }
      for (let c = 0; c < 3; c++) lit[t * 3 + c] = colors[t * 3 + c] / 255 * (sun.color[c] * share + sky[c] * (ny * 0.5 + 0.5) * 0.7);
    }
  }

  // Open sky and bounced light at a spot, as 4 bytes
  function gather(x, y, z, nx, ny, nz, rays, turn, out, at) {
    const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a;
    const tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny;
    let open = 0, r = 0, g = 0, bl = 0;
    for (let i = 0; i < rays; i++) {
      const u = (i + 0.5) / rays, radius = Math.sqrt(u), up = Math.sqrt(1 - u), angle = i * golden + turn, c = Math.cos(angle) * radius, d = Math.sin(angle) * radius;
      const dx = tx * c + bx * d + nx * up, dy = ty * c + by * d + ny * up, dz = tz * c + bz * d + nz * up;
      const hit = tracer.cast(x + nx * OFF, y + ny * OFF, z + nz * OFF, dx, dy, dz, REACH, false);
      if (hit < 0) { if (dy > 0) open++; else { r += groundLight[0]; g += groundLight[1]; bl += groundLight[2]; } }
      else { r += lit[hit * 3]; g += lit[hit * 3 + 1]; bl += lit[hit * 3 + 2]; }
    }
    // Compared with a spot in an empty desert, for which the shader already has the light
    const full = Math.max(0.12, ny * 0.5 + 0.5), shade = Math.min(1, open / rays / full), plain = shade * (0.5 - ny * 0.5);
    [r, g, bl].forEach((v, c) => { out[at + c] = Math.min(255, Math.round(Math.sqrt(Math.max(0, v / rays - groundLight[c] * plain) / most) * 255)); });
    out[at + 3] = Math.round(shade * 255);
  }

  parentPort.on('message', ({ job, from, to, rays }) => {
    if (job === 'light') light(from, to);
    else {
      const { places, ways, out, list } = workerData[job];
      for (let i = from; i < to; i++) {
        const k = list ? list[i] : i, turn = Math.imul(k, 2654435761) / 4294967296 * 6.2831853;
        gather(places[i * 3], places[i * 3 + 1], places[i * 3 + 2], ways[i * 3], ways[i * 3 + 1], ways[i * 3 + 2], rays, turn, out, k * 4);
      }
    }
    parentPort.postMessage({ job, from });
  });
}

export { Tracer, buildTree };
