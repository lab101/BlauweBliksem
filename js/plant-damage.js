import { plantBeds, plantState, plantsOf } from './plant-beds.js';

// What the car and the donuts do to the plants in the beds: each one they touch falls over or is torn out, the rest stays
const CELL = 12, REACH = 5; // m
const MOST = 14; // plants per frame that throw leaves
const GREEN = [0x366e3b, 0x4b7f38, 0x2f6034, 0x5a9150, 0x86b35c];
const SOIL = [0x241c14, 0x3a2b1d, 0x4a3826];

const key = (x, z) => x * 100003 + z;

// petalsOf(plant): the colours of its flowers, or nothing
function createPlantDamage({ particles, groundAt, petalsOf }) {
  const cells = new Map(), hurt = [];
  for (const bed of plantBeds) {
    if (bed.pot) continue;
    const k = key(Math.floor(bed.x / CELL), Math.floor(bed.z / CELL));
    if (cells.has(k)) cells.get(k).push(bed); else cells.set(k, [bed]);
  }

  // Everything that stands where `touches` says, knocked over along (vx, vz). Returns how many
  function knock(x, y, z, reach, touches, vx, vz) {
    const speed = Math.hypot(vx, vz), heading = Math.atan2(vx, vz);
    let count = 0;
    for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
      for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
        for (const bed of cells.get(key(cx, cz)) || []) {
          if (Math.abs(bed.y - y) > 1.6) continue;
          for (const plant of plantsOf(bed)) {
            if (plant.down || !touches(plant.x, plant.z)) continue;
            const small = plant.kind === 'tuft' || plant.kind === 'blades';
            plant.down = { at: plantState.clock, heading: heading + (Math.random() - 0.5) * 1.1, torn: !small && Math.random() < 0.2 + Math.min(0.3, speed * 0.015) };
            hurt.push(plant);
            plantState.changes++;
            if (small) continue;
            if (count++ < MOST) scatter(plant, vx, vz, speed);
          }
        }
      }
    }
    return count;
  }

  function scatter({ x, y, z, size, kind, down }, vx, vz, speed) {
    const ground = groundAt(x, z), petals = petalsOf(kind), more = down.torn ? 2.2 : 1, force = 0.5 + Math.min(1, speed / 18);
    const at = { x, y: y + 0.35 * size, z, ground, spread: 0.28, vx: vx * 0.4, vz: vz * 0.4, burst: 1.8, up: 2 + speed * 0.16 };
    particles.leaves(Math.round(5 * more * force), { ...at, size: [0.07, 0.17], life: [1.6, 4.2], colors: GREEN });
    if (petals) particles.leaves(Math.round(6 * more * force), { ...at, y: y + 0.55 * size, size: [0.035, 0.075], life: [2, 5], colors: petals });
    if (down.torn) particles.chunks(Math.round(5 * force), { ...at, y: ground + 0.05, size: [0.025, 0.07], colors: SOIL });
  }

  return {
    // Under or against the car
    press(car) {
      const speed = Math.hypot(car.speed, car.vx || 0, car.vz || 0);
      if (speed < 0.4) return 0;
      const sin = Math.sin(car.heading), cos = Math.cos(car.heading), wide = car.halfWidth + 0.14, long = car.halfLength + 0.12, { x, y, z } = car.position;
      const touches = (px, pz) => Math.abs((px - x) * cos - (pz - z) * sin) < wide && Math.abs((px - x) * sin + (pz - z) * cos) < long;
      return knock(x, y, z, REACH, touches, sin * car.speed + (car.vx || 0), cos * car.speed + (car.vz || 0));
    },
    // Within r of a hit
    blow: (x, y, z, r, vx, vz) => knock(x, y, z, r, (px, pz) => (px - x) ** 2 + (pz - z) ** 2 < r * r, vx, vz),
    reset() {
      for (const plant of hurt) plant.down = null;
      hurt.length = 0;
      plantState.changes++;
    }
  };
}

export { createPlantDamage };
