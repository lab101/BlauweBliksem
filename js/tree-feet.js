import { prand } from './random.js';

// What is around the feet of the trees: an open pit in the pavement, or longer grass on a lawn.
const PAVED = 0.22; // m: top of the sidewalks
const LAWN = 0.6; // from which share of green a block is a park (city-config.js)

const roll = ({ x, z }, n) => prand(x, z, n);

// The pit of a tree that stands in pavement, or null
function pitOf(tree, blockAt) {
  const { x, y, z, scale = 1 } = tree;
  if (y > 0.3) return null;
  const chance = (n) => roll(tree, n);
  if (tree.pitRot !== undefined) {
    return { x, y: PAVED + 0.006, z, yaw: tree.pitRot, wide: 1.7 * tree.pitS, long: 1.75 + chance(81) * 0.85, look: chance(82), grate: tree.grate && chance(83) < 0.3 };
  }
  const block = blockAt(x, z);
  if (y > 0 && (!block || block.median || block.park > LAWN)) return null;
  const size = 1.35 + scale * 0.35 + chance(81) * 0.3;
  return { x, y: y < 0 ? y + 0.012 : Math.max(PAVED, y) + 0.006, z, yaw: 0, wide: size, long: size, look: chance(82), grate: false };
}

// Grass where the trunk meets the ground: some trees have a lot, some hardly any. bed: { x, y, z, trunk, pit }
function footGrass(bed) {
  const { x, y, z, trunk, pit } = bed, much = roll(bed, 61), plants = [];
  if (much < (pit ? 0.4 : 0.16)) return plants;
  const many = Math.round((pit ? 13 : 24) * ((much - 0.1) / 0.9) ** 1.4) + 2, gap = roll(bed, 62) * 6.28;
  for (let k = 0; k < many; k++) {
    const c = (n) => prand(x + k * 3.1, z - k * 1.7, n), turn = gap + (c(63) + c(64)) * 3.6;
    let across = Math.cos(turn) * (trunk + c(65) ** 2 * (pit ? 0.3 : 0.6)), along = Math.sin(turn) * (trunk + c(65) ** 2 * 0.6);
    if (pit) {
      across = Math.max(-pit.wide / 2 + 0.24, Math.min(pit.wide / 2 - 0.24, across));
      along = Math.max(-pit.long / 2 + 0.24, Math.min(pit.long / 2 - 0.24, along));
    }
    const cos = Math.cos(pit?.yaw ?? 0), sin = Math.sin(pit?.yaw ?? 0);
    plants.push({
      kind: pit && c(66) < 0.55 ? 'tuft' : 'blades', x: x + across * cos + along * sin, y: y - 0.03, z: z - across * sin + along * cos,
      turn: c(67) * 6.28, size: (pit ? 0.55 : 0.6) + c(68) * (0.35 + much * 0.35), tint: c(69), flower: 0
    });
  }
  return plants;
}

// Returns { pits, beds } for trees [{ x, y, z, scale, pitRot?, pitS?, grate? }]
function treeFeet(trees, blockAt) {
  const pits = [], beds = [];
  for (const tree of trees) {
    const pit = pitOf(tree, blockAt);
    if (pit) pits.push(pit);
    if (!pit?.grate) beds.push({ x: tree.x, y: pit?.y ?? tree.y, z: tree.z, trunk: 0.14 + (tree.scale ?? 1) * 0.3, pit, grow: footGrass });
  }
  return { pits, beds };
}

export { treeFeet, footGrass, pitOf };
