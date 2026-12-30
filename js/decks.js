// Road decks above the ground: bridges, the viaduct and their ramps. A deck is a strip along frames { x, z, y }.
const CELL = 32;
const STEP = 1.1; // m: how far below a deck something may be and still stand on it
const RAIL = 1.2; // height of the rails

const cellKey = (ix, iz) => (ix + 4096) * 8192 + iz + 4096;

class DeckMap {
  constructor() {
    this.cells = new Map();
    this.strips = [];
    this.walls = [];
  }

  // close: puts a rail across the far end; solidBelow: under this road level nothing fits under the deck
  add(frames, half, { close = false, solidBelow = 0, rails = half } = {}) {
    for (let i = 0; i + 1 < frames.length; i++) {
      const a = frames[i], b = frames[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-3) continue;
      const s = { ax: a.x, az: a.z, ay: a.y, by: b.y, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, len, half };
      this.strips.push(s);
      const r = half + 1;
      for (let ix = Math.floor((Math.min(a.x, b.x) - r) / CELL); ix <= Math.floor((Math.max(a.x, b.x) + r) / CELL); ix++) {
        for (let iz = Math.floor((Math.min(a.z, b.z) - r) / CELL); iz <= Math.floor((Math.max(a.z, b.z) + r) / CELL); iz++) {
          const key = cellKey(ix, iz);
          if (!this.cells.has(key)) this.cells.set(key, []);
          this.cells.get(key).push(s);
        }
      }
      const low = Math.min(a.y, b.y), high = Math.max(a.y, b.y);
      for (const side of [-1, 1]) this.wall(a, b, side * rails, 0.25, low - 0.7, high + RAIL);
      if (low < solidBelow && low > 1.3) this.wall(a, b, 0, half, 0, low - 0.9);
    }
    if (close) {
      const [a, b] = frames.slice(-2);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const back = { x: b.x - (b.x - a.x) / len, z: b.z - (b.z - a.z) / len };
      this.wall(back, b, 0, half, b.y - 0.7, b.y + RAIL);
    }
  }

  // A solid box from a to b, `across` m to the side of that line and 2 * halfWidth thick
  wall(a, b, across, halfWidth, minY, maxY) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), sn = (b.x - a.x) / len, cs = (b.z - a.z) / len;
    const cx = (a.x + b.x) / 2 + cs * across, cz = (a.z + b.z) / 2 - sn * across, hx = halfWidth, hz = len / 2 + 0.1;
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    this.walls.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY, maxY, obb: { cx, cz, hx, hz, cs, sn } });
  }

  // Whether any strip runs through an area within { minX, maxX, minZ, maxZ } for which contains(x, z) holds
  crosses({ minX, maxX, minZ, maxZ }, contains) {
    for (let ix = Math.floor(minX / CELL); ix <= Math.floor(maxX / CELL); ix++) {
      for (let iz = Math.floor(minZ / CELL); iz <= Math.floor(maxZ / CELL); iz++) {
        for (const s of this.cells.get(cellKey(ix, iz)) || []) {
          for (let across = -1; across <= 1; across += 0.1) {
            if (contains(s.ax + s.dx * s.len / 2 + s.dz * s.half * across, s.az + s.dz * s.len / 2 - s.dx * s.half * across)) return true;
          }
        }
      }
    }
    return false;
  }

  // The lowest road level above an area within { minX, maxX, minZ, maxZ } for which contains(x, z) holds, or Infinity
  lowestOver({ minX, maxX, minZ, maxZ }, contains) {
    let low = Infinity;
    for (const s of this.strips) {
      const r = s.half + s.len;
      if (s.ax < minX - r || s.ax > maxX + r || s.az < minZ - r || s.az > maxZ + r) continue;
      for (let across = -1; across <= 1; across += 0.1) {
        const x = s.ax + s.dx * s.len / 2 + s.dz * s.half * across, z = s.az + s.dz * s.len / 2 - s.dx * s.half * across;
        if (contains(x, z)) low = Math.min(low, s.ay, s.by);
      }
    }
    return low;
  }

  // The deck something at height y stands on or just below, or null
  height(x, z, y = 0) {
    let best = null;
    for (const s of this.cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
      const px = x - s.ax, pz = z - s.az;
      const along = px * s.dx + pz * s.dz;
      if (along < -0.3 || along > s.len + 0.3 || Math.abs(px * s.dz - pz * s.dx) > s.half + 0.5) continue;
      const h = s.ay + (s.by - s.ay) * Math.max(0, Math.min(1, along / s.len));
      if (h <= y + STEP && (best === null || h > best)) best = h;
    }
    return best;
  }
}

// The city's decks, filled while it is built, and the mouths of its road tunnel { x, z, dx, dz (inwards), half }
const cityDecks = new DeckMap();
const tunnelMouths = [];
// The shore highways where they run on the ground
const shoreRoads = new DeckMap();

export { DeckMap, cityDecks, shoreRoads, tunnelMouths };
