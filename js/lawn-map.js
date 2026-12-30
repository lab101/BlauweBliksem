const SIZE = 512, TILE = 8, PIXEL = 1.375 / TILE; // the map: pixels, pixels of a tile of grass, m of a pixel
const REACH = SIZE * PIXEL / 2, STEP = TILE * PIXEL; // m: half the map, a tile
const MOVED = 6; // tiles the map moves at once
const CELL = 32; // m
const HIGHEST = 3, FLAT = 0.6; // m above the streets, and how level a triangle is to count as ground
const NONE = -100; // height where there is no grass
const RECOVER = 5, REST = 0.6; // of 255 that trodden grass stands up again, every so many s

const key = (x, z) => x * 100003 + z;

// The ground around the camera from above: how high the grass stands, and where it is trodden down.
// A tile of the map is drawn by lawn-blades.js as one tile of grass.
class LawnMap {
  constructor() {
    this.cells = new Map(); // of ground: [x, y, z of three corners, whether it is grass]
    this.heights = new Float32Array(SIZE * SIZE).fill(NONE);
    this.trodden = new Uint8Array(SIZE * SIZE);
    this.tiles = new Uint8Array((SIZE / TILE) ** 2); // whether there is any grass
    this.top = new Float32Array(SIZE * SIZE);
    this.tileX = this.tileZ = NaN;
    this.any = this.marked = false;
    this.rest = 0;
  }

  get x() { return this.tileX * STEP; }
  get z() { return this.tileZ * STEP; }

  // position: [x, y, z, ...] in the city, three corners per triangle, or by index. Grass first, then what may lie on it.
  add(position, index, grass) {
    const count = index ? index.length : position.length / 3, at = (i) => 3 * (index ? index[i] : i);
    for (let i = 0; i < count; i += 3) {
      const a = at(i), b = at(i + 1), c = at(i + 2), ay = position[a + 1], by = position[b + 1], cy = position[c + 1];
      if (ay > HIGHEST || by > HIGHEST || cy > HIGHEST || Math.max(ay, by, cy) < 0.1) continue;
      const ax = position[a], az = position[a + 2], bx = position[b], bz = position[b + 2], cx = position[c], cz = position[c + 2];
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (ny * ny < FLAT * (nx * nx + ny * ny + nz * nz) || ny === 0) continue;
      const x0 = Math.floor(Math.min(ax, bx, cx) / CELL), x1 = Math.floor(Math.max(ax, bx, cx) / CELL), z0 = Math.floor(Math.min(az, bz, cz) / CELL), z1 = Math.floor(Math.max(az, bz, cz) / CELL);
      let triangle = null;
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          const k = key(x, z);
          let cell = this.cells.get(k);
          if (!cell) {
            if (!grass) continue;
            this.cells.set(k, cell = []);
          }
          cell.push(triangle ??= [ax, ay, az, bx, by, bz, cx, cy, cz, grass]);
        }
      }
    }
  }

  // Moves with the camera. Returns whether the heights changed
  follow(x, z) {
    const jump = (v) => Math.round((v - REACH) / STEP / MOVED) * MOVED, tileX = jump(x), tileZ = jump(z);
    if (tileX === this.tileX && tileZ === this.tileZ) return false;
    this.shift((tileX - this.tileX) * TILE, (tileZ - this.tileZ) * TILE);
    this.tileX = tileX;
    this.tileZ = tileZ;
    this.draw();
    return true;
  }

  // The tracks stay where they are in the city
  shift(dx, dz) {
    const old = this.trodden;
    this.trodden = this.spare ?? new Uint8Array(old.length);
    this.trodden.fill(0);
    this.spare = old;
    this.marked = true;
    if (!(Math.abs(dx) < SIZE && Math.abs(dz) < SIZE)) return;
    const from = Math.max(0, dx), to = Math.min(SIZE, SIZE + dx);
    for (let z = Math.max(0, -dz); z < Math.min(SIZE, SIZE - dz); z++) this.trodden.set(old.subarray((z + dz) * SIZE + from, (z + dz) * SIZE + to), z * SIZE + from - dx);
  }

  draw() {
    const { heights, top, x, z } = this, seen = new Set();
    heights.fill(NONE);
    top.fill(NONE);
    this.any = false;
    for (let cx = Math.floor(x / CELL); cx <= Math.floor((x + REACH * 2) / CELL); cx++) {
      for (let cz = Math.floor(z / CELL); cz <= Math.floor((z + REACH * 2) / CELL); cz++) {
        for (const triangle of this.cells.get(key(cx, cz)) ?? []) {
          if (seen.has(triangle)) continue;
          seen.add(triangle);
          this.fill(triangle);
        }
      }
    }
    const n = SIZE / TILE;
    for (let tz = 0; tz < n; tz++) {
      for (let tx = 0; tx < n; tx++) {
        let grass = 0;
        for (let pz = tz * TILE; pz < (tz + 1) * TILE && !grass; pz++) for (let px = tx * TILE; px < (tx + 1) * TILE; px++) if (heights[pz * SIZE + px] > NONE) { grass = 1; break; }
        this.tiles[tz * n + tx] = grass;
        if (grass) this.any = true;
      }
    }
  }

  // The highest ground of every pixel wins
  fill([ax, ay, az, bx, by, bz, cx, cy, cz, grass]) {
    const { heights, top } = this, u = (v) => (v - this.x) / PIXEL - 0.5, w = (v) => (v - this.z) / PIXEL - 0.5;
    const x = [u(ax), u(bx), u(cx)], z = [w(az), w(bz), w(cz)];
    const area = (x[1] - x[0]) * (z[2] - z[0]) - (x[2] - x[0]) * (z[1] - z[0]);
    if (Math.abs(area) < 1e-9) return;
    const slopeX = ((by - ay) * (z[2] - z[0]) - (cy - ay) * (z[1] - z[0])) / area, slopeZ = ((cy - ay) * (x[1] - x[0]) - (by - ay) * (x[2] - x[0])) / area;
    const first = Math.max(0, Math.ceil(Math.min(...z))), last = Math.min(SIZE - 1, Math.floor(Math.max(...z)));
    for (let row = first; row <= last; row++) {
      let from = Infinity, to = -Infinity;
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3, low = Math.min(z[i], z[j]), high = Math.max(z[i], z[j]);
        if (row < low || row > high) continue;
        if (low === high) { from = Math.min(from, x[i], x[j]); to = Math.max(to, x[i], x[j]); continue; }
        const at = x[i] + (x[j] - x[i]) * (row - z[i]) / (z[j] - z[i]);
        from = Math.min(from, at);
        to = Math.max(to, at);
      }
      for (let column = Math.max(0, Math.ceil(from)); column <= Math.min(SIZE - 1, Math.floor(to)); column++) {
        const i = row * SIZE + column, y = ay + (column - x[0]) * slopeX + (row - z[0]) * slopeZ;
        if (y < top[i]) continue;
        top[i] = y;
        heights[i] = grass ? y : NONE;
      }
    }
  }

  // Something pressed the grass down from (x0, z0) to (x1, z1), about r wide on each side
  tread(x0, z0, x1, z1, r, y) {
    if (!this.any) return;
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / PIXEL) || 1;
    if (steps > 60) return;
    for (let i = 1; i <= steps; i++) {
      const x = (x0 + (x1 - x0) * i / steps - this.x) / PIXEL, z = (z0 + (z1 - z0) * i / steps - this.z) / PIXEL, wide = r / PIXEL;
      for (let pz = Math.max(0, Math.round(z - wide)); pz < Math.min(SIZE, Math.round(z + wide)); pz++) {
        for (let px = Math.max(0, Math.round(x - wide)); px < Math.min(SIZE, Math.round(x + wide)); px++) {
          const at = pz * SIZE + px;
          if (heightsApart(this.heights[at], y)) continue;
          this.trodden[at] = 255;
          this.marked = true;
        }
      }
    }
  }

  recover(dt) {
    if ((this.rest += dt) < REST || !this.any) return;
    this.rest = 0;
    let some = false;
    const { trodden } = this;
    for (let i = 0; i < trodden.length; i++) if (trodden[i]) { trodden[i] = Math.max(0, trodden[i] - RECOVER); some = true; }
    if (some) this.marked = true;
  }
}

const heightsApart = (a, b) => Math.abs(a - b) > 0.5;

export { LawnMap, SIZE, TILE, PIXEL, STEP, REACH, NONE };
