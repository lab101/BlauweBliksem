// Where the city is busiest: segments x0, z0, x1, z1, how far around them, and how many times the usual crowd there
const HOTSPOTS = [
  [-532, 0, -630, -402, 140, 5], // Times Square & Duffy Square, 42nd to 47th St
  [-357, 556, -288, 726, 150, 2.8], // Herald Square
  [-760, 700, -700, 860, 140, 2.2], // Penn Station & Madison Square Garden
  [311, -67, 311, -67, 200, 2.4], // Grand Central
  [-310, 82, -83, 82, 140, 1.8], // Bryant Park & the Library
  [0, -560, 0, -1180, 90, 2.3], // Fifth Avenue's shops, Rockefeller Center to the Plaza
  [-300, -560, -130, -640, 140, 2.4], // Rockefeller Center
  [-860, -1375, -860, -1375, 160, 1.8], // Columbus Circle
  [-1135, 0, 470, 0, 45, 1.3], // 42nd St
  [-860, 641, 155, 641, 45, 1.3], // 34th St
  [180, 1990, 300, 2210, 170, 2.3], // Union Square
  [29, 1566, 29, 1566, 170, 1.7], // Madison Square & the Flatiron
  [-20, 2870, -20, 2870, 170, 1.8], // Washington Square
  [345, 3300, 305, 3950, 90, 1.7], // Broadway through SoHo
  [-100, 3550, 400, 3700, 220, 1.3], // SoHo
  [-100, 4080, 1050, 4225, 60, 1.4], // Canal St
  [650, 4250, 650, 4250, 220, 1.5], // Chinatown
  [300, 5300, 300, 5300, 200, 1.3], // Fulton St & the Oculus
  [-204, 5255, -204, 5255, 180, 1.8], // the World Trade Center
  [265, 5753, 265, 5753, 220, 1.7], // Wall St
  [-900, -6723, 470, -6723, 50, 1.5] // 125th St
];
const SIGHTS = 1.65; // times the crowd: from here on a place draws tourists, with shops for them
const AREAS = HOTSPOTS.map(([x0, z0, x1, z1, reach]) => [Math.min(x0, x1) - reach, Math.max(x0, x1) + reach, Math.min(z0, z1) - reach, Math.max(z0, z1) + reach]);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

// How much busier than usual a place makes (x, z), 0 away from all of them; least: only places that draw this many
function fame(x, z, least = 0) {
  let most = 0;
  for (let i = 0; i < HOTSPOTS.length; i++) {
    const area = AREAS[i];
    if (x < area[0] || x > area[1] || z < area[2] || z > area[3] || HOTSPOTS[i][5] < least) continue;
    const [x0, z0, x1, z1, reach, weight] = HOTSPOTS[i];
    const sx = x1 - x0, sz = z1 - z0, t = sx || sz ? clamp01(((x - x0) * sx + (z - z0) * sz) / (sx * sx + sz * sz)) : 0;
    const dx = x - x0 - sx * t, dz = z - z0 - sz * t, u = 1 - (dx * dx + dz * dz) / (reach * reach);
    if (u > 0) most = Math.max(most, (weight - 1) * u * u);
  }
  return most;
}

const isFamous = (x, z) => fame(x, z, SIGHTS) > 0.18;

export { HOTSPOTS, fame, isFamous };
