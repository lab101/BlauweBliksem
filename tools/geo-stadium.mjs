// The stadium of the game, on the western rail yards at Hudson Yards. Metres in the frame of geo-base.mjs.
// half: half the size of the dirt floor; corner: its rounding; stands: how deep the stands around it are.
// Surveyed buildings and trees inside `clear` [minX, minZ, maxX, maxZ] are left out by build-buildings.py and build-trees.py.
// jumps: [x from the middle, z from the middle, turned a quarter, height, ramp, gap, half width, cars to crush, top flat]
export const STADIUM = {
  name: 'Monster Arena',
  x: -1819, z: 843, half: [86, 64], corner: 34, stands: 24, gate: 9,
  clear: [[-1932, 752, -1706, 934], [-1946, 834, -1692, 852]],
  jumps: [
    [40, 0, 0, 2.3, 12, 12, 7, 5, 0],
    [-32, 0, 0, 3.1, 14, 16, 7, 6, 0],
    [30, 40, 0, 3.6, 16, 14, 8, 0, 1],
    [-34, 40, 0, 2.2, 11, 10, 7, 4, 0],
    [36, -40, 0, 2.6, 12, 12, 8, 0, 1]
  ],
  // Rows of small bumps: [x, z, length, half width, height, from top to top]
  bumps: [[-34, -40, 54, 7, 0.75, 9]]
};
