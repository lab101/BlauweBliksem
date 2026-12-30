import { breakableSites } from './breakable-sites.js';
import { createSiteGrid } from './breakables.js';

// Tells whether a place is clear of the trees, poles and other things that stand on the street so far
function createSiteFinder(treeField) {
  const sites = [...breakableSites];
  treeField.forEachTree((tree, x, y, z, size, radius) => sites.push({ x, y, z, r: radius }));
  const near = createSiteGrid(sites), found = [];
  return (x, z, r) => near(x, z, 6, found).every((s) => {
    let dx = x - s.x, dz = z - s.z;
    if (s.span) {
      const along = Math.max(-s.span, Math.min(s.span, dx * s.ux + dz * s.uz));
      dx -= s.ux * along;
      dz -= s.uz * along;
    }
    return Math.hypot(Math.max(0, Math.abs(dx) - (s.hx || 0)), Math.max(0, Math.abs(dz) - (s.hz || 0))) > r + (s.r || 0.05);
  });
}

export { createSiteFinder };
