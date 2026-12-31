import { FIELD, STEP } from './height-field.js';

// The light of all the street lamps, seen from above: worked out once while the city is made, instead of lamp by lamp
// for every frame. For every square: the way to the light (x and z, 128 is straight up), the root of its strength / MOST
// and whether it is the green of the subway globes (1) or the warm white of the rest (0)
const TILE = 64, MOST = 6; // squares; the strongest light it can hold
const EYE = 0.3; // m above the street, where the light is worked out

const smooth = (from, to, v) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// The light of one lamp at a point, as the lamps that are still real time have it. Lamps with a cone shine from (x, y, z) to (tx, 0, tz)
function strength(lamp, dx, dy, dz) {
  const far = Math.hypot(dx, dy, dz), edge = far / lamp.dist;
  if (edge >= 1) return 0;
  let power = lamp.power * Math.max(far, 0.1) ** -lamp.decay * (1 - edge ** 4) ** 2;
  if (lamp.cone) {
    const wx = lamp.tx - lamp.x, wy = -lamp.y, wz = lamp.tz - lamp.z;
    power *= smooth(lamp.cone[0], lamp.cone[1], -(dx * wx + dy * wy + dz * wz) / (far * Math.hypot(wx, wy, wz)));
  }
  return power;
}

class LampMap {
  // lamps: { x, y, z, dist, decay, power, green, cone: cosines of its outer and inner angle, tx, tz, broken }
  constructor(lamps) {
    this.tiles = new Map();
    this.changed = [];
    for (const lamp of lamps) {
      this.eachTile(lamp, (key) => {
        const tile = this.tiles.get(key);
        if (tile) tile.push(lamp);
        else this.tiles.set(key, [lamp]);
      });
      // Knocked over, or whole again
      let broken = false;
      Object.defineProperty(lamp, 'broken', {
        get: () => broken,
        set: (now) => {
          if (now !== broken) this.changed.push(lamp);
          broken = now;
        }
      });
    }
  }

  eachTile({ x, z, dist }, use) {
    const at = (v, from) => Math.floor((v - from) / STEP / TILE), { minX, minZ, width, height } = FIELD;
    for (let v = Math.max(0, at(z - dist, minZ)); v <= Math.min(at(z + dist, minZ), Math.floor((height - 1) / TILE)); v++) {
      for (let u = Math.max(0, at(x - dist, minX)); u <= Math.min(at(x + dist, minX), Math.floor((width - 1) / TILE)); u++) use(v * 1000 + u);
    }
  }

  // The bytes of one tile
  draw(key) {
    const v = Math.floor(key / 1000), x = (key % 1000) * TILE, y = v * TILE;
    const width = Math.min(TILE, FIELD.width - x), height = Math.min(TILE, FIELD.height - y);
    const sum = new Float32Array(width * height * 4), texels = new Uint8Array(sum.length);
    for (const lamp of this.tiles.get(key)) {
      if (lamp.broken) continue;
      const left = (lamp.x - FIELD.minX) / STEP - x - 0.5, top = (lamp.z - FIELD.minZ) / STEP - y - 0.5, reach = lamp.dist / STEP;
      for (let row = Math.max(0, Math.ceil(top - reach)); row <= Math.min(height - 1, top + reach); row++) {
        for (let col = Math.max(0, Math.ceil(left - reach)); col <= Math.min(width - 1, left + reach); col++) {
          const dx = (left - col) * STEP, dy = lamp.y - EYE, dz = (top - row) * STEP, power = strength(lamp, dx, dy, dz);
          if (!power) continue;
          const far = Math.hypot(dx, dy, dz), i = (row * width + col) * 4;
          sum[i] += dx / far * power;
          sum[i + 1] += dy / far * power;
          sum[i + 2] += dz / far * power;
          if (lamp.green) sum[i + 3] += power;
        }
      }
    }
    for (let i = 0; i < sum.length; i += 4) {
      const power = Math.hypot(sum[i], sum[i + 1], sum[i + 2]);
      texels[i] = 128 + Math.round(127 * (power && sum[i] / power));
      texels[i + 1] = 128 + Math.round(127 * (power && sum[i + 2] / power));
      texels[i + 2] = Math.round(Math.sqrt(Math.min(1, power / MOST)) * 255);
      texels[i + 3] = power && Math.round(Math.min(1, sum[i + 3] / power) * 255);
    }
    return { x, y, width, height, texels };
  }

  // Gives write(tile) all the tiles there are
  drawAll(write) {
    for (const key of this.tiles.keys()) write(this.draw(key));
  }

  // ... and here those with a lamp that broke or was mended since the last time
  update(write) {
    if (!this.changed.length) return;
    const keys = new Set();
    for (const lamp of this.changed) this.eachTile(lamp, (key) => keys.add(key));
    this.changed.length = 0;
    for (const key of keys) write(this.draw(key));
  }
}

export { LampMap, MOST, strength };
