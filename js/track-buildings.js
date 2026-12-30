import * as THREE from 'three/webgpu';
import { Model, meshOf } from './track-model.js';
import { hash } from './track-noise.js';
import { BRANDS, pictureAt } from './track-signs.js';

const STEEL = { rough: 0.55, metal: 0.7, wear: 0.45 }, PAINTED = { rough: 0.55, wear: 0.5 }, CONCRETE = { rough: 0.92, wear: 0.55, pattern: 'concrete' }, PLASTER = { rough: 0.95, wear: 0.6, pattern: 'plaster' },
  SHEET = { rough: 0.6, metal: 0.3, wear: 0.7, pattern: 'corrugated' }, WOOD = { rough: 0.95, wear: 0.4, pattern: 'planks' }, GLASS = { rough: 0.08, wear: 0.05 }, RUBBER = { rough: 0.92, wear: 0.4 };

// A building in the making: its parts, and its boards with pictures
class Site {
  constructor() {
    this.parts = new Model();
    this.boards = new Model();
  }

  at(x, y, z, build, o) {
    this.parts.at(x, y, z, () => this.boards.at(x, y, z, build, o), o);
    return this;
  }

  // A picture on a board: from its lower left corner, as seen by who reads it
  board(from, along, up, name, part, rows) {
    this.boards.paint(0xffffff, { rough: 0.6, wear: 0.3 }).face(from, along, up, { fine: 3, uv: pictureAt(name, part, rows) });
  }
}

// A square lattice of bars from the ground up
function lattice(m, w, h, bar, every, top = w) {
  const corner = (k, y) => { const s = (w + (top - w) * y / h) / 2; return [[-s, y, -s], [s, y, -s], [s, y, s], [-s, y, s]][k % 4]; };
  for (let k = 0; k < 4; k++) m.beam(corner(k, 0), corner(k, h), bar * 1.5);
  for (let y = 0, i = 0; y < h - 0.01; y += every, i++) {
    const to = Math.min(h, y + every);
    for (let k = 0; k < 4; k++) {
      m.beam(corner(k, to), corner(k + 1, to), bar);
      m.beam(corner(k + i % 2, y), corner(k + 1 - i % 2, to), bar * 0.8);
    }
  }
}

// The same lying down, along z
const girder = (m, w, long, bar, every) => m.at(0, 0, 0, () => lattice(m, w, long, bar, every), { rx: Math.PI / 2 });

// Over the road: two towers, a girder and a board on both sides. wide: from tower to tower
function gantry(site, wide, high, front, back, { lamps = false } = {}) {
  const m = site.parts, half = wide / 2;
  for (const s of [-1, 1]) site.at(s * half, 0, 0, () => {
    m.paint(0xa29b8d, CONCRETE).box(0, -0.6, 0, 1.7, 0.95, 1.7);
    m.paint(0x23272e, PAINTED);
    lattice(m, 0.95, high + 1.5, 0.055, 0.95);
    for (let k = 0; k < 7; k++) m.paint(k % 2 ? 0xd9d3c6 : 0xb92c1f, RUBBER).tyre(0, 0.33 + k * 0.23, 0.95, 0.33, 0.23);
  });
  m.paint(0x23272e, PAINTED);
  site.at(-half, high + 0.75, 0, () => girder(m, 1.1, wide, 0.055, 1.1), { ry: Math.PI / 2 });
  const long = wide - 1.6, tall = Math.min(3, long / 4);
  m.paint(0x15171b, PAINTED).box(0, high - 0.15, 0.78, long + 0.3, tall + 0.3, 0.12, { fine: 2 }).box(0, high - 0.15, -0.78, long + 0.3, tall + 0.3, 0.12, { fine: 2 });
  // Who drives along +z reads the side that looks to -z
  site.board([long / 2, high, -0.85], [-long, 0, 0], [0, tall, 0], front);
  site.board([-long / 2, high, 0.85], [long, 0, 0], [0, tall, 0], back);
  for (let x = -long / 2 + 1; x < long / 2; x += 2.4) m.paint(0x2c3036, STEEL).beam([x, high + tall + 0.1, -0.8], [x, high + tall + 0.5, -1.6], 0.04).at(x, high + tall + 0.42, -1.66, () => m.box(0, 0, 0, 0.34, 0.2, 0.2), { rx: 0.7 });
  if (lamps) m.paint(0x111317, PAINTED).box(0, high - 1.35, -0.7, 4.6, 0.95, 0.3).beam([-1.6, high - 0.4, -0.7], [-1.6, high, -0.7], 0.08).beam([1.6, high - 0.4, -0.7], [1.6, high, -0.7], 0.08);
}

// Garages under a floor with windows. Its front looks to +z
function pitBuilding(site, { long, deep }) {
  const m = site.parts, bays = 14, wide = long / bays, front = deep / 2, high = 4.4, top = 8.1;
  m.paint(0xb3aa9a, CONCRETE).box(0, -1, 0, long + 2, 1.12, deep + 1.4, { open: 'b' });
  m.paint(0xd9cfbc, PLASTER);
  m.box(0, 0.1, -front + 0.15, long, top - 0.1, 0.3, { open: 'b' });
  for (const s of [-1, 1]) m.box(s * (long / 2 - 0.15), 0.1, 0, 0.3, top - 0.1, deep, { open: 'b' });
  m.paint(0xc6bcaa, CONCRETE).box(0, high - 0.45, 0, long, 0.45, deep);
  for (let i = 0; i <= bays; i++) m.paint(0xe6dece, PLASTER).box(-long / 2 + i * wide, 0.1, front - 0.35, 0.7, high - 0.5, 0.7);
  for (let i = 0; i < bays; i++) {
    const x = -long / 2 + (i + 0.5) * wide, shut = hash(i, 3, 5) < 0.38 ? 1 : hash(i, 3, 5) < 0.55 ? 0.45 : 0.1, w = wide - 0.75, h = high - 0.95;
    site.at(x, 0.1, 0, () => {
      m.paint(0x9d968a, CONCRETE).box(-wide / 2, 0, 0.3, 0.16, high - 0.6, deep - 1.6);
      m.paint([0xb63a22, 0x1c4fae, 0xd6d0c2, 0x2b3138][i % 4], { rough: 0.6, metal: 0.2, wear: 0.55 });
      for (let k = 0, n = Math.max(1, Math.round(h * shut / 0.28)); k < n; k++) m.box(0, h - (k + 1) * 0.28, front - 0.5 + (k % 2) * 0.012, w, 0.28, 0.05);
      if (shut < 1) {
        // Seen inside: a bench, tyres, a cabinet
        m.paint(0x7a7469, PAINTED).box(0.6, 0, -front + 1.1, 3.4, 0.9, 0.7).paint(0xb0261d, { rough: 0.35, metal: 0.3, wear: 0.3 }).box(-2.4, 0, -front + 1.1, 1.1, 1.5, 0.6);
        for (let k = 0; k < 4; k++) m.paint(0x191817, RUBBER).tyre(wide / 2 - 1.3, k * 0.27, front - 2.2 - (i % 3) * 0.7, 0.34, 0.27);
        m.paint(0xe9e4d8, { rough: 0.4, wear: 0.1 }).box(0, high - 0.75, 0, 2.6, 0.08, 0.25);
      }
      site.board([-0.9, h + 0.03, front + 0.012], [1.8, 0, 0], [0, 0.62, 0], 'numbers', [(i % 6) / 6, (i % 6 + 1) / 6], i < 6 ? [0.52, 0.98] : i < 12 ? [0.02, 0.48] : [0.52, 0.98]);
    });
    // Windows above, set back behind a balcony
    m.paint(0xd9cfbc, PLASTER).box(x, high, front - 2.6, wide, 0.75, 0.25).box(x, top - 0.75, front - 2.6, wide, 0.75, 0.25).box(x - wide / 2, high, front - 2.6, 0.7, top - high, 0.28);
    m.paint(0x1d2a33, GLASS).box(x, high + 0.75, front - 2.66, wide - 0.7, top - high - 1.5, 0.05);
    m.paint(0x2b3138, PAINTED).box(x, high + 0.72, front - 2.58, wide - 0.6, 0.08, 0.12).box(x, high + 0.75, front - 2.6, 0.08, top - high - 1.5, 0.12);
  }
  // Railing, with boards on it
  m.paint(0x3a4048, PAINTED).box(0, high + 1.02, front - 0.08, long, 0.07, 0.07);
  for (let x = -long / 2; x <= long / 2 + 0.01; x += wide / 4) m.box(x, high, front - 0.08, 0.05, 1.05, 0.05);
  for (let y = 0.25; y < 1; y += 0.25) m.box(0, high + y, front - 0.08, long, 0.03, 0.03);
  for (let i = 0; i < 6; i++) site.board([-long / 2 + 4 + i * 29, high + 0.12, front - 0.03], [7, 0, 0], [0, 0.86, 0], BRANDS[(i * 5 + 1) % 6], [0, 1], [0.12, 0.95]);
  // The roof reaches out over the balcony
  m.paint(0xe9e2d2, SHEET).box(0, top, 0.7, long + 1.6, 0.22, deep + 2.6, { fine: 2 });
  m.paint(0x1c4fae, PAINTED).box(0, top - 0.14, deep / 2 + 2, long + 1.6, 0.52, 0.1);
  for (let i = 0; i <= bays; i += 2) m.paint(0xb4b8bb, STEEL).beam([-long / 2 + i * wide, high, front - 0.12], [-long / 2 + i * wide, top, front - 0.12], 0.12);
  for (let i = 0; i < 9; i++) site.at(-long / 2 + 12 + i * 19, top + 0.2, -2 + (i % 2) * 3, () => {
    m.paint(0xb9b6ac, { rough: 0.6, metal: 0.4, wear: 0.6 }).box(0, 0.1, 0, 1.8, 1, 1.2).paint(0x2f3133, STEEL).lathe([[0.36, 1.1], [0.36, 1.16], [0, 1.17]], { sides: 12, sharp: true });
    m.paint(0x8b8d8a, STEEL).box(1.6, 0, 0, 1.4, 0.35, 0.35);
  });
  site.board([-19, top + 0.55, deep / 2 + 1.7], [38, 0, 0], [0, 4.2, 0], 'pits');
  m.paint(0x3a4048, STEEL).box(0, top + 0.45, deep / 2 + 1.55, 38.3, 4.4, 0.16);
  for (let x = -18; x <= 18; x += 6) m.beam([x, top + 0.2, deep / 2 - 1], [x, top + 4.2, deep / 2 + 1.5], 0.09);
  // The tower from where the race is run
  site.at(long / 2 + 5.4, 0, -0.5, () => {
    m.paint(0xded4c0, PLASTER).box(0, -0.8, 0, 8.6, 12.4, 9.5, { open: 'b' });
    m.paint(0x1c4fae, PAINTED).box(0, 11.5, 0, 10, 0.4, 10.9);
    m.paint(0x18242c, GLASS).box(0, 11.9, 0, 9.4, 2.3, 10.3);
    m.paint(0xe6dece, PAINTED);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [-1, 0], [1, 0]]) m.box(x * 4.7, 11.9, z * 5.15, 0.22, 2.3, 0.22);
    m.paint(0xefe8d9, PAINTED).box(0, 14.2, 0, 11.6, 0.35, 12.5).paint(0xb4b8bb, STEEL).pipe([2, 14.5, -2], [2, 19, -2], 0.06, { to: 0.025, sides: 6 }).pipe([-2.5, 14.5, 1], [-2.5, 17, 1], 0.04, { sides: 6 });
    for (let k = 0; k < 3; k++) m.paint(0x18242c, GLASS).box(-1.6 + (k % 2) * 3.2, 1.6 + k * 3.2, 4.72, 1.9, 1.5, 0.1).paint(0xf2ecdf, PAINTED).box(-1.6 + (k % 2) * 3.2, 1.45 + k * 3.2, 4.76, 2.2, 0.14, 0.24);
    site.board([-4, 8.2, 4.78], [8, 0, 0], [0, 2, 0], 'bliksem');
  });
  for (let i = 0; i < 7; i++) flag(site, -long / 2 + 6 + i * 11, top + 0.2, -deep / 2 + 1, 5, i);
}

function flag(site, x, y, z, high, i) {
  const m = site.parts;
  site.at(x, y, z, () => {
    m.paint(0xd8d8d4, STEEL).pipe([0, 0, 0], [0, high, 0], 0.045, { to: 0.03, sides: 6 });
    m.paint([0x1c6fe0, 0xe8821e, 0xb3271d, 0xf2c230][i % 4], { rough: 0.9, wear: 0.15 });
    const wave = (u) => Math.sin(u * 4.2 + i) * 0.16 * u, first = m.position.length / 3;
    for (const back of [1, -1]) for (let k = 0; k <= 8; k++) for (const v of [0, 1]) m.corner(k / 8 * 1.9, high - 1.25 + v * 1.15 - k * 0.02, wave(k / 8 * 1.9), -0.3 * back, 0, back, k, v);
    for (let k = 0; k < 8; k++) { const a = first + k * 2, b = a + 18; m.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  });
}

// Rows of seats under a roof. It looks to -z
function grandstand(site, long, seed) {
  const m = site.parts, rows = 13, step = 0.44, run = 0.82, deep = rows * run, first = 1.5, back = -4 + deep, top = first + rows * step;
  m.paint(0xaaa294, CONCRETE).box(0, -1.2, -4.15, long, first + 1.2, 0.3, { open: 'b' });
  for (let k = 0; k < rows; k++) {
    const y = first + k * step, z = -4 + k * run;
    m.paint(0xb5ad9e, CONCRETE).face([long / 2, y, z], [-long, 0, 0], [0, 0, run], { fine: 3 }).face([long / 2, y - 0.02, z + run], [-long, 0, 0], [0, step + 0.02, 0], { fine: 3 });
    m.face([-long / 2, y - 0.16, z], [long, 0, 0], [0, 0, run], { fine: 5 });
  }
  // Seats: a seat and a back each, with paths in between
  for (let k = 1; k < rows; k++) for (let x = -long / 2 + 0.7, n = 0; x < long / 2 - 0.5; x += 0.56, n++) {
    if (Math.abs(((x + long / 2) % 15) - 7.5) < 0.75) continue;
    const y = first + k * step, z = -4 + k * run, swoop = Math.sin(x * 0.12 + seed) * 3 + 6;
    m.paint(k < swoop - 1.5 ? 0x1c4fae : k < swoop + 0.6 ? 0xe9e2d2 : 0xd66a1c, { rough: 0.6, wear: 0.35 });
    m.box(x, y + 0.36, z + 0.42, 0.45, 0.05, 0.38, { open: 'b' }).at(x, y + 0.38, z + 0.6, () => m.box(0, 0, 0, 0.45, 0.4, 0.04, { open: 'b' }), { rx: 0.16 });
    if (n % 2) m.paint(0x4a4e52, STEEL).box(x, y, z + 0.5, 0.05, 0.37, 0.05, { open: 'tb' });
  }
  for (let x = -long / 2 + 7.5; x < long / 2; x += 15) for (let k = 0; k < rows; k++) m.paint(0xf0c23a, { rough: 0.8, wear: 0.7 }).box(x, first + k * step + 0.001, -4 + k * run + 0.05, 1.3, 0.02, 0.08);
  m.paint(0xdfe2e2, STEEL).box(0, first + 1.02, -4.1, long, 0.06, 0.06);
  for (let x = -long / 2 + 0.1; x <= long / 2; x += 1.9) m.box(x, first, -4.1, 0.05, 1.05, 0.05);
  // Frames below and behind, and the roof they hold
  m.paint(0xe6dfd0, PAINTED);
  for (let x = -long / 2 + 0.4; x <= long / 2 + 0.01; x += (long - 0.8) / Math.round(long / 9)) {
    m.beam([x, -0.8, back - 0.1], [x, top + 5.6, back + 0.4], 0.3).beam([x, top + 5.6, back + 0.4], [x, top + 4.5, -5.6], 0.24).beam([x, top + 2.4, back + 0.1], [x, top + 5.1, back - 5], 0.16);
    m.beam([x, first - 0.4, -3.6], [x, top - 0.5, back - 0.3], 0.26).beam([x, -0.8, -0.4], [x, first + 3 * step, -0.4], 0.24).beam([x, -0.8, 3], [x, first + 7 * step, 3], 0.24).beam([x, -0.5, back], [x, first + 5 * step, 1.5], 0.12);
  }
  m.paint(0xcfd3d2, SHEET).at(0, top + 5.72, back + 0.9, () => m.box(0, 0, -(deep + 3) / 2, long + 1, 0.12, deep + 3.4, { fine: 2.2 }), { rx: -0.103 });
  m.paint(0xd66a1c, PAINTED).box(0, top + 4.2, -5.75, long + 1, 0.75, 0.14);
  m.paint(0xd8cfbd, SHEET).box(0, top - 0.4, back + 0.35, long, 3, 0.08, { fine: 2.2 });
  for (let x = -long / 2 + 8, i = seed; x < long / 2 - 6; x += 19, i++) site.board([x + 5, 0.15, -4.32], [-10, 0, 0], [0, 1.25, 0], BRANDS[i % 6], [0, 1], [0.08, 0.96]);
  for (const s of [-1, 1]) flag(site, s * (long / 2 - 0.4), top + 5.7, back + 0.3, 3.6, seed + s + 1);
}

function waterTower(site) {
  const m = site.parts, high = 11;
  m.paint(0x7d5a3c, PAINTED);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3, b = a + Math.PI / 3, leg = (t, w) => [Math.sin(w) * (3.1 - t * 0.8), t * high, Math.cos(w) * (3.1 - t * 0.8)];
    m.paint(0x9b958a, CONCRETE).box(...leg(-0.06, a), 0.8, 0.8, 0.8).paint(0x6f6a62, STEEL).beam(leg(0, a), leg(1, a), 0.2);
    for (let t = 0; t < 1; t += 1 / 3) m.beam(leg(t + 1 / 3, a), leg(t + 1 / 3, b), 0.09).pipe(leg(t, a), leg(t + 1 / 3, b), 0.022, { sides: 4 }).pipe(leg(t + 1 / 3, a), leg(t, b), 0.022, { sides: 4 });
  }
  m.at(0, high, 0, () => {
    m.paint(0x77716a, STEEL).lathe([[0, -0.1], [3.4, -0.1], [3.4, 0.05], [0, 0.05]], { sides: 24, sharp: true });
    m.paint(0xd6c6a6, { rough: 0.8, metal: 0.1, wear: 0.95 }).lathe([[2.7, 0.05], [2.7, 1.4], [2.7, 2.8], [2.7, 4.2], [2.7, 5]], { sides: 32 });
    m.paint(0x8d877d, STEEL);
    for (const y of [0.4, 1.7, 3, 4.4]) m.lathe([[2.71, y], [2.76, y + 0.02], [2.76, y + 0.1], [2.71, y + 0.12]], { sides: 32, sharp: true });
    m.paint(0xa8482c, { rough: 0.7, metal: 0.3, wear: 0.8 }).lathe([[2.95, 4.95], [2.95, 5.05], [1.4, 6.1], [0.15, 6.9], [0, 6.95]], { sides: 28 });
    for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; m.paint(0x6f6a62, STEEL).box(Math.sin(a) * 3.33, 0, Math.cos(a) * 3.33, 0.04, 1, 0.04); }
    for (const y of [0.55, 1]) m.lathe([[3.31, y], [3.35, y], [3.35, y + 0.05], [3.31, y + 0.05]], { sides: 30, sharp: true });
  });
  for (const s of [-0.22, 0.22]) m.paint(0x6f6a62, STEEL).beam([s, 0, 3.45], [s, high + 5, 2.95], 0.05);
  for (let y = 0.4; y < high + 4.8; y += 0.36) m.beam([-0.22, y, 3.45 - y / 32], [0.22, y, 3.45 - y / 32], 0.03);
  m.paint(0x77716a, STEEL).pipe([0, 0, 0], [0, high, 0], 0.16, { sides: 10 });
  // The name runs around the tank
  const s = site.boards, [l, b, r, t] = pictureAt('bliksem');
  s.paint(0xffffff);
  for (const from of [Math.PI * 0.72, Math.PI * 1.72]) {
    const first = s.position.length / 3, cuts = 16;
    for (let i = 0; i <= cuts; i++) for (const v of [0, 1]) { const a = from + i / cuts * 2.2, sin = Math.sin(a), cos = Math.cos(a); s.corner(sin * 2.715, high + 1.95 + v * 1.0, cos * 2.715, sin, 0, cos, l + (r - l) * i / cuts, b + (t - b) * v); }
    for (let i = 0; i < cuts; i++) { const a = first + i * 2; s.index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); }
  }
}

const WIND_PUMP = { high: 9.6, r: 1.75 };
function windPump(site) {
  const m = site.parts, { high } = WIND_PUMP;
  m.paint(0x8f8a80, STEEL);
  lattice(m, 2.5, high, 0.055, 1.6, 0.35);
  m.paint(0x8a5a3a, WOOD).box(0, high - 1.1, 0, 1.3, 0.07, 1.3);
  m.paint(0x6d7072, STEEL).box(0, high, 0.1, 0.34, 0.42, 0.9).beam([0, high + 0.2, 0.4], [0, high + 0.25, -2.5], 0.05);
  m.paint(0xb63a22, { rough: 0.6, metal: 0.3, wear: 0.8 }).box(0.01, high - 0.2, -2.7, 0.03, 0.95, 1.3);
  m.paint(0x77716a, STEEL).pipe([0, 0, 0], [0, high, 0], 0.03, { sides: 5 });
  // The trough it fills
  m.at(3.6, 0, 0.6, () => m.paint(0x9d9b92, { rough: 0.6, metal: 0.5, wear: 0.8, pattern: 'corrugated' }).lathe([[1.6, -0.3], [1.6, 0.68], [1.54, 0.68], [1.54, 0.5]], { sides: 26, sharp: true }).paint(0x24444a, { rough: 0.06, wear: 0 }).lathe([[1.54, 0.5], [0, 0.5]], { sides: 26, sharp: true }));
  m.paint(0x77716a, STEEL).pipe([0, 0.8, 0], [2.4, 0.8, 0.4], 0.035, { sides: 6 });
}

// The wheel of a wind pump, that keeps turning
function rotor() {
  const m = new Model(), { r } = WIND_PUMP;
  m.paint(0xb9b8b0, { rough: 0.5, metal: 0.6, wear: 0.6 });
  for (let i = 0; i < 18; i++) m.at(0, 0, 0, () => {
    m.at(0, 0.55, 0, () => m.box(0, 0, 0, 0.3, r - 0.55, 0.015), { ry: 0.55 });
  }, { rz: i / 18 * Math.PI * 2 });
  m.paint(0x77716a, STEEL);
  for (const [at, w] of [[0.62, 0.03], [r - 0.12, 0.03]]) m.at(0, 0, 0, () => m.lathe([[at, -w], [at + w, -w], [at + w, w], [at, w], [at, -w]], { sides: 30, sharp: true }), { rx: Math.PI / 2 });
  for (let i = 0; i < 6; i++) m.beam([0, 0, 0], [Math.sin(i * 1.047) * r, Math.cos(i * 1.047) * r, 0], 0.03);
  m.at(0, 0, -0.1, () => m.lathe([[0.14, 0], [0.14, 0.2], [0, 0.26]], { sides: 10, sharp: true }), { rx: Math.PI / 2 });
  return m;
}

// Pumps under a roof with a small shop. It looks to +z
function gasStation(site) {
  const m = site.parts;
  m.paint(0xa9a193, CONCRETE).box(0, -0.8, 0, 40, 0.9, 25, { fine: 3 });
  for (const x of [-6.5, 6.5]) {
    m.paint(0xe9e2d2, PAINTED).pipe([x, 0.1, 5], [x, 4.7, 5], 0.2, { sides: 12 });
    m.paint(0xbdb4a2, CONCRETE).box(x, 0.1, 5, 1.5, 0.18, 4.8);
    for (const z of [3.7, 6.3]) site.at(x, 0.28, z, () => {
      m.paint(0xc9402b, { rough: 0.4, wear: 0.55 }).box(0, 0, 0, 0.75, 1.55, 0.5).paint(0xefe7d4, { rough: 0.4, wear: 0.4 }).box(0, 0.95, 0, 0.6, 0.45, 0.54).box(0, 1.55, 0, 0.8, 0.12, 0.55);
      m.at(0, 1.92, 0, () => m.lathe([[0, -0.26], [0.2, -0.18], [0.27, 0], [0.2, 0.18], [0, 0.26]], { sides: 14 }));
      m.paint(0x1a1a1a, RUBBER);
      for (const s of [-1, 1]) m.pipe([s * 0.39, 1.1, 0], [s * 0.55, 0.45, 0.12], 0.02, { sides: 5 }).pipe([s * 0.55, 0.45, 0.12], [s * 0.42, 0.95, 0.2], 0.02, { sides: 5 }).box(s * 0.42, 0.9, 0.2, 0.07, 0.25, 0.1);
    });
  }
  m.paint(0xf0e9da, PAINTED).box(0, 4.7, 5, 21, 0.65, 9.5, { fine: 2 });
  m.paint(0xd9472b, PAINTED).box(0, 4.86, 5, 21.1, 0.2, 9.6);
  site.board([-4, 5.4, 9.8], [8, 0, 0], [0, 1.9, 0], 'sundown');
  m.paint(0x33363b, STEEL).box(0, 5.36, 9.7, 8.2, 2, 0.14);
  site.at(0, 0.1, -7, () => {
    m.paint(0xdfcfae, PLASTER).box(0, 0, 0, 17, 3.7, 7, { open: 'b' }).box(0, 3.7, 3.35, 17.3, 0.85, 0.3);
    m.paint(0xb63a22, PAINTED).box(0, 3.5, 3.45, 17.4, 0.22, 0.3).box(0, 0, 3.5, 17.02, 0.5, 0.05);
    m.paint(0x17242b, GLASS).box(-3.9, 0.8, 3.52, 6.2, 1.9, 0.06).box(5.1, 0.8, 3.52, 3.6, 1.9, 0.06).box(1.4, 0.1, 3.52, 1.3, 2.5, 0.06);
    m.paint(0xefe7d4, PAINTED);
    for (const [x, w] of [[-3.9, 6.2], [5.1, 3.6]]) { m.box(x, 0.68, 3.58, w + 0.3, 0.12, 0.16).box(x, 2.7, 3.58, w + 0.3, 0.12, 0.16); for (let k = 0; k <= w / 2; k++) m.box(x - w / 2 + k * w / Math.floor(w / 2), 0.8, 3.56, 0.08, 1.9, 0.12); }
    m.box(0.7, 0.1, 3.56, 0.1, 2.6, 0.14).box(2.1, 0.1, 3.56, 0.1, 2.6, 0.14).box(1.4, 2.6, 3.56, 1.5, 0.1, 0.14);
    // Porch
    m.paint(0x8f5f3b, WOOD).box(0, 3, 4.9, 16.6, 0.09, 2.9);
    for (let x = -8; x <= 8; x += 4) m.paint(0xe9dcc0, PAINTED).box(x, 0, 6.2, 0.14, 3, 0.14);
    m.paint(0x3a8fc0, { rough: 0.4, wear: 0.5 }).box(7.3, 0, 4, 1.3, 1.8, 0.75).paint(0x9a5b2e, WOOD).box(-7, 0, 4.2, 1.9, 0.45, 0.5).box(-7, 0.45, 3.98, 1.9, 0.5, 0.06);
    site.board([-7.5, 3.62, 3.52], [6.6, 0, 0], [0, 0.9, 0], 'mesa');
    m.paint(0xaaa9a2, { rough: 0.6, metal: 0.4, wear: 0.6 }).box(3, 3.72, -1, 1.7, 1, 1.2);
  });
  // The sign by the road
  site.at(-17, 0, 9, () => {
    for (const s of [-1.5, 1.5]) m.paint(0xe9e2d2, PAINTED).box(s, 0, 0, 0.24, 9.4, 0.24);
    m.paint(0x33363b, STEEL).box(0, 6.2, 0, 6.2, 1.75, 0.3).box(0, 4.1, 0, 6.2, 1.7, 0.3);
    for (const s of [1, -1]) { site.board([-3 * s, 6.3, 0.17 * s], [6 * s, 0, 0], [0, 1.5, 0], 'sundown'); site.board([-3 * s, 4.2, 0.17 * s], [6 * s, 0, 0], [0, 1.5, 0], 'prices'); }
  });
  site.at(14.5, 0.1, -6.5, () => {
    m.paint(0xe9e4d8, { rough: 0.45, wear: 0.6 }).at(0, 1.35, -2.4, () => m.lathe([[0, 0], [0.55, 0.12], [0.82, 0.5], [0.82, 2.4], [0.82, 4.3], [0.55, 4.7], [0, 4.8]], { sides: 18 }), { rx: Math.PI / 2 });
    m.paint(0x8a857a, CONCRETE).box(0, 0, -1.2, 1.3, 0.8, 0.3).box(0, 0, 1.2, 1.3, 0.8, 0.3);
  });
  for (let k = 0; k < 5; k++) m.paint(0x191817, RUBBER).tyre(-10.5 - (k % 2) * 0.1, 0.1 + k * 0.24, -5, 0.38, 0.24);
  for (let k = 0; k < 3; k++) m.at(11 - k * 0.7, 0.1, -3.6, () => m.paint([0x1c4fae, 0xb63a22, 0x4a6b3a][k], { rough: 0.6, metal: 0.3, wear: 0.9 }).lathe([[0.29, 0], [0.29, 0.28], [0.305, 0.3], [0.29, 0.32], [0.29, 0.56], [0.305, 0.58], [0.29, 0.6], [0.29, 0.88], [0, 0.88]], { sides: 16, sharp: true }));
}

function storageTank(site) {
  const m = site.parts;
  m.paint(0xaaa294, CONCRETE).lathe([[5.2, -0.8], [5.2, 0.2], [0, 0.2]], { sides: 32, sharp: true });
  m.paint(0xe2dccd, { rough: 0.6, metal: 0.15, wear: 0.9 }).lathe([[4.8, 0.2], [4.8, 2], [4.8, 4], [4.8, 6], [4.8, 7.4]], { sides: 40 }).lathe([[4.85, 7.4], [3, 8], [0, 8.5]], { sides: 40 });
  m.paint(0xd9472b, { rough: 0.6, wear: 0.7 }).lathe([[4.81, 5.4], [4.81, 6.2]], { sides: 40 });
  m.paint(0x8d9196, STEEL);
  for (let k = 0; k < 34; k++) { const a = k * 0.09, y = 0.3 + k * 0.21; m.box(Math.sin(a) * 5.15, y, Math.cos(a) * 5.15, 0.7, 0.04, 0.7); if (k % 3 === 0) m.beam([Math.sin(a) * 5.5, y, Math.cos(a) * 5.5], [Math.sin(a) * 5.5, y + 1, Math.cos(a) * 5.5], 0.04); }
}

// A transporter parked in the paddock
function transporter(site, color, name) {
  const m = site.parts, wheels = [[1.05, 7], [1.05, 5.4], [1.05, -4.2], [1.05, -5.6]];
  m.paint(0xe7e2d6, { rough: 0.45, wear: 0.4 }).box(0, 1.15, -1.6, 2.5, 2.75, 11.6, { fine: 2 });
  m.paint(0x24272c, PAINTED).box(0, 0.8, -1.6, 1.1, 0.34, 11.4).box(0, 0.7, 6, 1, 0.3, 4.4);
  m.paint(color, { rough: 0.3, wear: 0.3 }).box(0, 0.75, 6.9, 2.4, 1.15, 2).box(0, 1.9, 6.55, 2.35, 1.35, 1.3);
  m.at(0, 1.9, 7.2, () => m.box(0, 0, 0, 2.3, 1.45, 0.06), { rx: -0.42 }).box(0, 3.25, 6, 2.2, 0.45, 1.2);
  m.paint(0x16222a, GLASS).at(0, 2.02, 7.25, () => m.box(0, 0, 0, 2.05, 1.15, 0.06), { rx: -0.42 });
  for (const s of [-1, 1]) m.box(s * 1.18, 2.2, 6.6, 0.05, 0.85, 0.95);
  m.paint(0xc9ccce, { rough: 0.2, metal: 0.9, wear: 0.2 }).box(0, 0.55, 7.95, 2.4, 0.35, 0.16).box(0, 1, 7.92, 1.3, 0.7, 0.05);
  for (const s of [-1, 1]) { m.pipe([s * 1.1, 1, 5.3], [s * 1.1, 3.9, 5.3], 0.08, { sides: 8 }).at(s * 1.13, 0.75, 4, () => m.box(0, 0, 0, 0.5, 0.55, 1.3)); m.paint(0xf6efdc, { rough: 0.15, wear: 0 }).box(s * 0.95, 1.05, 7.93, 0.35, 0.22, 0.04).paint(0xc9ccce, { rough: 0.2, metal: 0.9, wear: 0.2 }); }
  for (const [x, z] of wheels) for (const s of [-1, 1]) m.paint(0x1a1918, RUBBER).at(s * (x + 0.14), 0.5, z, () => m.tyre(0, -0.15, 0, 0.5, 0.3).paint(0xb9bcbe, { rough: 0.4, metal: 0.7, wear: 0.4 }).lathe([[0.31, 0.1], [0.14, 0.04], [0.12, 0.12], [0, 0.12]], { sides: 12, sharp: true }), { rz: -s * Math.PI / 2 });
  site.board([1.27, 1.7, 3.4], [0, 0, -9.6], [0, 2, 0], name);
  site.board([-1.27, 1.7, -6.8], [0, 0, 9.6], [0, 2, 0], name);
}

// A hoarding on posts. It looks to +z
function billboard(site, name, wide = 11) {
  const m = site.parts, tall = wide / 4;
  for (let x = -wide / 2 + 1; x <= wide / 2 - 0.9; x += (wide - 2) / 3) m.paint(0x7d5a3a, WOOD).box(x, -1, -0.2, 0.26, tall + 3, 0.26, { open: 'b' }).beam([x, 0, -2], [x, tall + 1.2, -0.3], 0.14);
  m.paint(0x8a6846, WOOD).box(0, 1.55, 0, wide + 0.3, tall + 0.3, 0.1, { fine: 2 });
  for (const y of [1.45, tall + 1.8]) m.paint(0xdad2c0, PAINTED).box(0, y, 0.04, wide + 0.5, 0.14, 0.2);
  m.paint(0x7d5a3a, WOOD).box(0, 1.2, 0.5, wide, 0.06, 0.6);
  site.board([-wide / 2, 1.7, 0.056], [wide, 0, 0], [0, tall, 0], name);
}

function telephonePole(site, wires) {
  const m = site.parts;
  m.paint(0x6b4d35, WOOD).pipe([0, -1, 0], [0, 8.8, 0], 0.15, { to: 0.1, sides: 9 }).box(0, 7.95, 0, 2.5, 0.13, 0.12).box(0, 7.25, 0, 1.8, 0.12, 0.1).beam([-0.7, 7.95, 0.05], [0, 7.4, 0.05], 0.04).beam([0.7, 7.95, 0.05], [0, 7.4, 0.05], 0.04);
  for (const [x, y] of wires) m.paint(0x7fa08d, GLASS).at(x, y - 0.14, 0, () => m.lathe([[0.03, 0], [0.05, 0.03], [0.03, 0.07], [0.045, 0.1], [0, 0.14]], { sides: 7 }));
}

// Where marshals keep watch
function marshalPost(site, i) {
  const m = site.parts;
  m.paint(0x7d5a3a, WOOD);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(x * 1.1, -0.8, z * 0.9, 0.14, 4.3, 0.14);
  m.box(0, 1, 0, 2.5, 0.1, 2.1).paint(0xe8821e, { ...WOOD, wear: 0.6 }).box(0, 1.1, 0.95, 2.4, 1, 0.06).box(-1.17, 1.1, 0, 0.06, 1, 1.9).box(1.17, 1.1, 0, 0.06, 1, 1.9);
  m.paint(0xe2dccd, SHEET).at(0, 3.5, 0, () => m.box(0, 0, 0, 3, 0.06, 2.8), { rx: 0.12 });
  for (let y = -0.2; y < 1; y += 0.3) m.paint(0x7d5a3a, WOOD).box(0, y, -1.4 + y * 0.35, 0.9, 0.06, 0.24);
  m.paint(0xb0261d, { rough: 0.35, wear: 0.2 }).at(1.7, 0, 0.7, () => m.lathe([[0.1, 0], [0.1, 0.5], [0.04, 0.58], [0.04, 0.66], [0, 0.67]], { sides: 10 }));
  flag(site, -1.25, 1, 0.9, 3.4, i);
}

function lampPost(site) {
  const m = site.parts;
  m.paint(0x9a958a, CONCRETE).box(0, -0.6, 0, 0.9, 1, 0.9).paint(0xb8bbbd, STEEL).pipe([0, 0.3, 0], [0, 13, 0], 0.16, { to: 0.09, sides: 10 }).box(0, 12.8, 0, 2.7, 0.12, 0.12);
  for (const x of [-1.1, -0.37, 0.37, 1.1]) m.paint(0x3a3e44, STEEL).at(x, 13, 0.1, () => m.box(0, -0.2, 0, 0.55, 0.42, 0.3).paint(0xe9eef0, GLASS).box(0, -0.16, 0.16, 0.48, 0.34, 0.02), { rx: 0.7 });
}

// A tent of the sort that stands in every paddock
function tent(site, color) {
  const m = site.parts, w = 2.2;
  for (const [x, z] of [[-w, -w], [w, -w], [w, w], [-w, w]]) m.paint(0xc6c9ca, STEEL).box(x, 0, z, 0.06, 2.3, 0.06);
  m.paint(color, { rough: 0.85, wear: 0.25 }).lathe([[w * 1.46, 2.25], [w * 0.75, 2.85], [0.02, 3.6]], { sides: 4, from: Math.PI / 4, sharp: true }).lathe([[w * 1.46, 1.98], [w * 1.46, 2.25]], { sides: 4, from: Math.PI / 4, sharp: true });
  m.paint(0xe5dfd0, PAINTED).box(0, 0.72, 0.4, 2.2, 0.05, 0.8).box(-0.9, 0, 0.4, 0.05, 0.72, 0.6).box(0.9, 0, 0.4, 0.05, 0.72, 0.6);
  for (let k = 0; k < 4; k++) m.paint(0x191817, RUBBER).tyre(-1.4, k * 0.26, -1, 0.33, 0.26);
}

function createBuildings(ground, materials) {
  const { path, map: { pit, start, buildings } } = ground, group = new THREE.Group(), colliders = [], sites = [], rotors = [];
  const { build, picture } = materials;
  // The front of `make` looks to (sin turn, cos turn)
  const put = (name, x, z, turn, make, { half = null, r = 0, y = ground.height(x, z), rx = 0 } = {}) => {
    const site = new Site();
    site.at(x, y, z, () => make(site), { ry: turn, rx });
    group.add(meshOf(name, site.parts, build));
    if (site.boards.size) group.add(meshOf(`${name}Boards`, site.boards, picture));
    const cs = Math.cos(turn), sn = Math.sin(turn);
    if (half) {
      const [hx, hz] = half, ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
      colliders.push({ minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, minY: -50, maxY: y + 12, obb: { cx: x, cz: z, hx, hz, cs, sn } });
    }
    sites.push({ x, z, r: r || Math.hypot(...(half ?? [1, 1])) });
    return site;
  };
  // Beside the road: m from its edge to the left (+) or right, and which way it looks compared with the road
  const beside = (name, s, off, look, make, o) => {
    const p = path.at(s), x = p.x + p.tz * off, z = p.z - p.tx * off;
    return put(name, x, z, p.heading + look, make, { ...o, y: o?.level ?? ground.height(x, z) });
  };
  const fenceAt = (s, side) => { const i = Math.round(path.at(s).s / path.step) % path.count; return ground.sides[side > 0 ? 0 : 1].fence[i]; };

  const pits = pit.building;
  put('TrackPits', pits.x, pits.z, 0, (site) => pitBuilding(site, pits), { half: [pits.long / 2 + 0.5, pits.deep / 2] });
  colliders.push({ minX: pits.x + pits.long / 2, maxX: pits.x + pits.long / 2 + 10.2, minZ: pits.z - 6, maxZ: pits.z + 5, minY: -50, maxY: 30 });
  buildings.grandstands.forEach(({ x, z, long, turn = 0 }, i) => put(`TrackStand${i}`, x, z, turn, (site) => grandstand(site, long, i), { half: [long / 2 + 0.6, 7.5], y: ground.land(x, z) }));
  // The start stands on the wall of the pits
  const line = path.at(0);
  put('TrackStart', start.x + 0.75, start.z - 0.2, line.heading, (site) => gantry(site, 20.4, 6.4, 'start', 'bliksem', { lamps: true }), { y: line.y });
  for (const off of [-10.4, 10]) colliders.push({ minX: start.x - 0.4, maxX: start.x + 1.8, minZ: start.z - off - 0.9, maxZ: start.z - off + 0.9, minY: -50, maxY: 20 });
  buildings.bridges.forEach(({ s: share, name }) => {
    const s = share * path.length, reach = Math.max(fenceAt(s, 1), fenceAt(s, -1)) + 1.6, p = path.at(s);
    put(`TrackBridge-${name}`, p.x, p.z, p.heading, (site) => gantry(site, reach * 2, 6.2, name === 'DUSTLINE' ? 'dustline' : 'bliksem', 'redrock'), { y: p.y - 0.2, r: reach });
  });
  buildings.waterTowers.forEach(({ x, z }) => put('TrackWaterTower', x, z, 0.4, waterTower, { half: [3.1, 3.1] }));
  buildings.windPumps.forEach(({ x, z }, i) => {
    const y = ground.height(x, z), turn = 0.7 + i * 1.3;
    put('TrackWindPump', x, z, turn, windPump, { half: [1.2, 1.2], r: 6 });
    const wheel = meshOf('TrackRotor', rotor(), build);
    wheel.position.set(x + Math.sin(turn) * 0.62, y + WIND_PUMP.high + 0.2, z + Math.cos(turn) * 0.62);
    wheel.rotation.y = turn;
    rotors.push(wheel);
  });
  const gas = buildings.gasStation;
  put('TrackGasStation', gas.x, gas.z, gas.turn, gasStation, { half: [20, 12.5] });
  buildings.tanks.forEach(({ x, z }) => put('TrackTank', x, z, x, storageTank, { half: [4.6, 4.6], r: 7 }));
  buildings.trucks.forEach(({ x, z, turn, color }, i) => put('TrackTruck', x, z, turn, (site) => transporter(site, color, ['bliksem', 'redrock', 'dustline'][i % 3]), { half: [1.4, 8] }));
  [[-20, 235, 0x1c6fe0], [-13.5, 236, 0xe9e2d2], [-5, 234, 0xd66a1c], [22, 236, 0xb3271d], [30, 235, 0xe9e2d2], [100, 236, 0x1c6fe0], [108, 235, 0xf2c230]].forEach(([x, z, color], i) => put('TrackTent', x, z, i, (site) => tent(site, color), { half: [2, 2] }));
  for (let x = -170; x <= 190; x += 60) put('TrackLamp', x, 252, 0, lampPost, { half: [0.4, 0.4] });

  // Along the lap, on both sides: hoardings where one looks far ahead, posts with marshals, marks before the bends
  const free = (x, z, r) => sites.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + r);
  let n = 0;
  for (let s = 330; s < path.length - 330; s += 128) {
    const side = n % 2 ? 1 : -1, off = side * (fenceAt(s, side) + 6), p = path.at(s), x = p.x + p.tz * off, z = p.z - p.tx * off, near = path.nearest(x, z, 60);
    if (free(x, z, 9) && Math.abs(near.off) > Math.abs(off) - 3) beside('TrackBillboard', s, off, Math.PI - side * 0.55, (site) => billboard(site, BRANDS[n % 6]), { half: [5.6, 0.5], r: 8 });
    n++;
  }
  for (let s = 210, i = 0; s < path.length - 200; s += 345, i++) {
    const side = i % 2 ? -1 : 1, off = side * (fenceAt(s, side) + 2.6), p = path.at(s), x = p.x + p.tz * off, z = p.z - p.tx * off;
    if (free(x, z, 4)) beside('TrackMarshals', s, off, -side * Math.PI / 2, (site) => marshalPost(site, i), { half: [1.3, 1.1] });
  }
  const { points, count, step } = path;
  for (let i = 0; i < count; i++) {
    const sharp = (k) => Math.abs(points[(k + count) % count].bend) > 1 / 145;
    if (!sharp(i) || sharp(i - 1)) continue;
    let way = 0, end = i;
    while (sharp(end) && end - i < 200) way += points[end++ % count].bend;
    const outside = way > 0 ? -1 : 1;
    [150, 100, 50].forEach((m, k) => {
      const s = i * step - m, off = outside * (fenceAt(s, outside) + 0.9);
      beside('TrackMark', s, off, Math.PI, (site) => {
        site.parts.paint(0xb8bbbd, STEEL).box(0, -0.5, -0.05, 0.08, 1.7, 0.08).paint(0x2b2e33, PAINTED).box(0, 1.1, 0, 1.12, 1.12, 0.05);
        site.board([-0.53, 1.13, 0.032], [1.06, 0, 0], [0, 1.06, 0], 'marks', [k / 4, (k + 1) / 4]);
      }, { r: 1 });
    });
    // Arrows behind the tyres on the outside
    for (let k = i + Math.round((end - i) * 0.25); k < end; k += Math.round(15 / step)) {
      const s = k * step, off = outside * (fenceAt(s, outside) + 1.7);
      beside('TrackArrows', s, off, Math.PI + outside * -0.75, (site) => {
        for (const x of [-1.6, 1.6]) site.parts.paint(0xb8bbbd, STEEL).box(x, -0.6, -0.06, 0.09, 2.9, 0.09);
        site.parts.paint(0x2b2e33, PAINTED).box(0, 1.25, 0, 4.1, 1.08, 0.06);
        site.board([-2, 1.28, 0.034], [4, 0, 0], [0, 1.02, 0], 'arrows', way > 0 ? [1, 0] : [0, 1]);
      }, { r: 2 });
    }
  }
  poles(ground, put, free, group, build);
  return { group, colliders, sites, rotors };
}

// A line of poles with wires from the east to the pits
function poles(ground, put, free, group, build) {
  const wires = [[-1.1, 8.22], [-0.55, 8.22], [0.55, 8.22], [1.1, 8.22]], spots = [];
  for (let x = -1000; x < 1200; x += 46) {
    const z = 408 + Math.sin(x / 260) * 22;
    if (free(x, z, 3) && ground.away[Math.round((z - ground.map.land.minZ) / 2) * ground.columns + Math.round((x - ground.map.land.minX) / 2)] > 30) spots.push({ x, z });
  }
  const wire = new Model().paint(0x1c1b1a, { rough: 0.7, wear: 0 });
  spots.forEach(({ x, z }, i) => {
    const y = ground.height(x, z), next = spots[i + 1];
    put('TrackPole', x, z, Math.PI / 2, (site) => telephonePole(site, wires), { r: 1 });
    if (!next || next.x - x > 60) return;
    const ny = ground.height(next.x, next.z);
    // The bar of a pole lies along z
    for (const [side, high] of wires) for (let k = 0, from = null; k <= 8; k++) {
      const t = k / 8, to = [x + (next.x - x) * t, y + (ny - y) * t + high - Math.sin(t * Math.PI) * 0.85, z + (next.z - z) * t - side];
      if (from) wire.pipe(from, to, 0.014, { sides: 3 });
      from = to;
    }
  });
  group.add(meshOf('TrackWires', wire, build));
}

export { createBuildings };
