import { KIND } from './sidewalk-finds.js';
import { prand } from './random.js';

// What lies in the roads: sewer covers in a square of newer asphalt, iron grates, steel hatches, patches and shallow potholes
const FROM = 13, TILL = 12; // m kept free at the ends of a street
const LOW = 0.0125, HIGH = 0.0155; // m above the road

// edges: of road-network.js. level(x, z): whether the road there is on the ground
function roadFinds(edges, level) {
  const finds = [];
  for (const e of edges) {
    if (e.len < 34) continue;
    const yaw = Math.atan2(e.dx, e.dz), roll = (s, k) => prand(e.sx + e.dx * s + e.rx * 3, e.sz + e.dz * s + e.rz * 3, k);
    for (let s = FROM + roll(0, 1) * 8; s < e.len - TILL; s += 7 + roll(s, 2) * 11) {
      const lane = e.lanes[Math.floor(roll(s, 3) * e.lanes.length)], what = roll(s, 4), big = roll(s, 5), aside = (roll(s, 6) - 0.5) * 0.9;
      const put = (kind, y, wide, long, off = aside, turn = 0) => {
        const x = e.sx + e.dx * s + e.rx * (lane + off), z = e.sz + e.dz * s + e.rz * (lane + off);
        finds.push({ kind, x, y, z, yaw: yaw + turn, wide, long });
      };
      if (!level(e.sx + e.dx * s + e.rx * lane, e.sz + e.dz * s + e.rz * lane)) continue;
      if (what < 0.36) {
        if (big < 0.7) put(KIND.patch, LOW, 1.25 + big * 0.3, 1.25 + big * 0.5);
        put(KIND.cover, HIGH, 0.72, 0.72, aside, big * 6.28);
      } else if (what < 0.5) put(KIND.drain, HIGH, 0.62 + big * 0.3, 1 + big * 0.5, aside, big < 0.4 ? Math.PI / 2 : 0);
      else if (what < 0.58) put(KIND.hatch, HIGH, 1.1 + big * 0.5, 1.5 + big * 0.9);
      else if (what < 0.8) put(KIND.patch, LOW, 1 + big * 1.2, 1.4 + roll(s, 7) * 4.2, aside * 0.5);
      else if (what < 0.93) {
        put(KIND.pothole, HIGH, 0.6 + big * 0.55, 0.65 + roll(s, 7) * 0.7, aside, big * 0.8);
      }
    }
  }
  return finds;
}

export { roadFinds };
