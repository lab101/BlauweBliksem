import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, blob, paint } from './motorcycle-model.js';
import { goodsModel } from './shop-goods.js';
import { SHOP_KINDS } from './shop-kinds.js';
import { SIDEWALK_EXTRAS } from './sidewalk-extras.js';

// What stands on the sidewalk in front of restaurants and plant stores, in metres, on y = 0
const STEEL = 0xc9ced2, BLACK = 0x1c1d21, WOOD = 0x9a6a3c, PALE = 0xc09a62;
const box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex);
const can = (r, h, x, y, z, hex, low = r, n = 18) => paint(new THREE.CylinderGeometry(r, low, h, n).translate(x, y + h / 2, z), hex);

const TABLE = 0.74, SEAT = 0.45; // m high

const table = (hex, round) => mergeGeometries([
  round ? can(0.35, 0.03, 0, TABLE - 0.03, 0, hex, 0.35, 28) : box(0.62, 0.03, 0.62, 0, TABLE - 0.03, 0, hex), can(0.022, TABLE - 0.05, 0, 0.02, 0, BLACK), can(0.05, 0.03, 0, 0, 0, BLACK, 0.24, 20),
  box(0.09, 0.11, 0.06, 0.02, TABLE, 0.02, STEEL), box(0.075, 0.05, 0.04, 0.02, TABLE + 0.09, 0.02, 0xffffff), can(0.018, 0.09, -0.07, TABLE, 0.02, 0xb3202a, 0.022, 10), can(0.018, 0.08, -0.11, TABLE, 0.03, 0xf0c040, 0.022, 10)
]);
// Its back at -z
const chair = (hex) => mergeGeometries([
  box(0.4, 0.03, 0.4, 0, SEAT - 0.03, 0, hex), ...[-1, 1].flatMap((s) => [bar([s * 0.18, 0, 0.18], [s * 0.17, SEAT - 0.02, 0.16], 0.012, BLACK), bar([s * 0.19, 0, -0.21], [s * 0.18, 0.86, -0.23], 0.013, BLACK)]),
  ...[0.56, 0.68, 0.8].map((y) => box(0.37, 0.07, 0.016, 0, y, -0.215, hex))
]);
// Someone's order on its way
const tray = () => mergeGeometries([can(0.19, 0.012, 0, 0, 0, 0x3a3b40, 0.17, 24)]);

const crate = () => mergeGeometries([box(0.62, 0.03, 0.42, 0, 0.02, 0, PALE), ...[0.04, 0.13, 0.22].flatMap((y) => [...[-1, 1].map((s) => box(0.62, 0.07, 0.018, 0, y, s * 0.2, WOOD)), ...[-1, 1].map((s) => box(0.018, 0.07, 0.4, s * 0.3, y, 0, WOOD))]), box(0.62, 0.02, 0.42, 0, 0.29, 0, PALE)]);
// Three steps up to the wall behind it (-z)
const steps = () => mergeGeometries([0, 1, 2].flatMap((i) => [box(1.5, 0.035, 0.28, 0, 0.22 + i * 0.24, 0.28 - i * 0.28, PALE), ...[-1, 1].map((s) => box(0.05, 0.22 + i * 0.24, 0.05, s * 0.68, 0, 0.28 - i * 0.28, WOOD))]));
const STEPS = [0, 1, 2].map((i) => [0.255 + i * 0.24, 0.28 - i * 0.28]); // height, m from the middle

// A zinc bucket full of flowers of one kind
function bucket(hex, heart) {
  const parts = [can(0.15, 0.3, 0, 0, 0, 0xaab2b7, 0.115), paint(new THREE.TorusGeometry(0.15, 0.01, 6, 22).rotateX(Math.PI / 2).translate(0, 0.3, 0), STEEL)];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 15) * 0.19, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.56 - r * 0.5 + (i % 3) * 0.025;
    parts.push(bar([x * 0.4, 0.26, z * 0.4], [x, y, z], 0.005, 0x3f8a3a), blob(0.047, [1, 0.6, 1], [x, y, z], hex), blob(0.02, [1, 0.7, 1], [x, y + 0.025, z], heart), blob(0.05, [0.35, 1, 1], [x * 0.9 + 0.03, y - 0.13, z * 0.9], 0x4a9a45));
  }
  return mergeGeometries(parts);
}

// One of the goods of the shops, so that its longest side (or its height) is `size` m
function goods(name, size, tall = false) {
  const { position, normal, color, uv, index, min, max } = goodsModel(name), geometry = new THREE.BufferGeometry();
  const scale = size / (tall ? max[1] - min[1] : Math.max(max[0] - min[0], max[2] - min[2], (max[1] - min[1]) * 0.8)), colors = new Float32Array(color.length);
  for (let i = 0; i < color.length; i++) colors[i] = (color[i] / 255) ** 2;
  geometry.setAttribute('position', new THREE.BufferAttribute(position.slice(), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal.slice(), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv.slice(), 2));
  geometry.setIndex(new THREE.BufferAttribute(index.slice(), 1));
  return geometry.translate(-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2).scale(scale, scale, scale);
}

const PLANTS = { monstera: 0.75, cactus: 0.42, fern: 0.5, snakeplant: 0.72, palm: 1.65, succulent: 0.24, orchid: 0.5, plant: 0.6, bonsai: 0.95, bouquet: 0.45, tulips: 0.42, violets: 0.3, sunflowers: 0.85, daisies: 0.36 }; // m high
const BARS = ['WINE BAR', 'CORNER BAR'], GLASSES = { wineglass: 0.2, beer: 0.16, redwine: 0.31, whitewine: 0.31, cocktail: 0.17 }; // m high
const EATERIES = SHOP_KINDS.filter((kind) => (kind.layout === 'tables' && !BARS.includes(kind.name)) || ['NOODLE KITCHEN', 'SUSHI BAR', 'TAQUERIA', 'BURGERS & SHAKES', 'PIZZA', 'COFFEE HOUSE', 'Gelato', 'WAFFLES & SHAKES', 'BAKERY'].includes(kind.name)).map((kind) => kind.name);
const INEDIBLE = ['lantern', 'tomato', 'potato', 'loaf', 'avocado', 'chili', 'berry', 'banana', 'candle'];
const menuOf = (kind) => [...new Set(kind.goods)].filter((name) => !INEDIBLE.includes(name) && !(name in PLANTS));
const FOODS = [...new Set(SHOP_KINDS.filter(({ name }) => EATERIES.includes(name) || BARS.includes(name)).flatMap(menuOf)), 'hotdog', 'pretzel'];

const SIDEWALK = {
  redTable: () => table(0xb3202a, true), woodTable: () => table(WOOD, false), whiteTable: () => table(0xf0ece2, true),
  redChair: () => chair(0xb3202a), woodChair: () => chair(PALE), greenChair: () => chair(0x2f6b4f), tray, crate, steps,
  roses: () => bucket(0xd01f3c, 0x8d1026), sunnies: () => bucket(0xffc21c, 0x5a3212), ...SIDEWALK_EXTRAS, lavender: () => bucket(0x8a62d0, 0xd9c6ff), peonies: () => bucket(0xf59abb, 0xfff0c0)
};
const DISHES = { ...Object.fromEntries(FOODS.map((name) => [name, () => goods(name, 0.23)])), ...Object.fromEntries(Object.entries(GLASSES).map(([name, high]) => [name, () => goods(name, high, true)])), ...Object.fromEntries(Object.entries(PLANTS).map(([name, high]) => [name, () => goods(name, high, true)])) };

export { SIDEWALK, DISHES, PLANTS, STEPS, TABLE, SEAT, EATERIES, BARS, menuOf };
