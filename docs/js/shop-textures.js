import * as THREE from 'three/webgpu';

// What the goods in the shops are printed with or made of: small pictures in one atlas, mostly light, as the goods
// bring their own colours
const TILES = ['plain', 'crust', 'wood', 'label', 'can', 'spine', 'weave', 'leaf', 'denim', 'meat', 'scales', 'skin', 'steel', 'hills', 'rocket',
  'shapes', 'clock', 'grooves', 'basket', 'sprinkles', 'cheese', 'screen', 'menu', 'noodles', 'pizza', 'fur', 'citrus', 'stripes', 'chocolate', 'rice', 'dots', 'pages'];
const ACROSS = 8, DOWN = 4, SIZE = 128;

const chance = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const grey = (v) => `rgb(${v},${v},${v})`;

function specks(c, next, n, low, high, small, big, squash = 1) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = grey(Math.round(low + next() * (high - low)));
    c.beginPath();
    c.ellipse(next() * SIZE, next() * SIZE, small + next() * (big - small), (small + next() * (big - small)) * squash, next() * 3, 0, 7);
    c.fill();
  }
}
const box = (c, fill, x, y, w, h) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
const dot = (c, fill, x, y, r) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const line = (c, ink, wide, ...points) => {
  c.strokeStyle = ink;
  c.lineWidth = wide;
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.stroke();
};

const DRAW = {
  crust(c, next) { specks(c, next, 260, 170, 255, 2, 9); specks(c, next, 60, 120, 165, 1, 3); },
  wood(c, next) { for (let y = 0; y < SIZE; y += 3) box(c, grey(190 + next() * 65), 0, y, SIZE, 3); for (let i = 0; i < 4; i++) box(c, grey(110), 0, i * 32, SIZE, 2); },
  label(c) { box(c, grey(205), 0, 0, SIZE, 14); box(c, '#fffdf2', 14, 30, 100, 62); dot(c, '#e0402c', 42, 60, 20); dot(c, '#ffd23c', 42, 60, 10); for (const [y, w] of [[42, 40], [56, 34], [70, 26]]) box(c, '#30353a', 70, y, w, 7); box(c, grey(170), 0, 108, SIZE, 8); },
  can(c) { box(c, '#d9dee2', 0, 0, SIZE, 12); box(c, '#d9dee2', 0, 116, SIZE, 12); for (const x of [0, 64]) { box(c, '#fffdf2', x + 8, 36, 48, 56); dot(c, '#d8402c', x + 32, 58, 14); box(c, '#30353a', x + 16, 78, 32, 6); } },
  spine(c) { box(c, '#e9c873', 0, 14, SIZE, 7); box(c, '#e9c873', 0, 108, SIZE, 7); box(c, '#f7efd8', 24, 40, 80, 40); for (const y of [48, 58, 68]) box(c, '#4a4038', 36, y, 56, 5); },
  weave(c, next) { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) box(c, grey(((x + y) % 2 ? 246 : 228) + next() * 9), x * 4, y * 4, 4, 4); },
  leaf(c, next) { specks(c, next, 80, 185, 250, 4, 14); line(c, grey(255), 4, [64, 0], [64, 128]); for (let y = 10; y < 120; y += 16) { line(c, grey(240), 2, [64, y + 14], [12, y]); line(c, grey(240), 2, [64, y + 14], [116, y]); } },
  denim(c, next) { for (let i = -32; i < 32; i++) line(c, grey(200 + next() * 55), 2, [i * 4, 0], [i * 4 + 128, 128]); for (const x of [20, 108]) for (let y = 0; y < SIZE; y += 9) box(c, '#ffc46b', x, y, 3, 6); },
  meat(c, next) { for (let i = 0; i < 16; i++) { const y = next() * SIZE; line(c, '#ffeee6', 1 + next() * 4, [0, y], [40, y + next() * 24 - 12], [90, y + next() * 24 - 12], [128, y]); } },
  scales(c) { for (let y = 0; y < 12; y++) for (let x = 0; x < 11; x++) { c.strokeStyle = grey(165); c.lineWidth = 2; c.beginPath(); c.arc(x * 12 + (y % 2) * 6, y * 11, 7, 0, Math.PI); c.stroke(); } },
  skin(c, next) { specks(c, next, 220, 215, 255, 1, 3); specks(c, next, 12, 170, 200, 1, 2); },
  steel(c, next) { for (let x = 0; x < SIZE; x += 2) box(c, grey(190 + next() * 65), x, 0, 2, SIZE); },
  hills(c) { box(c, '#8fd0ee', 0, 0, SIZE, SIZE); dot(c, '#ffe27a', 92, 32, 16); for (const [fill, y, x] of [['#7fb069', 84, 20], ['#4f8a55', 100, 100], ['#2f6b50', 120, 50]]) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y + 26, 90, 50, 0, 0, 7); c.fill(); } },
  rocket(c) { box(c, '#1c2550', 0, 0, SIZE, SIZE); for (let i = 0; i < 24; i++) dot(c, '#fff', (i * 53) % 128, (i * 37) % 128, 1.5); c.fillStyle = '#ff7a2f'; c.beginPath(); c.moveTo(50, 92); c.lineTo(64, 122); c.lineTo(78, 92); c.fill(); c.fillStyle = '#f4f1e6'; c.beginPath(); c.ellipse(64, 60, 18, 40, 0, 0, 7); c.fill(); dot(c, '#3fb2e0', 64, 50, 9); box(c, '#e23b3b', 40, 78, 48, 10); },
  shapes(c) { box(c, '#f4e6c8', 0, 0, SIZE, SIZE); dot(c, '#e2502f', 44, 46, 30); box(c, '#25547c', 58, 58, 52, 52); c.fillStyle = '#f2b632'; c.beginPath(); c.moveTo(14, 118); c.lineTo(48, 62); c.lineTo(82, 118); c.fill(); },
  clock(c) { dot(c, '#fffaf0', 64, 64, 62); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(c, '#22201d', i % 3 ? 3 : 7, [64 + Math.sin(a) * 46, 64 - Math.cos(a) * 46], [64 + Math.sin(a) * 57, 64 - Math.cos(a) * 57]); } line(c, '#22201d', 7, [64, 64], [40, 46]); line(c, '#22201d', 5, [64, 64], [88, 26]); },
  grooves(c) { for (let r = 62; r > 22; r -= 4) { c.strokeStyle = r % 8 ? grey(150) : grey(255); c.lineWidth = 2; c.beginPath(); c.arc(64, 64, r, 0, 7); c.stroke(); } },
  basket(c) { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { box(c, grey(150), x * 16, y * 16, 16, 16); box(c, grey((x + y) % 2 ? 250 : 215), x * 16 + 1, y * 16 + 2, 14, 12); } },
  sprinkles(c, next) { for (let i = 0; i < 90; i++) { const x = next() * SIZE, y = next() * SIZE, a = next() * 6; line(c, ['#ffffff', '#ffe14d', '#54d0e8', '#7be06a', '#ff5a5a'][i % 5], 4, [x, y], [x + Math.cos(a) * 9, y + Math.sin(a) * 9]); } },
  cheese(c, next) { for (let i = 0; i < 16; i++) { const x = next() * SIZE, y = next() * SIZE, r = 4 + next() * 9; dot(c, grey(175), x, y, r); dot(c, grey(215), x + 1, y + 2, r * 0.8); } },
  screen(c) { box(c, '#0b1530', 0, 0, SIZE, SIZE); box(c, '#2fe0b0', 0, 100, SIZE, 10); for (let i = 0; i < 5; i++) box(c, ['#ff4fa3', '#ffd23c', '#4fb8ff'][i % 3], 14 + i * 22, 24 + (i % 2) * 26, 14, 12); dot(c, '#fff', 64, 88, 6); },
  menu(c) { box(c, '#22231f', 0, 0, SIZE, SIZE); box(c, '#f3d27a', 24, 10, 80, 9); for (let i = 0; i < 6; i++) { box(c, '#e9e4d4', 12, 32 + i * 15, 56 + (i * 13) % 20, 5); box(c, '#f3d27a', 102, 32 + i * 15, 14, 5); } },
  noodles(c, next) { for (let i = 0; i < 46; i++) { const x = next() * SIZE, y = next() * SIZE; c.strokeStyle = grey(175 + next() * 80); c.lineWidth = 5; c.beginPath(); c.arc(x, y, 12 + next() * 24, next() * 6, next() * 6 + 3); c.stroke(); } },
  pizza(c, next) { box(c, '#c96a2a', 0, 0, SIZE, SIZE); dot(c, '#d0381f', 64, 64, 56); dot(c, '#f6c351', 64, 64, 51); for (let i = 0; i < 34; i++) dot(c, ['#ffe29a', '#eda93a'][i % 2], 24 + next() * 80, 24 + next() * 80, 4 + next() * 5); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 20 + (i % 3) * 11 : 0; dot(c, '#a8261a', 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 8); dot(c, '#c93c28', 63 + Math.cos(a) * r, 63 + Math.sin(a) * r, 6); } for (let i = 0; i < 8; i++) dot(c, '#3f8a34', 28 + next() * 72, 28 + next() * 72, 3); },
  fur(c, next) { for (let i = 0; i < 700; i++) { const x = next() * SIZE, y = next() * SIZE; line(c, grey(190 + next() * 65), 1.5, [x, y], [x + next() * 6 - 3, y + 7]); } },
  citrus(c) { dot(c, '#fff6df', 64, 64, 60); for (let i = 0; i < 8; i++) { c.fillStyle = grey(225); c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 52, i * Math.PI / 4 + 0.07, (i + 1) * Math.PI / 4 - 0.07); c.fill(); } },
  stripes(c) { for (let x = 0; x < SIZE; x += 32) box(c, '#e0332c', x, 0, 16, SIZE); },
  chocolate(c) { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { box(c, grey(150), x * 32, y * 32, 32, 32); box(c, grey(245), x * 32 + 2, y * 32 + 2, 27, 27); box(c, grey(210), x * 32 + 7, y * 32 + 7, 18, 18); } },
  rice(c, next) { box(c, grey(225), 0, 0, SIZE, SIZE); for (let i = 0; i < 260; i++) { const x = next() * SIZE, y = next() * SIZE, a = next() * 6; line(c, grey(240 + next() * 15), 4, [x, y], [x + Math.cos(a) * 7, y + Math.sin(a) * 7]); } },
  dots(c) { for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) dot(c, grey(150), 13 + x * 26, 13 + y * 26, 6); },
  pages(c, next) { for (let y = 0; y < SIZE; y += 2) box(c, grey(205 + next() * 50), 0, y, SIZE, 1); }
};

let atlas;
function goodsTexture() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = ACROSS * SIZE;
  canvas.height = DOWN * SIZE;
  const c = canvas.getContext('2d');
  TILES.forEach((name, i) => {
    c.save();
    c.translate((i % ACROSS) * SIZE, Math.floor(i / ACROSS) * SIZE);
    c.beginPath();
    c.rect(0, 0, SIZE, SIZE);
    c.clip();
    box(c, '#fff', 0, 0, SIZE, SIZE);
    DRAW[name]?.(c, chance(i + 11));
    c.restore();
  });
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  return atlas;
}

// Where (0..1) in the atlas a point of a tile lies; kept off its edges, as the smaller copies run into the next one
function onTile(name, u, v) {
  const i = TILES.indexOf(name);
  if (i < 0) throw new Error(`No picture called ${name}`);
  const inset = (t) => 0.06 + Math.min(1, Math.max(0, t)) * 0.88;
  return [((i % ACROSS) + inset(u)) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1 - inset(v)) / DOWN];
}

export { goodsTexture, onTile, TILES };
