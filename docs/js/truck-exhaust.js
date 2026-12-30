const SIDES = [-1, 1];
const FLAMES = 90; // per second and pipe

// The upright pipes of the monster truck: a little smoke while it drives, fire while the nitro is on
function createTruckExhaust(particles) {
  let puffs = 0, flames = 0;

  return function update(dt, car, nitro) {
    if (!car?.stacks) return;
    const speed = Math.abs(car.speed);
    puffs += nitro ? 0 : dt * (5 + Math.min(speed, 18) * 0.6);
    flames = nitro ? flames + dt * FLAMES : 0;
    const smoke = Math.floor(puffs), fire = Math.floor(flames);
    puffs -= smoke;
    flames -= fire;
    if (!smoke && !fire) return;

    const { across, up, along } = car.stacks;
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    for (const side of SIDES) {
      const x = car.position.x + sin * along + cos * side * across, z = car.position.z + cos * along - sin * side * across;
      const y = car.position.y + up;
      const drift = car.speed * 0.75;
      const at = { x, y, z, vx: sin * drift, vz: cos * drift };
      if (smoke) particles.dust(smoke, { ...at, vy: 1.6, spread: 0.04, burst: 0.25, size: [0.3, 0.5], grow: 2.6, alpha: 0.42, drag: 1.4, life: [0.7, 1.3], color: 0xb4b8be, end: 0xe4e4e6 });
      if (fire) {
        particles.flames(fire, { ...at, vy: 6.5, spread: 0.05, burst: 0.7, size: [0.3, 0.55], grow: 0.8, alpha: 0.85, drag: 0.6, life: [0.12, 0.3], color: 0xffb347, end: 0xff2a00 });
        particles.flames(Math.ceil(fire / 2), { ...at, vy: 4, spread: 0.03, burst: 0.2, size: [0.18, 0.26], grow: 0.2, alpha: 1, life: [0.05, 0.1], color: 0x7fb8ff, end: 0x2f6bff });
      }
    }
  };
}

export { createTruckExhaust };
