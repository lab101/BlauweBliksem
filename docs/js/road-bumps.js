import { KIND } from './sidewalk-finds.js';

// Driving over what lies in the road is felt a little: a pothole drops a wheel, a cover, hatch or patch lifts it
const KNOCK = { [KIND.pothole]: -0.95, [KIND.hatch]: 0.34, [KIND.cover]: 0.26, [KIND.drain]: 0.3, [KIND.patch]: 0.2 }; // m/s
const AXLE = 1.38, TRACK = 0.78, TYRE = 0.16; // m
const CELL = 24, SLOW = 2.5, FULL = 11; // m, m/s

function createRoadBumps({ finds, car, onPothole }) {
  const cells = new Map(), key = (x, z) => x * 100003 + z;
  for (const find of finds) {
    const k = key(Math.floor(find.x / CELL), Math.floor(find.z / CELL));
    if (cells.has(k)) cells.get(k).push(find); else cells.set(k, [find]);
  }
  return {
    // Run after the car has moved
    update(dt) {
      const { x, y, z } = car.position, v = Math.abs(car.speed);
      if (v < SLOW || y > 0.4) return;
      const dx = Math.sin(car.heading) * Math.sign(car.speed), dz = Math.cos(car.heading) * Math.sign(car.speed), moved = v * dt, hard = Math.min(1, v / FULL);
      for (let cx = Math.floor((x - 4) / CELL); cx <= Math.floor((x + 4) / CELL); cx++) for (let cz = Math.floor((z - 4) / CELL); cz <= Math.floor((z + 4) / CELL); cz++) {
        for (const find of cells.get(key(cx, cz)) || []) {
          const ox = find.x - x, oz = find.z - z, ahead = ox * dx + oz * dz;
          if (ahead > AXLE || ahead < -AXLE - moved) continue;
          const side = oz * dx - ox * dz, reach = Math.min(find.wide, 1.2) / 2 + TYRE, left = Math.abs(side + TRACK) < reach, right = Math.abs(side - TRACK) < reach;
          if (!left && !right) continue;
          for (const axle of [AXLE, -AXLE]) {
            if (ahead > axle || ahead + moved <= axle) continue;
            const knock = KNOCK[find.kind] * hard * (axle > 0 ? 1 : 0.7);
            car.heaveVel += knock;
            car.pitchVel -= knock * Math.sign(axle * car.speed) * 0.5;
            if (left !== right) car.rollVel += knock * (left ? 1 : -1) * 0.75;
            if (find.kind === KIND.pothole) onPothole?.(hard);
          }
        }
      }
    }
  };
}

export { createRoadBumps };
