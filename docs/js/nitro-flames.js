const SIDES = [-1, 1];
const RATE = 110; // flames per second and exhaust

// Flames out of the back of the car while the nitro is on
function createNitroFlames(particles) {
  let due = 0;

  return function update(dt, car, active) {
    if (!active || car.stacks) {
      due = 0;
      return;
    }
    due += dt * RATE;
    const count = Math.floor(due);
    due -= count;
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    for (const end of SIDES) {
      const side = end * car.halfWidth * 0.56;
      const x = car.position.x - sin * car.rear + cos * side, z = car.position.z - cos * car.rear - sin * side;
      const y = car.position.y + 0.36;
      const away = car.speed - 9;
      const at = { x, y, z, vx: sin * away, vy: 0, vz: cos * away, drag: 0.5 };
      particles.flames(count, { ...at, spread: 0.06, burst: 0.7, size: [0.28, 0.5], grow: 0.7, alpha: 0.85, life: [0.1, 0.24], color: 0xffb347, end: 0xff2a00 });
      particles.flames(Math.ceil(count / 2), { ...at, spread: 0.03, burst: 0.2, size: [0.16, 0.24], grow: 0.2, alpha: 1, life: [0.04, 0.09], color: 0x7fb8ff, end: 0x2f6bff });
      if (Math.random() < dt * 40) {
        particles.sparks(1, { x, y, z, ground: car.position.y, vx: sin * away, vz: cos * away, burst: 2, up: 1.5 });
      }
    }
  };
}

export { createNitroFlames };
