import * as THREE from 'three/webgpu';
import { ball, block, hoop, knob, piece, pipe, place, rod, smallDial, switches, vent } from './cockpit-parts.js';
import { print } from './cockpit-prints.js';
import { limb, pillow } from './cockpit-shapes.js';
import { SKIN } from './cockpit-skins.js';

// What lies on, hangs over and is built into a dashboard. s: the vehicle's spec, d: { L, R, M, y, front, top }:
// the left and right end of the dashboard, its middle, the height of its top, and z of its front and of its top there
const cup = ([x, y, z], hex = 0xf3efe6, sleeve = 0x9a6a3a) => [
  piece(new THREE.CylinderGeometry(0.036, 0.028, 0.11, 20).translate(x, y + 0.055, z), hex), piece(new THREE.CylinderGeometry(0.0345, 0.0315, 0.045, 20).translate(x, y + 0.052, z), sleeve),
  piece(new THREE.CylinderGeometry(0.0385, 0.0385, 0.012, 20).translate(x, y + 0.115, z), 0x2a2522)
];

const cone = ([x, y, z], scoop, size = 1) => [
  piece(new THREE.ConeGeometry(0.022 * size, 0.07 * size, 14).rotateX(Math.PI).translate(x, y + 0.035 * size, z), 0xd99a4e), ball(0.026 * size, [x, y + 0.08 * size, z], scoop, { gloss: 0.5 }), ball(0.008 * size, [x, y + 0.108 * size, z], 0xd3202a, { gloss: 0.9 })
];

const EXTRAS = {
  vents: (s, { L, R, M, y, front }) => [L - 0.13, M + 0.09, M - 0.09, R + 0.13].flatMap((x) => vent([x, y - 0.085, front], 0.13, 0.062, s.dash, { trim: s.metal })),
  roundVents: (s, { L, R, M, y, front }) => [L - 0.1, M + 0.06, M - 0.06, R + 0.11].flatMap((x) => vent([x, y - 0.08, front], 0, 0.082, s.lower, { round: true, trim: s.metal })),
  hexVents: (s, { L, R, M, y, front }) => [L - 0.1, M + 0.055, M - 0.055, R + 0.13, R + 0.24].flatMap((x) => [
    piece(place(new THREE.TorusGeometry(0.042, 0.006, 6, 6), [x, y - 0.075, front - 0.004]), s.trim, { gloss: 0.6 }), piece(place(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6), [x, y - 0.075, front + 0.006]), 0x050506),
    ...[-0.016, 0, 0.016].map((k) => block([0.055, 0.004, 0.012], [x, y - 0.075 + k, front - 0.002], s.dash))
  ]),
  radio: (s, { M, y: high, front }, y = high + (s.extras.includes('toggles') ? 0.012 : 0)) => [
    pillow([0.215, 0.066, 0.03], [M, y - 0.176, front + 0.004], 0x0c0d10, { r: 0.008, k: 3, gloss: 0.55 }), print(s.trim === 0xc9ccd0 ? 'tuner' : 'radio', [0.122, 0.0205], [M, y - 0.164, front - 0.012], { glow: 0.8 }),
    ...[-1, 1].flatMap((side) => [knob(0.0165, 0.008, [M + side * 0.085, y - 0.176, front - 0.014], s.metal, { gloss: 0.9 }), knob(0.0135, 0.022, [M + side * 0.085, y - 0.176, front - 0.021], 0x1a1c20, { gloss: 0.5 }), block([0.002, 0.008, 0.002], [M + side * 0.085, y - 0.169, front - 0.0325], 0xe9edf0, { glow: 0.5, r: 0.0008 })]),
    ...Array.from({ length: 6 }, (_, i) => pillow([0.0175, 0.012, 0.008], [M + (i - 2.5) * 0.0205, y - 0.193, front - 0.013], 0x23262b, { r: 0.003, k: 2, gloss: 0.45 }))
  ],
  screen: (s, { M, y, front }) => [pillow([0.262, 0.146, 0.02], [M, y + 0.047, front + 0.052], 0x07080a, { r: 0.0095, k: 3, gloss: 0.72, turn: [-0.12, 0] }), print('map', [0.244, 0.122], [M, y + 0.0485, front + 0.0412], { glow: 0.95, turn: [-0.12, 0] }), limb([[M, y - 0.01, front + 0.075], [M, y + 0.03, front + 0.064]], [[0.12, 0.02], [0.1, 0.014]], 0x101215, {})],
  tallScreen: (s, { M, y, front }) => [pillow([0.196, 0.226, 0.022], [M, y - 0.282, front - 0.012], 0x07080a, { r: 0.0105, k: 3, gloss: 0.75, turn: [0.45, 0] }), print('media', [0.178, 0.2], [M, y - 0.2765, front - 0.0226], { glow: 0.9, turn: [0.45, 0] })],
  pods: (s, { M, y, front }) => [0, 1, 2].flatMap((i) => [knob(0.044, 0.07, [M + 0.1 - i * 0.1, y + 0.035, front + 0.07], 0x0c0d0f, { gloss: 0.4 }), ...smallDial([M + 0.1 - i * 0.1, y + 0.036, front + 0.028], 0.036, [0.6, -0.5, 1.2][i], { rim: s.metal })]),
  lever: (s, { M, y, front }) => [block([0.17, 0.04, 0.34], [M, y - 0.45, front - 0.24], s.lower), rod([M, y - 0.44, front - 0.22], [M, y - 0.34, front - 0.25], 0.008, s.metal, { gloss: 0.8 }), ball(0.026, [M, y - 0.33, front - 0.252], s.trim, { gloss: 0.6 })],
  columnLever: (s, { y, front }) => [rod([-0.05, y - 0.13, front - 0.05], [-0.27, y - 0.07, front - 0.1], 0.007, s.metal, { gloss: 0.9 }), ball(0.016, [-0.275, y - 0.068, front - 0.101], 0xe8dcc0, { gloss: 0.6 })],
  startButton: (s, { y, front }) => [knob(0.0265, 0.016, [-0.27, y - 0.142, front - 0.008], s.metal, { gloss: 0.9 }), print('start', [0.043, 0.043], [-0.27, y - 0.142, front - 0.0168], { round: true, glow: 0.7 })],
  jetSwitches: (s, { M, y, front }) => [block([0.22, 0.05, 0.02], [M, y - 0.14, front - 0.004], 0x1a1c20), ...switches([M + 0.08, y - 0.14, front - 0.016], 6, [0xd8dce0, 0xd8dce0, 0xd01818]), pipe([[M + 0.03, y - 0.17, front - 0.02], [M + 0.02, y - 0.14, front - 0.05], [M - 0.03, y - 0.12, front - 0.05], [M - 0.04, y - 0.12, front - 0.02]], 0.004, 0xd01818)],
  toggles: (s, { M, y: high, front }, y = high - (s.extras.includes('radio') ? 0.075 : 0)) => [block([0.28, 0.125, 0.012], [M, y - 0.19, front - 0.002], s.metal, { gloss: 0.7, skin: SKIN.brushed }), ...[0, 1, 2, 3, 4].flatMap((i) => [knob(0.011, 0.01, [M + 0.1 - i * 0.05, y - 0.175, front - 0.012], 0x303338), rod([M + 0.1 - i * 0.05, y - 0.175, front - 0.014], [M + 0.1 - i * 0.05, y - 0.175 + (i % 2 ? 0.016 : -0.014), front - 0.04], 0.0042, 0xe9edf0, { gloss: 0.9 }), ball(0.005, [M + 0.1 - i * 0.05, y - 0.148, front - 0.009], [0x3cff6a, 0xff3b2c, 0xffb300][i % 3], { glow: 2 })]), print('toggles', [0.256, 0.04], [M, y - 0.231, front - 0.0095], { glow: 0.05 })],
  fireHandle: (s, { R, y, front }) => [block([0.12, 0.05, 0.01], [R + 0.28, y - 0.16, front - 0.002], 0xffffff), hoop(0.03, 0.007, [R + 0.28, y - 0.165, front - 0.03], 0xe01818, { gloss: 0.7 })],
  cage: (s, { L, R, y, top }) => [...[L - 0.04, R + 0.04].flatMap((x) => [pipe([[x, y - 0.3, top - 0.12], [x, y + 0.2, top - 0.3], [x * 0.94, 0.33, 0.28], [x * 0.94, 0.35, -0.5]], 0.026, s.trim, { gloss: 0.6 })]), rod([L - 0.08, 0.335, 0.27], [R + 0.08, 0.335, 0.27], 0.024, s.trim, { gloss: 0.6 }), rod([L - 0.04, y + 0.13, top - 0.26], [L - 0.04, y - 0.2, -0.4], 0.022, s.trim, { gloss: 0.6 })],
  dice: (s, { M }) => [[0.018, -0.02, 0xf2f2f2, 0x111111], [-0.022, 0.012, 0xd3202a, 0xffffff]].flatMap(([dx, dy, hex, dot]) => {
    const at = [M + dx, 0.035 + dy, 0.52];
    return [rod([M, 0.17, 0.53], [at[0], at[1] + 0.02, at[2]], 0.0012, 0xeeeeee), block([0.034, 0.034, 0.034], at, hex, { r: 0.007, turn: [0, 0.3] }), ...[[0, 0], [0.009, 0.009], [-0.009, -0.009]].map(([a, b]) => ball(0.0035, [at[0] + a, at[1] + b, at[2] - 0.017], dot))];
  }),
  tree: (s, { M }) => [rod([M, 0.17, 0.53], [M, 0.075, 0.53], 0.001, 0xeeeeee), ...[0, 1, 2].map((i) => piece(new THREE.ConeGeometry(0.017 + i * 0.006, 0.03, 4).scale(1, 1, 0.2).translate(M, 0.06 - i * 0.019, 0.53), 0x1f9d4a)), block([0.007, 0.014, 0.004], [M, -0.002, 0.53], 0x6b4a2a)],
  taxiMeter: (s, { M, y, front }) => [pillow([0.185, 0.094, 0.075], [M, y + 0.054, front + 0.092], 0x101113, { r: 0.01, k: 3, gloss: 0.42 }), print('meter', [0.168, 0.084], [M, y + 0.054, front + 0.0538], { glow: 0.95 }), limb([[M, y - 0.005, front + 0.1], [M, y + 0.015, front + 0.1]], [[0.08, 0.05], [0.08, 0.05]], 0x17181b)],
  licence: (s, { R, y, front }) => [pillow([0.212, 0.122, 0.01], [R + 0.27, y - 0.262, front - 0.004], 0x0f1012, { r: 0.004, k: 2, gloss: 0.6, turn: [-0.2, 0] }), print('licence', [0.196, 0.1093], [R + 0.27, y - 0.2612, front - 0.0098], { turn: [-0.2, 0], glow: 0.05 })],
  cup: (s, { M, y, front }) => [block([0.12, 0.03, 0.12], [M - 0.02, y - 0.36, front - 0.09], s.lower), ...cup([M - 0.02, y - 0.345, front - 0.1])],
  laptop: (s, { M, y, front }) => {
    const turn = [0.2, 0.25], keys = [Math.PI / 2 + 0.12, 0.25];
    return [
      limb([[M - 0.05, y - 0.62, front - 0.1], [M - 0.05, y - 0.24, front - 0.13]], [[0.04, 0.04], [0.034, 0.034]], 0x2a2d31, { square: 2, gloss: 0.5 }), pillow([0.19, 0.17, 0.014], [M - 0.05, y - 0.236, front - 0.14], 0x3a3e44, { r: 0.006, k: 2, turn: [-Math.PI / 2 + 0.12, 0.25], gloss: 0.6 }),
      pillow([0.31, 0.21, 0.024], [M - 0.05, y - 0.214, front - 0.16], 0x1b1d21, { r: 0.0115, k: 3, turn: [-Math.PI / 2 + 0.12, 0.25] }), print('keys', [0.27, 0.0928], [M - 0.043, y - 0.2035, front - 0.135], { turn: keys, glow: 0.12 }), pillow([0.09, 0.055, 0.003], [M - 0.068, y - 0.194, front - 0.222], 0x2a2d32, { r: 0.0014, k: 2, turn: [-Math.PI / 2 + 0.12, 0.25] }),
      pillow([0.31, 0.206, 0.018], [M - 0.07, y - 0.095, front - 0.055], 0x141619, { r: 0.0085, k: 3, turn }), print('laptop', [0.279, 0.1813], [M - 0.0722, y - 0.0932, front - 0.0645], { turn, glow: 0.85 })
    ];
  },
  sirenBox: (s, { L, y, front }) => [pillow([0.172, 0.066, 0.035], [L - 0.17, y - 0.243, front - 0.004], 0x0c0e11, { r: 0.007, k: 2, gloss: 0.45 }), print('siren', [0.159, 0.053], [L - 0.17, y - 0.243, front - 0.0225], { glow: 0.7 })],
  handset: (s, { M, y, front }) => [block([0.05, 0.085, 0.035], [M + 0.13, y - 0.24, front - 0.03], 0x0a0b0d, { r: 0.014 }), ...[0, 1, 2, 3].map((i) => block([0.03, 0.003, 0.003], [M + 0.13, y - 0.215 - i * 0.008, front - 0.049], 0x3a3e44)), pipe(Array.from({ length: 22 }, (_, i) => [M + 0.13 + Math.cos(i * 1.6) * 0.008 - i * 0.003, y - 0.285 - Math.sin(i / 21 * Math.PI) * 0.09, front - 0.03 + Math.sin(i * 1.6) * 0.008]), 0.0035, 0x0a0b0d)],
  grabBar: (s, { R, y, front }) => [pipe([[R + 0.4, y - 0.07, front + 0.01], [R + 0.39, y - 0.07, front - 0.045], [R + 0.1, y - 0.07, front - 0.045], [R + 0.09, y - 0.07, front + 0.01]], 0.013, 0x101113)],
  compass: (s, { M, y, front }) => [knob(0.04, 0.03, [M, y + 0.02, front + 0.12], 0x14161a), ball(0.034, [M, y + 0.045, front + 0.12], 0xdfe6c8, { gloss: 0.95 }), block([0.006, 0.05, 0.003], [M, y + 0.047, front + 0.087], 0xd3202a)],
  busPanel: (s, { L, y, front }) => [pillow([0.345, 0.215, 0.03], [L - 0.2, y - 0.08, front - 0.055], 0x2a2f35, { r: 0.012, k: 3, turn: [0.3, -0.5], gloss: 0.4 }), print('busKeys', [0.32, 0.192], [L - 0.2076, y - 0.0752, front - 0.0688], { turn: [0.3, -0.5], glow: 0.55 }), pillow([0.09, 0.17, 0.024], [-0.29, y - 0.115, front + 0.002], 0x23272c, { r: 0.008, k: 2 }), print('gear', [0.076, 0.152], [-0.29, y - 0.115, front - 0.0112], { glow: 0.55 })],
  fareBox: (s, { y, front }) => [pillow([0.25, 0.77, 0.25], [-0.72, y - 0.25, front + 0.05], 0x8f979e, { r: 0.018, k: 4, gloss: 0.62, skin: SKIN.brushed }), pillow([0.2, 0.145, 0.016], [-0.72, y + 0.035, front - 0.078], 0x0c0e11, { r: 0.007, k: 2, gloss: 0.6 }), print('fare', [0.186, 0.124], [-0.72, y + 0.035, front - 0.0865], { glow: 0.8 }), pillow([0.12, 0.03, 0.014], [-0.72, y - 0.075, front - 0.078], 0x0a0b0d, { r: 0.006, k: 2 }), block([0.09, 0.004, 0.012], [-0.72, y - 0.075, front - 0.082], 0x000000), pillow([0.15, 0.19, 0.012], [-0.72, y - 0.24, front - 0.077], 0x7b838a, { r: 0.005, k: 2, gloss: 0.6 }), knob(0.01, 0.008, [-0.67, y - 0.24, front - 0.085], 0xd5dade, { gloss: 0.9 })],
  doorLever: (s, { L, y, front }) => [block([0.08, 0.05, 0.1], [L - 0.07, y + 0.01, front - 0.24], 0x1a1c20), rod([L - 0.07, y + 0.02, front - 0.24], [L - 0.09, y + 0.12, front - 0.27], 0.009, 0xc9ccd0, { gloss: 0.8 }), ball(0.024, [L - 0.09, y + 0.13, front - 0.272], 0xd01818, { gloss: 0.7 })],
  busMirror: () => [block([0.52, 0.15, 0.03], [-0.55, 0.42, 0.75], 0x14161a), block([0.49, 0.125, 0.006], [-0.55, 0.42, 0.732], 0xaab8c4, { gloss: 1 })],
  hula: (s, { M, y, front }) => { const x = M - 0.17, z = front + 0.13; return [knob(0.022, 0.012, [x, y + 0.012, z], 0x4a2f1c, { turn: [Math.PI / 2, 0] }), piece(new THREE.ConeGeometry(0.03, 0.05, 14, 1).translate(x, y + 0.045, z), 0x9fc24a), ball(0.014, [x, y + 0.08, z], 0x9a6a48, { scale: [1, 1.5, 0.8] }), hoop(0.016, 0.005, [x, y + 0.092, z], 0xff5fa2, { turn: [Math.PI / 2, 0] }), ball(0.014, [x, y + 0.112, z], 0x9a6a48), ball(0.016, [x, y + 0.115, z + 0.004], 0x1b1210), rod([x, y + 0.092, z], [x + 0.03, y + 0.075, z - 0.01], 0.004, 0x9a6a48), rod([x, y + 0.092, z], [x - 0.032, y + 0.1, z - 0.01], 0.004, 0x9a6a48)]; },
  clipboard: (s, { M, y, top }) => [block([0.17, 0.006, 0.24], [M - 0.12, y + 0.014, top - 0.17], 0x8a5a30, { turn: [0, 0.3] }), block([0.155, 0.004, 0.21], [M - 0.121, y + 0.019, top - 0.175], 0xf7f5ee, { turn: [0, 0.3] }), ...[0, 1, 2, 3, 4].map((i) => block([0.1, 0.002, 0.006], [M - 0.12, y + 0.022, top - 0.11 - i * 0.028], 0x8a929a, { turn: [0, 0.3] })), block([0.06, 0.014, 0.022], [M - 0.09, y + 0.024, top - 0.07], 0xc9ccd0, { gloss: 0.8, turn: [0, 0.3] })],
  parcels: (s, { R, y, front }) => [[0.32, 0.22, 0.28, 0, 0xb98a55], [0.22, 0.15, 0.2, 0.185, 0xcaa06c]].flatMap(([w, h, d, up, hex]) => [block([w, h, d], [R + 0.33, y - 0.42 + up, front - 0.35], hex, { r: 0.004, turn: [0, up ? 0.4 : 0.1] }), block([w + 0.002, h + 0.002, 0.04], [R + 0.33, y - 0.42 + up, front - 0.35], 0xe4d3a8, { r: 0.004, turn: [0, up ? 0.4 : 0.1] })]),
  phone: (s, { M, y, front }) => [limb([[M + 0.12, y - 0.004, front + 0.09], [M + 0.12, y + 0.03, front + 0.06], [M + 0.12, y + 0.07, front + 0.036]], [[0.05, 0.03], [0.018, 0.014], [0.03, 0.012]], 0x15171a, { steps: 4 }), pillow([0.078, 0.155, 0.011], [M + 0.12, y + 0.08, front + 0.0255], 0x0a0b0d, { r: 0.005, k: 2, gloss: 0.75 }), print('phone', [0.0715, 0.143], [M + 0.12, y + 0.08, front + 0.0196], { glow: 0.65 })],
  duck: (s, { M, y, front }) => [ball(0.03, [M - 0.13, y + 0.03, front + 0.13], 0xffd21f, { scale: [0.85, 0.75, 1.1], gloss: 0.7 }), ball(0.02, [M - 0.13, y + 0.064, front + 0.113], 0xffd21f, { gloss: 0.7 }), ball(0.009, [M - 0.13, y + 0.06, front + 0.092], 0xff7a1a, { scale: [1.2, 0.5, 1] }), ball(0.003, [M - 0.122, y + 0.07, front + 0.095], 0x111111), ball(0.003, [M - 0.138, y + 0.07, front + 0.095], 0x111111)],
  snacks: (s, { R, y, front }) => [block([0.1, 0.15, 0.05], [R + 0.28, y - 0.37, front - 0.12], 0xe23b2e, { turn: [0.2, 0.3] }), block([0.075, 0.05, 0.052], [R + 0.28, y - 0.36, front - 0.122], 0xffd84a, { turn: [0.2, 0.3] })],
  wood: (s, { L, R, y, front }) => [block([L - R - 0.04, 0.004, 0.014], [(L + R) / 2, y - 0.127, front - 0.003], s.metal, { gloss: 0.9 })],
  clock: (s, { M, y, front }) => smallDial([M, y - 0.078, front - 0.012], 0.024, 0.8, { face: 0xf5f2e8, ink: 0x1c2026, needle: 0x1c2026, rim: s.metal }),
  cones: (s, { M, y, front }) => [0xfff3e6, 0xff8fc0, 0x8fd9c8].flatMap((hex, i) => cone([M - 0.05 - i * 0.07, y, front + 0.12], hex, 1.15)),
  chimes: (s, { M, y, front }) => [block([0.2, 0.08, 0.02], [M, y - 0.17, front - 0.002], 0xfff3e6), ...[0xff5fa2, 0xffd76a, 0x8fd9c8, 0xa9c8ff, 0xffa06a].map((hex, i) => ball(0.014, [M + 0.07 - i * 0.035, y - 0.17, front - 0.016], hex, { glow: 0.7, gloss: 0.7 }))],
  sprinkles: (s, { L, R, y, front }) => Array.from({ length: 70 }, (_, i) => { const u = (i * 0.618) % 1, v = (i * 0.381) % 1; return block([0.02, 0.006, 0.004], [R + 0.03 + u * (L - R - 0.06), y - 0.23 - v * 0.17, front + 0.008 + v * 0.035], [0xff5fa2, 0x8fd9c8, 0xffd76a, 0xa9c8ff, 0xffffff][i % 5], { r: 0.002, turn: [0, 0, i * 1.3] }); }),
  jar: (s, { M, y, front }) => [piece(new THREE.CylinderGeometry(0.032, 0.03, 0.07, 18).translate(M + 0.09, y + 0.035, front + 0.12), 0xffe3f0, { gloss: 0.95 }), knob(0.034, 0.012, [M + 0.09, y + 0.076, front + 0.12], 0xff5fa2, { turn: [Math.PI / 2, 0] })]
};

export { EXTRAS };
