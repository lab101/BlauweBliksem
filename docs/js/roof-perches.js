const LOW = 7, HIGH = 48; // m above the street
const INSIDE = 1.7; // m from the edge
const contact = {};

// The height of the roof over (x, z), or null when there is no building
function roofAt(world, x, z) {
  let top = null;
  for (const c of world.colliders(x, z, 0.2)) {
    if (c.maxY > (top ?? 0) && world.contact(c, x, c.maxY - 0.4, z, 0.2, contact)) top = c.maxY;
  }
  return top;
}

// A place on the edge of a flat roof along one of the roads, looking down on the street
function findPerch(world, roads, x, z, near, far, random = Math.random) {
  const around = roads.filter((e) => {
    const away = Math.hypot(e.sx + e.dx * e.len / 2 - x, e.sz + e.dz * e.len / 2 - z);
    return away > near && away < far;
  });
  for (let i = 0; i < 60 && around.length; i++) {
    const e = around[Math.floor(random() * around.length)], s = random() * e.len, side = random() < 0.5 ? -1 : 1;
    const nx = e.rx * side, nz = e.rz * side, x0 = e.sx + e.dx * s, z0 = e.sz + e.dz * s, ground = world.ground(x0, z0, 0);
    for (let out = 7; out < 32; out += 1) {
      const px = x0 + nx * (out + INSIDE), pz = z0 + nz * (out + INSIDE);
      if (roofAt(world, x0 + nx * out, z0 + nz * out) === null) continue;
      const y = roofAt(world, px, pz);
      const flat = y !== null && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => Math.abs((roofAt(world, px + a, pz + b) ?? -9) - y) < 0.2);
      if (flat && y - ground > LOW && y - ground < HIGH) return { x: px, y, z: pz, heading: Math.atan2(-nx, -nz) };
      break;
    }
  }
  return null;
}

export { findPerch, roofAt };
