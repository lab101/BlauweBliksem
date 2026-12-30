const CELL = 50, STEP = 2; // m

const inside = (pts, x, z) => {
  let odd = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) odd = !odd;
  }
  return odd;
};

// Tells whether a line of points runs through a building of the city's blocks
function createBuiltUp(blocks) {
  const cells = new Map(), key = (ix, iz) => (ix + 5000) * 10000 + iz + 5000;
  for (const { footprints = [] } of blocks) {
    for (const { pts } of footprints) {
      const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
      for (let ix = Math.floor(Math.min(...xs) / CELL); ix <= Math.floor(Math.max(...xs) / CELL); ix++) {
        for (let iz = Math.floor(Math.min(...zs) / CELL); iz <= Math.floor(Math.max(...zs) / CELL); iz++) {
          if (!cells.has(key(ix, iz))) cells.set(key(ix, iz), []);
          cells.get(key(ix, iz)).push(pts);
        }
      }
    }
  }
  const built = (x, z) => (cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []).some((pts) => inside(pts, x, z));
  return (points) => points.some((b, i) => {
    if (!i) return false;
    const a = points[i - 1], steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP) || 1;
    for (let k = 0; k <= steps; k++) if (built(a.x + (b.x - a.x) * k / steps, a.z + (b.z - a.z) * k / steps)) return true;
    return false;
  });
}

export { createBuiltUp };
