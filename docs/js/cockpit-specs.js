// What one sees from the driver's seat of every vehicle. Metres; x is to the left, y up and z ahead.
// eye: in the car; down: how far the driver looks down (rad); wide: half the cabin; sill: how far below the eye the dashboard lies
const COCKPITS = {
  sports: {
    eye: [0.34, 1.06, 0.05], wide: 0.72, sill: 0.24, dash: 0x15161a, lower: 0x0e0f12, trim: 0xb3121d, metal: 0xaab0b6,
    wheel: { style: 'sport', r: 0.18, stitch: 0xd22a2a, metal: 0xc3c8cd }, gauge: 0.235, bonnet: { y: -0.175, long: 1.25, drop: 0.2, scoop: true },
    extras: ['pods', 'roundVents', 'screen', 'lever', 'startButton']
  },
  supercar: {
    eye: [0.36, 0.98, 0.15], wide: 0.76, sill: 0.22, dash: 0x101114, lower: 0x0b0c0e, trim: 0xffb300, metal: 0x34383e,
    wheel: { style: 'sport', r: 0.175, stitch: 0xffb300, metal: 0x2b2f34, hex: 0x202226 }, gauge: 0.25, square: true, bonnet: { y: -0.155, long: 0.8, drop: 0.3 },
    extras: ['hexVents', 'jetSwitches', 'startButton', 'tallScreen']
  },
  taxi: {
    eye: [0.37, 1.2, 0.05], wide: 0.76, sill: 0.25, dash: 0x2b2a2a, lower: 0x1d1c1c, trim: 0x55504a, metal: 0x8a8d90,
    wheel: { style: 'four', r: 0.19, hex: 0x201f1f, hub: 0x262525 }, gauge: 0.26, square: true, bonnet: { y: -0.185, long: 1.25, drop: 0.12 },
    extras: ['vents', 'radio', 'taxiMeter', 'licence', 'tree', 'cup']
  },
  scooter: { eye: [0, 1.62, -0.12], down: 0.47, bars: true, gauge: 0.17 },
  monster: {
    eye: [0.42, 2.62, 0.25], wide: 0.8, sill: 0.27, dash: 0x2a2d31, lower: 0x17191c, trim: 0xf0b400, metal: 0xb9bfc5,
    wheel: { style: 'sport', r: 0.18, hex: 0x141517, metal: 0xf0b400, badge: 0xffffff, bolt: true }, gauge: 0.27, bonnet: { y: -0.205, long: 1.45, drop: 0.1, scoop: true, blower: true },
    extras: ['cage', 'toggles', 'fireHandle', 'pods', 'dice']
  },
  police: {
    eye: [0.36, 1.2, 0.05], wide: 0.76, sill: 0.25, dash: 0x16181c, lower: 0x0f1114, trim: 0x3b4149, metal: 0x7d858d,
    wheel: { style: 'three', r: 0.19 }, gauge: 0.25, bonnet: { y: -0.185, long: 1.2, drop: 0.12 },
    extras: ['vents', 'laptop', 'sirenBox', 'handset', 'cup']
  },
  suv: {
    eye: [0.4, 1.52, 0], wide: 0.76, sill: 0.27, dash: 0x33372c, lower: 0x1d2019, trim: 0x8c8f7a, metal: 0x787e70, upright: true,
    wheel: { style: 'three', r: 0.19, hex: 0x1a1b18 }, gauge: 0.24, bonnet: { y: -0.205, long: 1.4, drop: 0.05, flat: true },
    extras: ['roundVents', 'grabBar', 'radio', 'toggles', 'compass']
  },
  bus: {
    eye: [0.72, 2.3, 4.3], wide: 1.24, sill: 0.42, dash: 0x3a4047, lower: 0x23272c, trim: 0x59626b, metal: 0x9da5ad, tall: true,
    wheel: { style: 'bus', r: 0.265, tube: 0.016, hex: 0x141618 }, gauge: 0.27,
    extras: ['busPanel', 'fareBox', 'doorLever', 'busMirror', 'vents']
  },
  pickup: {
    eye: [0.42, 1.5, 0.1], wide: 0.8, sill: 0.26, dash: 0x5a3a26, lower: 0x2e2019, trim: 0xc9ccd0, metal: 0xc9ccd0, upright: true,
    wheel: { style: 'two', r: 0.2, tube: 0.012, hex: 0xe8dcc0, hub: 0x5a3a26, metal: 0xd5d8db }, gauge: 0.3, wideGauge: true, bonnet: { y: -0.195, long: 1.5, drop: 0.08, ridge: true },
    extras: ['vents', 'radio', 'dice', 'columnLever', 'hula']
  },
  van: {
    eye: [0.42, 1.78, 0.75], wide: 0.82, sill: 0.33, dash: 0x4a4e54, lower: 0x2d3035, trim: 0x34383d, metal: 0x8b9298, tall: true,
    wheel: { style: 'four', r: 0.2 }, gauge: 0.25, square: true, bonnet: { y: -0.38, long: 0.8, drop: 0.35 },
    extras: ['vents', 'radio', 'clipboard', 'parcels', 'cup', 'phone']
  },
  minivan: {
    eye: [0.4, 1.42, 0.35], wide: 0.78, sill: 0.28, dash: 0x6d6a64, lower: 0x4b4945, trim: 0x8f8b83, metal: 0xa3a7ab,
    wheel: { style: 'three', r: 0.19, hex: 0x3b3936, hub: 0x45433f }, gauge: 0.26, square: true, bonnet: { y: -0.31, long: 0.95, drop: 0.25 },
    extras: ['vents', 'radio', 'duck', 'cup', 'snacks']
  },
  sedan: {
    eye: [0.36, 1.17, 0.05], wide: 0.75, sill: 0.25, dash: 0x1b2029, lower: 0x14171d, trim: 0x7a4a28, metal: 0xc0c6cc,
    wheel: { style: 'three', r: 0.185, metal: 0xc0c6cc }, gauge: 0.25, bonnet: { y: -0.185, long: 1.2, drop: 0.14 },
    extras: ['wood', 'vents', 'screen', 'clock', 'lever']
  },
  icecream: {
    eye: [0.42, 1.78, 0.8], wide: 0.86, sill: 0.32, dash: 0xffd3e2, lower: 0xf7a9c6, trim: 0x8fd9c8, metal: 0xe9edf0, tall: true,
    wheel: { style: 'two', r: 0.2, tube: 0.013, hex: 0xfff3e6, hub: 0xff8fc0, metal: 0xe9edf0 }, gauge: 0.26, bonnet: { y: -0.37, long: 0.8, drop: 0.3 },
    extras: ['roundVents', 'cones', 'chimes', 'sprinkles', 'jar']
  }
};

export { COCKPITS };
