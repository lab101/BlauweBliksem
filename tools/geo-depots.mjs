// The depots of the firms whose trucks drive through the game, on free lots along the avenues. Metres in the frame of geo-base.mjs.
// x: the curb in front; z: the middle of the lot; side: -1 when the lot is east of its avenue, 1 when west of it.
// Surveyed buildings and trees inside clearOf() are left out by build-buildings.py and build-trees.py.
export const DEPOTS = [
  { firm: 'bananas', name: 'Big Bend Bananas', x: -1398, z: 517.5, side: -1 },
  { firm: 'gravel', name: 'Rock & Roll Gravel', x: -1398, z: 1940, side: -1 },
  { firm: 'pianos', name: 'Heavy Notes Piano Movers', x: -1145, z: -368, side: 1 },
  { firm: 'concrete', name: 'Dizzy Concrete', x: 828, z: 437, side: 1 },
  { firm: 'parcel', name: 'Speedy Snail Parcels', x: 1274, z: 2731, side: 1 },
  { firm: 'garbage', name: 'Rubbish & Sons', x: 1956, z: 2342, side: 1 }
];
export const LOT = { half: 17, deep: 29 };
const clearOf = ({ x, z, side }) => [Math.min(x - side * 2, x - side * LOT.deep), z - LOT.half, Math.max(x - side * 2, x - side * LOT.deep), z + LOT.half];
export const DEPOT_CLEAR = DEPOTS.map(clearOf);
