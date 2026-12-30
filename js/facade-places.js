// Where air conditioners, balconies, flower boxes and so on hang on a building. The windows are laid out as the wall
// materials draw them (facadeCell in tsl-materials.js): whole bays between two solid piers, whole storeys from the street
const PIER = 1.2, SILL = 0.21, TOP = 100; // m, share of a storey, m above which nobody sees them
const BELT = 6; // every sixth storey of a masonry wall is a band without windows

const AC_COLORS = [0xe9e6dc, 0xd8d3c4, 0xc3c0b8, 0xb7ab93, 0xf0efea];
const BLOOMS = [0xd8262f, 0xf2f0ea, 0xe8559a, 0xf4b42a, 0x9a5fd0];
const CLOTHS = [0x3f6fb5, 0xc7443c, 0xe7e2d6, 0x4d8f68, 0xe0a83a];
const IRON = [0x1d2023, 0x26302b, 0x2b2622];
const METAL = [0xc9ced2, 0x4a4e52, 0xe4e6e6];

const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const one = (list, rand) => list[Math.floor(rand() * list.length)];

// walls: { ax, az, bx, bz, nx, nz, width }; bay and storey: the material's window width and floor height in metres;
// escapes: fire escapes { x, z, h }; open(x, z, nx, nz, reach): is there nothing in front of the wall
function placeFacade({ cx, cz, height, area, storefronts }, { walls, bay, storey, masonry, escapes = [], open = () => true }) {
  const rand = dice(Math.round(cx * 53 + cz * 97)), items = [];
  const floors = Math.min(Math.floor((height + 0.27) / storey), Math.floor(TOP / storey));
  const cooled = rand() ** 1.6 * 0.3, planted = rand() < 0.35 ? 0.03 + rand() * 0.12 : 0, dishes = rand() < 0.3, flags = rand() < 0.09;
  const balconies = masonry ? height > 12 && height < 75 && rand() < 0.17 : height > 28 && height < 140 && area < 1100 && rand() < 0.34;
  const every = 2 + Math.floor(rand() * 3), rail = one(masonry ? IRON : METAL, rand);
  if (!masonry && !balconies) return items;

  for (const wall of walls) {
    const { ax, az, nx, nz, width } = wall, tx = (wall.bx - ax) / width, tz = (wall.bz - az) / width;
    const pier = masonry ? Math.min(PIER, width * 0.2) : 0, inner = width - pier * 2, bays = Math.max(Math.floor(inner / bay + 0.5), 1), wide = inner / bays;
    if (wide < 1.7) continue;
    const add = (kind, s, y, color, w = 1) => {
      const x = ax + tx * s, z = az + tz * s;
      if (!escapes.some((e) => Math.abs((e.x - x) * tx + (e.z - z) * tz) < 2.4 && Math.abs((e.x - x) * nx + (e.z - z) * nz) < 1.5 && y < e.h + storey * 2.2)) items.push({ kind, x, y, z, ry: Math.atan2(nx, nz), w, color });
    };
    if (!masonry) {
      // Slim balconies of two windows wide, one above the other
      if (bays < 4) continue;
      const first = 1 + Math.floor(rand() * 2);
      for (let i = first; i + 2 <= bays - 1; i += 3 + every % 2) {
        const s = (i + 1) * wide;
        if (!open(ax + tx * s, az + tz * s, nx, nz, 7)) continue;
        for (let floor = 3; floor < floors - 1; floor++) add('glass', s, floor * storey, rail, wide * 1.86);
      }
      continue;
    }
    const roomy = open(ax + tx * width / 2, az + tz * width / 2, nx, nz, 5), phase = Math.floor(rand() * every);
    for (let floor = 1; floor < floors; floor++) {
      if (floor % BELT === BELT - 1) continue;
      const low = floor === 1 && storefronts;
      for (let i = 0; i < bays; i++) {
        const s = pier + (i + 0.5) * wide, sill = (floor + SILL) * storey;
        if (balconies && roomy && bays > 1 && !low && i % every === phase) {
          const w = wide * 0.9, base = floor * storey + 0.12;
          add('rail', s, base, rail, w);
          if (rand() < 0.16) add('wash', s, base, one(CLOTHS, rand), 1);
          else if (rand() < 0.2) add('flowers', s, base + 0.95, one(BLOOMS, rand), 1);
        } else if (rand() < cooled * (low ? 0.6 : 1)) add('ac', s + (rand() - 0.5) * wide * 0.16, sill, one(AC_COLORS, rand), 0.92 + rand() * 0.2);
        else if (!low && floor < 8 && rand() < planted) add('flowers', s, sill, one(BLOOMS, rand), 1.15);
        else if (dishes && !low && rand() < 0.035) add('dish', s + wide * 0.36, sill + rand() * 1.2, 0xc9c9c4, 1);
      }
    }
    if (flags && width > 9 && floors > 2) add('flag', pier + Math.round(bays / 2) * wide, storey * 2 - 0.3, 0xffffff);
  }
  return items;
}

export { placeFacade };
