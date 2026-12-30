const WIDE = 19, DEEP = 6.5, BACK = 1.2; // m of roof they need, how far behind the edge they stand
const APART = 210, SAME = 700, MOST = 60, CLEAR = 9; // m between two, between two of one firm, how many, m from what else is on the roof

// walls: { x, z, nx, nz, width, top, on(x, z) } of roofs that look onto a wide street. Returns { x, z, turn, top, firm }
function billboardSites(walls, firms, rand) {
  const sites = [], order = walls.filter((w) => w.width >= WIDE).map((w) => [rand(), w]).sort((a, b) => a[0] - b[0]);
  for (const [, w] of order) {
    if (sites.length === MOST) break;
    const x = w.x - w.nx * BACK, z = w.z - w.nz * BACK, away = (s) => Math.hypot(s.x - x, s.z - z);
    if (sites.some((s) => away(s) < APART)) continue;
    const roof = [-1, 0, 1].every((u) => [0.8, DEEP].every((d) => w.on(w.x - w.nx * d + w.nz * u * WIDE * 0.47, w.z - w.nz * d - w.nx * u * WIDE * 0.47)));
    if (!roof) continue;
    const count = (firm) => sites.filter((s) => s.firm === firm).length;
    const firm = firms.filter((name) => !sites.some((s) => s.firm === name && away(s) < SAME)).sort((a, b) => count(a) - count(b))[0];
    if (firm) sites.push({ x, z, turn: Math.atan2(w.nx, w.nz), top: w.top, firm });
  }
  return sites;
}

// Whether something on the roof is in their way
const crowds = (sites, x, z) => sites.some((s) => Math.hypot(s.x - x, s.z - z) < CLEAR);

export { billboardSites, crowds };
