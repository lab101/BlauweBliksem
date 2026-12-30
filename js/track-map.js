// The desert circuit: everything about the map that is a choice, in metres. The other track-*.js files read it from here.
// x runs east, z south, the lap goes along +x over the main straight
const TRACK = {
  name: 'Desert Circuit',
  // Where the road would turn without its curves, with the radius of each and the height there
  corners: [
    { x: 640, z: 300, r: 125, y: 8 },
    { x: 645, z: 15, r: 88, y: 12 },
    { x: 935, z: -150, r: 115, y: 17 },
    { x: 875, z: -500, r: 175, y: 25 },
    { x: 425, z: -575, r: 150, y: 20 },
    { x: 330, z: -255, r: 72, y: 9 },
    { x: 65, z: -120, r: 92, y: 7 },
    { x: -115, z: -560, r: 34, y: 27 },
    { x: -330, z: -75, r: 105, y: 11 },
    { x: -625, z: -150, r: 130, y: 6 },
    { x: -650, z: 300, r: 135, y: 7 }
  ],
  halfWidth: 7,
  start: { x: 20, z: 300 },
  grid: { back: 14, side: 2.6 }, // the player's place behind the line
  kerb: { width: 1.35, height: 0.05, from: 1 / 290 }, // along bends sharper than this
  verge: 7, // m of gravel beside the road that is part of its mesh
  runOff: { straight: 7, bend: 24, inside: 9 }, // from the edge of the road to the barrier
  camber: { gain: 5.5, most: 0.065 },
  pit: { from: -190, to: 210, lane: 9, building: { x: 10, z: 268, long: 176, deep: 17 } },
  // The land with its own fine ground; the desert goes on around it
  land: { minX: -1050, maxX: 1250, minZ: -960, maxZ: 760, cell: 2 },

  // Rock formations: place, radius, height, how flat their tops are
  rocks: [
    { kind: 'butte', x: 130, z: -330, r: 46, h: 58, seed: 3 },
    { kind: 'butte', x: 690, z: -300, r: 60, h: 66, seed: 8 },
    { kind: 'spire', x: 775, z: -250, r: 14, h: 52, seed: 21 },
    { kind: 'butte', x: -430, z: -420, r: 72, h: 78, seed: 13 },
    { kind: 'spire', x: -300, z: -520, r: 15, h: 60, seed: 30 },
    { kind: 'spire', x: -338, z: -492, r: 10, h: 38, seed: 31 },
    { kind: 'arch', x: 1095, z: -330, r: 44, h: 40, turn: 1.25, seed: 5 },
    { kind: 'butte', x: 1090, z: 180, r: 70, h: 74, seed: 17 },
    { kind: 'butte', x: -900, z: 140, r: 66, h: 88, seed: 25 },
    { kind: 'butte', x: 300, z: -830, r: 76, h: 92, seed: 41 },
    { kind: 'mesa', x: -1500, z: -1500, r: 420, h: 230, seed: 51 },
    { kind: 'mesa', x: -500, z: -2300, r: 520, h: 270, seed: 52 },
    { kind: 'mesa', x: 900, z: -2100, r: 330, h: 240, seed: 53 },
    { kind: 'spire', x: 1330, z: -1950, r: 60, h: 250, seed: 54 },
    { kind: 'mesa', x: 2300, z: -1500, r: 480, h: 290, seed: 55 },
    { kind: 'mesa', x: 2700, z: 100, r: 380, h: 250, seed: 56 },
    { kind: 'butte', x: 2050, z: 520, r: 150, h: 210, seed: 57 },
    { kind: 'mesa', x: 2400, z: 1700, r: 560, h: 300, seed: 58 },
    { kind: 'mesa', x: 300, z: 2500, r: 640, h: 260, seed: 59 },
    { kind: 'mesa', x: -1700, z: 1900, r: 480, h: 280, seed: 60 },
    { kind: 'mesa', x: -2500, z: 300, r: 420, h: 250, seed: 61 },
    { kind: 'butte', x: -1900, z: -450, r: 170, h: 200, seed: 62 },
    { kind: 'mesa', x: -3300, z: -1900, r: 700, h: 380, seed: 63 },
    { kind: 'mesa', x: 3800, z: -2900, r: 800, h: 420, seed: 64 },
    { kind: 'mesa', x: 800, z: -4300, r: 900, h: 430, seed: 65 }
  ],

  // What stands along the road: s is the share of the lap, side 1 is left and -1 right, off is m from the edge
  buildings: {
    grandstands: [{ x: 60, z: 352, long: 150 }, { x: -150, z: 352, long: 90 }, { x: 760, z: 300, long: 80, turn: Math.PI / 2 }],
    waterTowers: [{ x: -96, z: 205 }, { x: -470, z: -260 }],
    windPumps: [{ x: 250, z: -40 }, { x: -745, z: -290 }, { x: 1010, z: -20 }],
    gasStation: { x: -300, z: 212, turn: 0 },
    tanks: [{ x: 160, z: 215 }, { x: 173, z: 217 }],
    trucks: [{ x: 60, z: 226, turn: 1.45, color: 0x1f5fae }, { x: 72, z: 225, turn: 1.6, color: 0xb63a22 }, { x: -42, z: 228, turn: 1.52, color: 0xd9a12a }],
    bridges: [{ s: 0.305, name: 'BLAUWE BLIKSEM' }, { s: 0.915, name: 'DUSTLINE' }]
  },

  // One warm sun that never moves: everything that stands still has its light baked for it
  light: {
    sun: { elevation: 31, turn: -13 }, // degrees above the horizon, and from south to west
    sunColor: 0xffdfb4, sunPower: 6.1,
    sky: 0x9dbfe8, skyPower: 1.75, ground: 0xb57a4c, groundPower: 1.15,
    environment: 0.8,
    haze: { color: 0xe6cba6, density: 0.000135 },
    far: { tone: [0.86, 0.66, 0.47], sky: 0.42, start: 260, grow: 2600, plain: 0.42, pale: 0.6 },
    look: { exposure: 1.02, contrast: 1.1, saturation: 1.12, balance: [1.04, 1, 0.945], bloom: 0.06, threshold: 2.6 },
    clouds: { cover: 0.3, density: 0.34 }
  }
};

export { TRACK };
