import * as THREE from 'three/webgpu';
import { SHOP_KINDS } from './shop-kinds.js';
import { goodsModel, packed, box, can, ball, turned, pipe } from './shop-goods.js';
import { saved } from './saved.js';

// The window of every kind of shop, set out in bays next to each other, with a counter further in. x runs along the
// window from the middle of a bay, y is the height above the shop's floor, z how far into the shop.
const BAYS = 6, BAY = 1.32; // m
const FLOOR = 0.02, SILL = 0.38; // m above the pavement
const COUNTER = 2.35; // m into the shop
const DARK = 0x26282c, STEEL = 0xc9ced2;

function setOut(kind) {
  const { goods, wood, sign, ink } = kind, pieces = [];
  let at = 0;
  const lay = (parts) => pieces.push({ model: packed(parts), x: 0, y: 0, z: 0, scale: 1, turn: 0, bay: at, own: true });
  // One of the goods within w x h metres; hung: from its top instead of on its foot
  const put = (i, x, y, z, w, h, { turn = 0, hung = false } = {}) => {
    const model = goodsModel(goods[((i % goods.length) + goods.length) % goods.length]);
    const wide = Math.max(model.max[0] - model.min[0], (model.max[2] - model.min[2]) * 0.8), high = model.max[1] - model.min[1];
    const scale = Math.min(w / wide, h / high);
    pieces.push({ model, x: x - (model.min[0] + model.max[0]) / 2 * scale, y: hung ? y - model.max[1] * scale : y - model.min[1] * scale, z, scale, turn, bay: at });
  };
  const little = (i) => ((i * 7919) % 13 - 6) / 6; // -1..1
  const layouts = {
    shelves(b) {
      const steps = [[SILL, 0.24, 4], [SILL + 0.36, 0.52, 4], [SILL + 0.74, 0.8, 4], [SILL + 1.14, 1.02, 4]];
      lay(steps.flatMap(([y, z]) => [box(BAY, 0.03, 0.27, 0, y - 0.03, z, wood, 'wood'), box(BAY, y > SILL ? 0.05 : 0.02, 0.012, 0, y - 0.045, z - 0.13, sign)])
        .concat([-1, 1].map((s) => box(0.035, 1.55, 0.035, s * (BAY / 2 - 0.02), 0.3, 1.13, wood, 'wood'))));
      steps.forEach(([y, z, n], line) => { for (let i = 0; i < n; i++) put(b * 2 + line * 3 + (i >> 1), (i - (n - 1) / 2) * BAY / n, y, z, 0.27, 0.27, { turn: little(b * 5 + line * 3 + i) * 0.3 }); });
    },
    counter(b) {
      lay([box(BAY, 0.55, 0.62, 0, 0.02, 0.72, sign), box(BAY, 0.05, 0.62, 0, 0.55, 0.72, STEEL, 'steel'), box(BAY, 0.03, 0.4, 0, 0.86, 0.82, 0xdfe9ec), box(BAY, 0.05, 0.68, 0, 1.13, 0.74, wood, 'wood'),
        ...[-1, 1].map((s) => box(0.025, 0.56, 0.6, s * (BAY / 2 - 0.013), 0.6, 0.72, STEEL)), box(BAY * 0.82, 0.52, 0.04, 0, 1.78, 1.75, 0xffffff, 'menu'), box(BAY, 0.03, 0.4, 0, SILL - 0.03, 0.2, wood, 'wood')]);
      for (let i = 0; i < 4; i++) put(b + (i >> 1), (i - 1.5) * 0.31, 0.6, 0.6, 0.27, 0.22, { turn: little(i + b) * 0.3 });
      for (let i = 0; i < 4; i++) put(b + 1 + (i >> 1), (i - 1.5) * 0.31, 0.89, 0.8, 0.25, 0.2, { turn: little(i + b + 3) * 0.3 });
      for (let i = 0; i < 2; i++) put(b * 2 + i, (i - 0.5) * 0.66, 1.18, 0.7, 0.42, 0.4, { turn: little(b + i) * 0.4 });
      for (let i = 0; i < 2; i++) put(b * 3 + i + 2, (i - 0.5) * 0.7 + 0.1, SILL, 0.2, 0.26, 0.2);
    },
    treats(b) {
      const highs = [0.2, 0.52, 0.34, 0.74, 0.12, 0.44];
      lay([box(BAY, 0.04, 1, 0, SILL - 0.04, 0.55, wood, 'wood')]);
      for (let i = 0; i < 6; i++) {
        const x = (i % 3 - 1) * 0.42 + (i > 2 ? 0.14 : -0.06), z = i > 2 ? 0.74 : 0.32, high = highs[(i + b * 2) % 6] * (i > 2 ? 1.25 : 0.75);
        lay([can(0.02, 0.02, high, x, SILL, z, STEEL, 'steel', 6), can(0.09, 0.1, 0.02, x, SILL, z, STEEL, 'steel'), can(0.17, 0.15, 0.025, x, SILL + high, z, ink, 'plain', 18)]);
        put(b + i, x, SILL + high + 0.025, z, 0.31, 0.32, { turn: little(b + i * 2) * 0.35 });
      }
      for (let i = 0; i < 3; i++) put(b + i + 3, (i - 1) * 0.42 + 0.17, SILL, 0.2, 0.2, 0.2);
    },
    pieces(b) {
      lay([box(BAY, 0.04, 1.05, 0, SILL - 0.04, 0.58, wood, 'wood'), can(0.48, 0.5, 0.14, 0, SILL, 0.62, 0xe9e4d8, 'skin', 22), can(0.49, 0.49, 0.02, 0, SILL + 0.14, 0.62, ink, 'plain', 22)]);
      put(b, 0, SILL + 0.16, 0.62, 1.08, 1.22, { turn: little(b + 2) * 0.45 });
      put(b + 2, -0.52, SILL, 0.24, 0.26, 0.26, { turn: 0.3 });
      put(b + 3, 0.52, SILL, 0.24, 0.26, 0.26, { turn: -0.3 });
    },
    tables(b) {
      const seat = (s) => [box(0.38, 0.04, 0.38, s * 0.55, 0.45, 0.62, wood, 'wood'), box(0.04, 0.5, 0.36, s * 0.73, 0.47, 0.62, wood, 'wood'), ...[-1, 1].flatMap((u) => [-1, 1].map((v) => box(0.035, 0.45, 0.035, s * 0.55 + u * 0.16, 0, 0.62 + v * 0.16, wood)))];
      lay([can(0.4, 0.4, 0.035, 0, 0.74, 0.62, sign, 'plain', 20), can(0.41, 0.46, 0.17, 0, 0.58, 0.62, sign, 'weave', 14), can(0.04, 0.04, 0.6, 0, 0, 0.62, DARK), can(0.24, 0.26, 0.03, 0, 0, 0.62, DARK), ...seat(-1), ...seat(1),
        can(0.008, 0.008, 0.75, 0, 1.95, 0.62, DARK, 'plain', 5), can(0.05, 0.21, 0.17, 0, 1.78, 0.62, ink, 'plain', 16), ball(0.075, 0, 1.79, 0.62, 0xfff0c0), box(BAY, 0.03, 0.22, 0, SILL - 0.03, 0.14, wood, 'wood')]);
      put(b * 2, -0.19, 0.775, 0.58, 0.31, 0.3);
      put(b * 2 + 1, 0.2, 0.775, 0.64, 0.31, 0.32);
      put(b + 2, 0.02, 0.775, 0.84, 0.2, 0.26);
      for (let i = 0; i < 2; i++) put(b + i * 2 + 1, (i - 0.5) * 0.72, SILL, 0.14, 0.2, 0.2);
    },
    garden(b) {
      const steps = [[SILL, 0.24], [SILL + 0.3, 0.6], [SILL + 0.66, 0.96]];
      lay(steps.flatMap(([y, z]) => [box(BAY, 0.04, 0.34, 0, y - 0.04, z, wood, 'wood')]));
      steps.forEach(([y, z], line) => { for (let i = 0; i < 3; i++) put(b * 2 + line * 2 + i, (i - 1) * 0.43 + little(i + b) * 0.03, y, z, 0.48, 0.62 + line * 0.06, { turn: i + b }); });
      put(b + 1, 0, 2.28, 0.6, 0.4, 0.5, { hung: true, turn: b });
    },
    crates(b) {
      for (let line = 0; line < 3; line++) {
        const y = SILL + line * 0.33, z = 0.26 + line * 0.34;
        for (let k = 0; k < 2; k++) {
          const x = (k - 0.5) * 0.65, i = b * 2 + line * 3 + k;
          lay([box(0.6, 0.16, 0.03, x, y, z - 0.15, 0xc09a62, 'wood'), box(0.6, 0.22, 0.03, x, y, z + 0.16, 0xc09a62, 'wood'), ...[-1, 1].map((s) => box(0.02, 0.18, 0.3, x + s * 0.29, y, z, 0xc09a62, 'wood')), box(0.6, 0.08, 0.3, x, y + 0.02, z, 0x8a6a40), box(0.2, 0.1, 0.012, x, y + 0.03, z - 0.175, 0xfffbe0, 'label')]);
          for (let j = 0; j < 7; j++) put(i, x + (j < 4 ? j - 1.5 : j - 5) * 0.14, y + 0.1 + (j >> 2) * 0.07, z - 0.07 + (j >> 2) * 0.14, 0.2, 0.18, { turn: j * 1.7 });
        }
      }
      lay([box(BAY, 0.34, 0.9, 0, 0.02, 0.62, wood, 'wood')]);
    },
    hanging(b) {
      lay([box(BAY, 0.03, 0.03, 0, 2.2, 0.36, DARK), box(BAY, 0.03, 0.03, 0, 2.2, 0.82, DARK), box(BAY, 0.04, 1, 0, SILL - 0.04, 0.56, wood, 'wood')]);
      for (let i = 0; i < 3; i++) {
        const low = 1.98 + little(i + b * 3) * 0.1, x = (i - 1) * 0.43, z = i % 2 ? 0.82 : 0.36;
        lay([can(0.006, 0.006, 2.2 - low, x, low, z, DARK, 'plain', 4)]);
        put(b * 3 + i, x, low, z, 0.42, 0.74, { hung: true, turn: little(b + i) * 0.35 });
      }
      for (let i = 0; i < 3; i++) put(b * 2 + i + 2, (i - 1) * 0.42, SILL, i % 2 ? 0.3 : 0.62, 0.38, 0.5, { turn: little(b * 2 + i) * 0.4 });
    },
    books(b) {
      const spines = [0x7a1f1c, 0x1f4a3a, 0x24365f, 0xb58a3c, 0x5a3a6a, 0xd8cba8, 0x2a2522, 0x96502a], parts = [];
      for (let line = 0; line < 4; line++) {
        const y = SILL + 0.02 + line * 0.42;
        parts.push(box(BAY, 0.035, 0.26, 0, y - 0.035, 0.86, wood, 'wood'));
        for (let x = -BAY / 2 + 0.05, i = line * 5 + b * 11; x < BAY / 2 - 0.09; i++) {
          if (i % 9 === 8) { put(i, x + 0.11, y, 0.82, 0.2, 0.28); x += 0.25; continue; }
          const w = 0.03 + (i * 7 % 10) * 0.0035, h = 0.22 + (i * 13 % 9) * 0.013;
          const book = box(w, h, 0.18, 0, 0, 0, spines[(i * 5 + line) % 8], 'spine');
          if (i % 6 === 5) book[0].rotateZ(0.16);
          book[0].translate(x + w / 2, y, 0.86);
          parts.push(book);
          x += w + (i % 6 === 5 ? 0.05 : 0.003);
        }
      }
      parts.push(box(BAY, 1.78, 0.03, 0, SILL - 0.05, 1, wood, 'wood'), box(0.04, 1.78, 0.28, -BAY / 2 + 0.02, SILL - 0.05, 0.86, wood, 'wood'), box(BAY, 0.05, 0.5, 0, SILL - 0.05, 0.3, wood, 'wood'));
      lay(parts);
      for (let i = 0; i < 3; i++) put(b + i, (i - 1) * 0.42, SILL, 0.3, 0.33, 0.33, { turn: little(b + i) * 0.4 });
    },
    posters(b) {
      const tiles = ['hills', 'shapes', 'rocket'];
      lay([box(BAY, 0.04, 0.95, 0, SILL - 0.04, 0.55, wood, 'wood'), box(BAY, 1.75, 0.03, 0, SILL, 1.06, ink === 0xffffff ? 0xd8d2c4 : wood, 'wood'),
        ...[-0.33, 0.33].flatMap((x, i) => [box(0.54, 0.76, 0.03, x, SILL + 0.82, 1.03, i ? sign : DARK), box(0.48, 0.7, 0.02, x, SILL + 0.85, 1.01, 0xffffff, tiles[(b * 2 + i) % 3])])]);
      for (let i = 0; i < 3; i++) put(b * 2 + i, (i - 1) * 0.42, SILL, 0.72, 0.38, 0.66, { turn: little(b + i) * 0.35 });
      for (let i = 0; i < 4; i++) put(b * 2 + i + 1, (i - 1.5) * 0.32, SILL, 0.28, 0.25, 0.3, { turn: little(b * 3 + i) * 0.35 });
    },
    washers(b) {
      for (const s of [-1, 1]) {
        const x = s * 0.33, door = (r, hex, z) => { const p = can(r, r, 0.03, 0, 0, 0, hex, 'plain', 20); p[0].rotateX(Math.PI / 2).translate(x, 0.56, z); return p; };
        lay([box(0.62, 0.95, 0.62, x, 0.04, 0.95, 0xeef1f3), box(0.62, 0.13, 0.02, x, 0.84, 0.63, 0xb9c4cb), box(0.12, 0.06, 0.02, x + 0.18, 0.88, 0.62, 0x2fb36a), door(0.22, 0x8d999f, 0.625), door(0.18, 0x16242e, 0.61), door(0.15, 0x4d86a6, 0.6)]);
        put(b + (s > 0 ? 1 : 0), x, 0.99, 0.95, 0.44, 0.42, { turn: s * 0.2 });
      }
      lay([box(BAY * 0.85, 0.05, 0.3, 0, SILL - 0.05, 0.22, wood, 'wood')]);
      for (let i = 0; i < 2; i++) put(b + i + 2, (i - 0.5) * 0.5, SILL, 0.22, 0.28, 0.24);
    }
  };
  // Stock along the back wall
  const stock = (b) => lay([0.75, 1.2, 1.65].flatMap((y, line) => [box(BAY, 0.03, 0.3, 0, y, 3.38, wood, 'wood'), ...Array.from({ length: 5 }, (_, i) => {
    const pick = b * 7 + line * 3 + i, h = 0.17 + (pick * 5 % 4) * 0.035, x = (i - 2) * 0.25 + little(pick) * 0.03, hex = [sign, ink, 0xb4532f, 0xe2b84a, 0x4b7f6a, 0xe9e0cd][pick % 6];
    return pick % 3 ? box(0.17, h, 0.14, x, y + 0.03, 3.34, hex, 'label') : can(0.075, 0.075, h, x, y + 0.03, 3.34, hex, 'can', 9);
  })]));
  for (at = 0; at < BAYS; at++) {
    layouts[kind.layout](at);
    if (kind.layout !== 'books') stock(at);
  }
  // Further in: the counter with its till, and two lamps
  at = -1;
  lay([box(1.9, 0.92, 0.5, 0, FLOOR, COUNTER, wood, 'wood'), box(2, 0.05, 0.6, 0, 0.94, COUNTER, 0x3a3128, 'wood'), box(0.34, 0.16, 0.3, 0.55, 0.99, COUNTER, DARK), box(0.3, 0.24, 0.03, 0.55, 1.13, COUNTER + 0.05, 0xffffff, 'screen'),
    ...[-0.7, 0.7].flatMap((x) => [can(0.01, 0.01, 0.7, x, 2, COUNTER - 0.1, DARK, 'plain', 5), can(0.06, 0.24, 0.2, x, 1.82, COUNTER - 0.1, sign, 'plain', 16), ball(0.08, x, 1.83, COUNTER - 0.1, 0xfff0c0)])]);
  put(0, -0.55, 0.99, COUNTER, 0.36, 0.36);
  put(1, -0.1, 0.99, COUNTER, 0.3, 0.3);
  return pieces;
}

function merged(pieces) {
  let points = 0, corners = 0;
  for (const { model } of pieces) { points += model.position.length / 3; corners += model.index.length; }
  const position = new Float32Array(points * 3), normal = new Int8Array(points * 4), color = new Uint8Array(points * 4), uv = new Uint16Array(points * 2), index = new Uint32Array(corners);
  let p = 0, c = 0;
  for (const { model, x, y, z, scale, turn, bay, own } of pieces) {
    const n = model.position.length / 3, cs = Math.cos(turn), sn = Math.sin(turn), side = own ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const a = i * 3, o = p + i;
      const px = model.position[a] * scale, pz = model.position[a + 2] * scale, nx = model.normal[a], nz = model.normal[a + 2];
      // The street lies at +z here, where the front of the goods is; the woodwork was laid out from the street
      const tx = px * cs + pz * sn, tz = pz * cs - px * sn, ux = nx * cs + nz * sn, uz = nz * cs - nx * sn;
      position[o * 3] = x + tx;
      position[o * 3 + 1] = y + model.position[a + 1] * scale;
      position[o * 3 + 2] = tz * side - z;
      normal.set([ux * 127, model.normal[a + 1] * 127, uz * side * 127], o * 4);
      color.set([model.color[a], model.color[a + 1], model.color[a + 2], (bay + 1) * 30], o * 4);
      uv.set([model.uv[i * 2] * 65535, model.uv[i * 2 + 1] * 65535], o * 2);
    }
    for (let i = 0; i < model.index.length; i += 3) {
      index[c + i] = model.index[i] + p;
      index[c + i + 1] = model.index[i + (own ? 2 : 1)] + p;
      index[c + i + 2] = model.index[i + (own ? 1 : 2)] + p;
    }
    p += n;
    c += model.index.length;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('goodsNormal', new THREE.BufferAttribute(normal, 4, true));
  geometry.setAttribute('goodsColor', new THREE.BufferAttribute(color, 4, true)); // w: the bay it stands in + 1, times 30
  geometry.setAttribute('goodsUv', new THREE.BufferAttribute(uv, 2, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

const made = new Map();
function shopDisplay(row) {
  if (!made.has(row)) made.set(row, saved(`shop window ${row}`, () => merged(setOut(SHOP_KINDS[row]))));
  return made.get(row);
}

export { shopDisplay, BAYS, BAY, COUNTER, FLOOR };
