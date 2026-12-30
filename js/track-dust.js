const COLORS = { sand: [0xc08a55, 0xe6c79c], gravel: [0xb49470, 0xe0cdb0] }, CLODS = [0x8a5a34, 0xa9743f, 0x6d4527, 0xc49a63];

// Clouds of sand and flying clods behind the wheels that are off the road
function createTrackDust(particles, ground) {
  let due = 0, stones = 0;
  const near = {};
  return function update(dt, car, nitro) {
    const { position: { x, y, z }, heading, speed, track, wheelbase, vx, vz } = car, sin = Math.sin(heading), cos = Math.cos(heading), pace = Math.hypot(speed, vx, vz);
    if (pace < 2.5) return;
    due += dt * Math.min(64, pace * 2.2 + (nitro ? 18 : 0));
    stones += dt * Math.min(46, pace * 1.5);
    const back = -Math.sign(speed || 1) * wheelbase / 2;
    for (; due > 1; due--) {
      const side = Math.random() < 0.5 ? -track : track, px = x + sin * back + cos * side, pz = z + cos * back - sin * side;
      const found = ground.path.nearest(px, pz, 60, near), what = ground.surface(found), colors = COLORS[what];
      if (!colors) continue;
      const strong = Math.min(1, pace / 24);
      particles.dust(1, { x: px, y: y + 0.35, z: pz, spread: 0.35, burst: 1.3, vy: 1.1 + strong * 0.9, vx: sin * speed * 0.62, vz: cos * speed * 0.62, drag: 1.1, size: [0.8, 1.5 + strong * 0.9], grow: 3.8, alpha: 0.26 + strong * 0.36, life: [1, 2.8], color: colors[0], end: colors[1] });
      if (stones > 1) {
        stones--;
        particles.chunks(2, { x: px, y: y + 0.15, z: pz, ground: y, spread: 0.16, vx: sin * speed * 0.42, vz: cos * speed * 0.42, burst: 1.7, up: 1.6 + pace * 0.1, life: [0.5, 1.2], size: [0.012, 0.05], colors: CLODS });
      }
    }
    stones = Math.min(stones, 2);
  };
}

export { createTrackDust };
