import * as THREE from 'three/webgpu';
import { place } from './cockpit-parts.js';

// Everything on a dashboard with letters or a picture on it, drawn once on one sheet
const WIDE = 1024, HIGH = 1024, SANS = 'Inter, Arial, sans-serif', MONO = 'Menlo, Consolas, monospace';

const put = (c, value, x, y, size, color, { style = '600', align = 'center', font = SANS } = {}) => {
  c.font = `${style} ${size}px ${font}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(value, x, y);
};
const fill = (c, x, y, w, h, color, r = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const stroke = (c, color, width, points) => { c.strokeStyle = color; c.lineWidth = width; c.lineJoin = c.lineCap = 'round'; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const circle = (c, x, y, r, color, width = 0) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (width) { c.lineWidth = width; c.strokeStyle = color; c.stroke(); } else { c.fillStyle = color; c.fill(); } };

function map(c, w, h, { ground, street, main, way, park, water, ink }) {
  fill(c, 0, 0, w, h, ground);
  c.save();
  c.translate(w * 0.5, h * 0.62);
  c.rotate(-0.5);
  fill(c, -w, -h * 1.6, w * 0.42, h * 3, water);
  fill(c, w * 0.12, -h * 0.95, w * 0.24, h * 0.62, park);
  for (let i = -9; i < 10; i++) stroke(c, street, i % 3 ? 2 : 5, [[-w * 0.56, i * h * 0.13], [w, i * h * 0.13]]);
  for (let i = -3; i < 7; i++) stroke(c, i === 1 ? main : street, i === 1 ? 7 : 5, [[i * w * 0.13, -h * 1.5], [i * w * 0.13, h * 1.5]]);
  stroke(c, way, 9, [[0, h * 0.4], [0, -h * 0.26], [w * 0.26, -h * 0.26], [w * 0.26, -h * 1.2]]);
  c.restore();
  c.save();
  c.translate(w * 0.5, h * 0.66);
  circle(c, 0, 0, 17, 'rgba(255,255,255,0.9)');
  c.rotate(-0.5);
  c.fillStyle = '#1769ff';
  c.beginPath();
  c.moveTo(0, -12); c.lineTo(9, 9); c.lineTo(0, 4); c.lineTo(-9, 9);
  c.fill();
  c.restore();
  return ink;
}

const NIGHT = { ground: '#1a2230', street: '#34425a', main: '#5a6d8f', way: '#3fa0ff', park: '#1d3b2f', water: '#0f2c49', ink: '#f2f6fb' };
const DAY = { ground: '#e9ece6', street: '#ffffff', main: '#ffd980', way: '#2f7dff', park: '#bfe0b0', water: '#a9d2ee', ink: '#1a2028' };

function dial(c, w, { face = '#0c0e11', ink = '#e9edf0', marks, from = -125, to = 125, small = 4, red = 9, name, needle }) {
  const m = w / 2, at = (deg, r) => [m + Math.sin(deg * Math.PI / 180) * r, m - Math.cos(deg * Math.PI / 180) * r], last = marks.length - 1;
  circle(c, m, m, m - 1, face);
  for (let i = 0; i <= last * small; i++) {
    const deg = from + (to - from) * i / (last * small), big = i % small === 0, v = i / small;
    stroke(c, v >= red ? '#ff3b2c' : ink, big ? 3 : 1.5, [at(deg, m * (big ? 0.76 : 0.84)), at(deg, m * 0.92)]);
    if (big && marks[v] !== '') put(c, marks[v], ...at(deg, m * 0.58), w * 0.12, v >= red ? '#ff5a4a' : ink, { style: '700' });
  }
  put(c, name, m, m * 1.38, w * 0.075, ink, { style: '600' });
  if (needle === undefined) return;
  const deg = from + (to - from) * needle;
  stroke(c, '#ff5a2a', 4, [at(deg + 180, m * 0.12), at(deg, m * 0.76)]);
  circle(c, m, m, m * 0.12, '#1b1d20');
}

const rows = (c, x, y, w, count, step, color) => { for (let i = 0; i < count; i++) fill(c, x, y + i * step, w * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.3 + w))), step * 0.36, color, 3); };
const fan = (c, x, y, r, color) => { for (let i = 0; i < 4; i++) { c.save(); c.translate(x, y); c.rotate(i * Math.PI / 2); c.fillStyle = color; c.beginPath(); c.ellipse(r * 0.42, -r * 0.2, r * 0.5, r * 0.26, -0.4, 0, 7); c.fill(); c.restore(); } };
const heat = (c, x, y, r, color, back = false) => {
  c.strokeStyle = color; c.lineWidth = 2.5; c.beginPath();
  if (back) c.roundRect(x - r, y - r * 0.6, r * 2, r * 1.3, 3); else c.arc(x, y + r * 0.9, r * 1.3, Math.PI * 1.22, Math.PI * 1.78);
  c.stroke();
  for (const i of [-1, 0, 1]) { c.beginPath(); c.moveTo(x + i * r * 0.5, y + r * 0.7); c.bezierCurveTo(x + i * r * 0.5 - 5, y + r * 0.25, x + i * r * 0.5 + 5, y - r * 0.1, x + i * r * 0.5, y - r * 0.55); c.stroke(); }
};

// name: [x, y, w, h, draw]
const SHEET = {
  map: [0, 0, 448, 224, (c, w, h) => {
    map(c, w, h, NIGHT);
    fill(c, 12, 12, 138, 62, 'rgba(8,14,24,0.88)', 10);
    stroke(c, '#ffffff', 6, [[34, 62], [34, 38], [52, 38]]);
    stroke(c, '#ffffff', 5, [[46, 28], [56, 38], [46, 48]]);
    put(c, '300 m', 72, 34, 21, '#ffffff', { align: 'left', style: '700' });
    put(c, 'W 34th St', 72, 56, 13, '#9fb4cc', { align: 'left' });
    fill(c, 0, h - 34, w, 34, 'rgba(8,14,24,0.9)');
    put(c, '18:42', 16, h - 17, 16, '#ffffff', { align: 'left' });
    put(c, '4.2 km', w / 2, h - 17, 15, '#9fb4cc');
    put(c, '21°', w - 16, h - 17, 16, '#ffffff', { align: 'right' });
  }],
  media: [0, 224, 256, 288, (c, w, h) => {
    fill(c, 0, 0, w, h, '#0b0d12');
    const g = c.createLinearGradient(0, 0, 90, 90);
    g.addColorStop(0, '#ff9d3c'); g.addColorStop(1, '#a11f4d');
    fill(c, 18, 18, 90, 90, g, 8);
    circle(c, 63, 63, 25, 'rgba(255,255,255,0.35)', 3); circle(c, 63, 63, 7, 'rgba(255,255,255,0.8)');
    put(c, 'Night Drive', 122, 44, 18, '#ffffff', { align: 'left', style: '700' });
    put(c, 'FM 98.7', 122, 68, 14, '#ffb300', { align: 'left' });
    fill(c, 122, 90, 116, 4, '#333a45', 2); fill(c, 122, 90, 62, 4, '#ffb300', 2);
    for (let i = 0; i < 4; i++) { fill(c, 18 + i % 2 * 114, 124 + Math.floor(i / 2) * 58, 106, 50, '#191d26', 9); }
    fan(c, 71, 149, 15, '#8fd0ff'); heat(c, 185, 149, 12, '#ff8a4a'); heat(c, 71, 207, 12, '#ffb300', true); put(c, 'SPORT', 185, 207, 16, '#ff5a3c', { style: 'italic 800' });
    put(c, '20.5°', 18, 264, 22, '#ffffff', { align: 'left' }); put(c, '18:42', w - 18, 264, 18, '#8f9bad', { align: 'right' });
  }],
  laptop: [448, 0, 320, 208, (c, w, h) => {
    fill(c, 0, 0, w, h, '#0c2340');
    fill(c, 0, 0, w, 24, '#15406f');
    put(c, 'UNIT 21', 10, 13, 13, '#ffffff', { align: 'left', style: '800' }); put(c, '18:42', w - 10, 13, 13, '#bfe0ff', { align: 'right' });
    c.save(); c.beginPath(); c.rect(150, 32, 162, 136); c.clip(); c.translate(150, 32); map(c, 162, 136, NIGHT); c.restore();
    [['#ff4a3a', '10-31'], ['#ffb300', '10-53'], ['#5fd08a', '10-98'], ['#5fd08a', '10-98']].forEach(([color, code], i) => { fill(c, 8, 32 + i * 34, 134, 28, '#14375f', 4); fill(c, 8, 32 + i * 34, 5, 28, color); put(c, code, 22, 46 + i * 34, 13, '#ffffff', { align: 'left', style: '700' }); fill(c, 72, 40 + i * 34, 60, 4, '#7fa7d0', 2); fill(c, 72, 49 + i * 34, 42, 4, '#4f759c', 2); });
    for (let i = 0; i < 6; i++) { fill(c, 8 + i * 51, 176, 46, 24, i ? '#1b4b82' : '#b8322a', 4); put(c, `F${i + 1}`, 31 + i * 51, 188, 12, '#ffffff'); }
  }],
  phone: [768, 0, 112, 224, (c, w, h) => {
    map(c, w, h, DAY);
    fill(c, 6, 8, w - 12, 40, '#1c8a4b', 8);
    stroke(c, '#ffffff', 5, [[22, 40], [22, 26], [32, 26]]);
    put(c, '300 m', 42, 28, 17, '#ffffff', { align: 'left', style: '700' });
    fill(c, 0, h - 32, w, 32, '#ffffff'); put(c, '12 min', w / 2, h - 16, 15, '#1c8a4b', { style: '700' });
  }],
  licence: [448, 208, 208, 116, (c, w, h) => {
    fill(c, 0, 0, w, h, '#f4f1e6'); fill(c, 0, 0, w, 20, '#ffc107');
    put(c, 'TAXI DRIVER LICENSE', w / 2, 11, 12, '#1b1b1b', { style: '800' });
    fill(c, 10, 28, 56, 72, '#8fb0c8'); circle(c, 38, 56, 14, '#9a6a48'); c.fillStyle = '#2f4a6a'; c.beginPath(); c.ellipse(38, 100, 25, 24, 0, Math.PI, 0); c.fill(); fill(c, 24, 38, 28, 10, '#1c1512', 5);
    put(c, '5B 128', 78, 42, 22, '#1b1b1b', { align: 'left', style: '800', font: MONO });
    rows(c, 78, 62, 110, 4, 12, '#6b6f75');
  }],
  climate: [656, 224, 256, 80, (c, w, h) => {
    fill(c, 0, 0, w, h, '#0b0c0f');
    fill(c, 84, 8, 88, 30, '#101c22', 4); put(c, '21.0°', 128, 24, 19, '#9fe0ff', { style: '700' });
    for (let i = 0; i < 6; i++) { fill(c, 6 + i * 41.5, 44, 37, 30, '#1b1e23', 5); }
    fan(c, 24, 59, 11, '#dfe5ea'); heat(c, 66, 58, 9, '#dfe5ea'); heat(c, 107, 58, 9, '#dfe5ea', true); put(c, 'A/C', 149, 60, 13, '#ffb300', { style: '800' }); put(c, 'AUTO', 190, 60, 11, '#dfe5ea', { style: '800' }); put(c, 'OFF', 232, 60, 12, '#dfe5ea', { style: '800' });
    put(c, '−', 26, 24, 24, '#6fc3ff'); put(c, '+', 230, 24, 24, '#ff7a5a');
  }],
  radio: [656, 304, 256, 40, (c, w, h) => { fill(c, 0, 0, w, h, '#06140f'); put(c, 'FM  98.7', 12, 21, 24, '#7dffc8', { align: 'left', font: MONO, style: '700' }); put(c, '18:42', w - 12, 21, 24, '#7dffc8', { align: 'right', font: MONO, style: '700' }); }],
  tuner: [656, 344, 256, 40, (c, w, h) => { fill(c, 0, 0, w, h, '#2a1606'); [54, 60, 70, 80, 100, 120, 140, 160].forEach((n, i) => { put(c, n, 20 + i * 31, 14, 14, '#ffd28a', { style: '700' }); }); for (let i = 0; i < 40; i++) fill(c, 10 + i * 6.05, 27, 1.5, i % 5 ? 5 : 9, '#ffb35a'); fill(c, 138, 2, 3, 36, '#ff3a1a'); }],
  hazard: [912, 224, 64, 64, (c) => { fill(c, 0, 0, 64, 64, '#15171a', 10); stroke(c, '#ff3b2c', 5, [[32, 14], [52, 48], [12, 48], [32, 14]]); stroke(c, '#ff3b2c', 3, [[32, 29], [41, 43], [23, 43], [32, 29]]); }],
  start: [912, 288, 96, 96, (c, w) => { circle(c, 48, 48, 47, '#8a0f0f'); circle(c, 48, 48, 39, '#d8201c'); put(c, 'ENGINE', 48, 34, 14, '#ffffff', { style: '700' }); put(c, 'START', 48, 52, 18, '#ffffff', { style: '900' }); put(c, 'STOP', 48, 68, 11, '#ffffff', { style: '700' }); }],
  gates: [880, 0, 80, 80, (c) => { circle(c, 40, 40, 39, '#101114'); stroke(c, '#e9edf0', 3, [[20, 26], [20, 54]]); stroke(c, '#e9edf0', 3, [[40, 26], [40, 54]]); stroke(c, '#e9edf0', 3, [[60, 26], [60, 54]]); stroke(c, '#e9edf0', 3, [[20, 40], [60, 40]]); ['1', '3', '5'].forEach((n, i) => put(c, n, 20 + i * 20, 16, 13, '#e9edf0', { style: '800' })); ['2', '4', 'R'].forEach((n, i) => put(c, n, 20 + i * 20, 65, 13, '#e9edf0', { style: '800' })); }],
  prnd: [976, 80, 40, 136, (c, w, h) => { fill(c, 0, 0, w, h, '#0b0c0f', 8); ['P', 'R', 'N', 'D', 'S'].forEach((n, i) => put(c, n, 20, 18 + i * 25, 18, n === 'D' ? '#ff5a3c' : '#c9d0d8', { style: '800' })); }],
  grille: [448, 324, 128, 128, (c, w, h) => { fill(c, 0, 0, w, h, '#15161a'); for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) circle(c, 4 + x * 6.1 + y % 2 * 3, 4 + y * 6.1, 1.9, '#030304'); }],
  windows: [576, 324, 80, 60, (c, w, h) => { fill(c, 0, 0, w, h, '#0b0c0f', 6); for (let i = 0; i < 4; i++) { const x = 4 + i % 2 * 38, y = 4 + Math.floor(i / 2) * 27; fill(c, x, y, 34, 24, '#1f2227', 4); stroke(c, '#c9d0d8', 2, [[x + 10, y + 17], [x + 10, y + 9], [x + 16, y + 6], [x + 25, y + 6], [x + 25, y + 17], [x + 10, y + 17]]); } }],
  revs: [0, 512, 160, 160, (c, w) => dial(c, w, { marks: [0, 1, 2, 3, 4, 5, 6, 7, 8], red: 6.5, name: 'x1000 r/min' })],
  busRevs: [160, 512, 160, 160, (c, w) => dial(c, w, { marks: [0, 5, 10, 15, 20, 25, 30], small: 5, red: 5, name: 'x100 r/min' })],
  fuel: [320, 512, 160, 160, (c, w) => {
    dial(c, w, { marks: ['E', '', '½', '', 'F'], from: -100, to: 100, small: 2, name: '', needle: 0.72 });
    fill(c, 68, 108, 16, 22, '#e9edf0', 2); fill(c, 71, 111, 10, 7, '#0c0e11'); stroke(c, '#e9edf0', 2.5, [[84, 128], [90, 128], [90, 114], [86, 109]]);
  }],
  heatDial: [480, 512, 160, 160, (c, w) => { dial(c, w, { marks: ['C', '', '90', '', 'H'], from: -100, to: 100, small: 2, red: 3.4, name: '', needle: 0.5 }); stroke(c, '#e9edf0', 4, [[80, 106], [80, 122]]); circle(c, 80, 126, 6, '#e9edf0'); }],
  lightRevs: [640, 512, 160, 160, (c, w) => dial(c, w, { face: '#fff3e6', ink: '#7a3b56', marks: [0, 1, 2, 3, 4, 5, 6, 7, 8], red: 6.5, name: 'x1000 r/min' })],
  lightFuel: [800, 512, 160, 160, (c, w) => { dial(c, w, { face: '#fff3e6', ink: '#7a3b56', marks: ['E', '', '½', '', 'F'], from: -100, to: 100, small: 2, name: '', needle: 0.72 }); }],
  meter: [256, 224, 192, 96, (c, w, h) => { fill(c, 0, 0, w, h, '#0c0405'); put(c, 'FARE', 14, 14, 11, '#ff8a7a', { align: 'left' }); put(c, 'EXTRAS', w - 14, 14, 11, '#ff8a7a', { align: 'right' }); put(c, '12.80', 12, 49, 34, '#ff3422', { align: 'left', font: MONO, style: '700' }); put(c, '1.00', w - 12, 51, 21, '#ff3422', { align: 'right', font: MONO, style: '700' }); ['HIRED', 'RATE 1', 'TIME'].forEach((t, i) => { fill(c, 10 + i * 60, 74, 54, 16, i ? '#24262a' : '#2fae5a', 3); put(c, t, 37 + i * 60, 82.5, 10, '#ffffff', { style: '700' }); }); }],
  siren: [256, 320, 192, 64, (c, w, h) => { fill(c, 0, 0, w, h, '#0c0e11'); ['WAIL', 'YELP', 'PRTY', 'MAN', 'PA', 'LIGHTS'].forEach((t, i) => { fill(c, 6 + i % 3 * 61, 6 + Math.floor(i / 3) * 28, 57, 24, ['#a3231c', '#23262b', '#23262b', '#23262b', '#23262b', '#1c4fae'][i], 4); put(c, t, 34 + i % 3 * 61, 18 + Math.floor(i / 3) * 28, 12, '#ffffff', { style: '800' }); }); }],
  fare: [256, 384, 192, 128, (c, w, h) => { fill(c, 0, 0, w, h, '#0c2b1c'); put(c, 'TAP HERE', w / 2, 24, 22, '#ffffff', { style: '800' }); for (let i = 0; i < 4; i++) { c.strokeStyle = '#7dffb8'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2 - 30, 76, 14 + i * 14, -0.7, 0.7); c.stroke(); } put(c, '$2.90', w - 12, 114, 18, '#7dffb8', { align: 'right', style: '700' }); }],
  busKeys: [0, 672, 320, 192, (c, w, h) => {
    fill(c, 0, 0, w, h, '#1b1f24', 10);
    ['DOOR 1', 'DOOR 2', 'KNEEL', 'RAMP', 'LIGHTS', 'WIPER', 'FAN', 'HEAT', 'P.A.', 'SIGN', 'STOP', 'HAZ'].forEach((t, i) => { const x = 10 + i % 4 * 76, y = 10 + Math.floor(i / 4) * 60; fill(c, x, y, 70, 52, '#2b3037', 7); fill(c, x + 8, y + 8, 54, 9, ['#3cff6a', '#3cff6a', '#ffb300', '#ffb300', '#e9edf0', '#e9edf0', '#59c1ff', '#ff7a5a', '#e9edf0', '#e9edf0', '#ff3b2c', '#ff3b2c'][i], 3); put(c, t, x + 35, y + 35, 14, '#e9edf0', { style: '800' }); });
  }],
  gear: [320, 672, 96, 192, (c, w, h) => { fill(c, 0, 0, w, h, '#15181c', 8); ['R', 'N', 'D'].forEach((t, i) => { fill(c, 10, 10 + i * 60, 76, 52, t === 'D' ? '#2f7a45' : '#2b3037', 8); put(c, t, 48, 37 + i * 60, 34, '#ffffff', { style: '800' }); }); }],
  visor: [416, 672, 192, 64, (c, w, h) => { fill(c, 0, 0, w, h, '#f6f3ea', 4); fill(c, 0, 0, w, 18, '#ffb300', 4); put(c, 'AIRBAG', w / 2, 10, 13, '#1b1b1b', { style: '900' }); rows(c, 12, 26, 168, 3, 12, '#8a8d92'); }],
  toggles: [416, 736, 256, 40, (c, w, h) => { fill(c, 0, 0, w, h, '#b9bfc5'); ['IGN', 'FUEL', 'FAN', 'PUMP', 'LINE'].forEach((t, i) => put(c, t, 28 + i * 50, 21, 15, '#16181b', { style: '800' })); }],
  sheet: [608, 672, 128, 64, (c, w, h) => { fill(c, 0, 0, w, h, '#1d2026', 6); rows(c, 10, 10, 60, 4, 13, '#c9d0d8'); }],
  keys: [416, 776, 256, 88, (c, w, h) => { fill(c, 0, 0, w, h, '#17191d'); for (let y = 0; y < 4; y++) for (let x = 0; x < 12; x++) { fill(c, 5 + x * 20.6, 5 + y * 20.4, 18, 18, '#2a2e35', 3); put(c, 'QWERTYUIOP[]ASDFGHJKL;→ZXCVBNM,./↑←↓→1234567890-='[y * 12 + x] ?? '', 14 + x * 20.6, 14 + y * 20.4, 10, '#dfe5ea'); } }],
  wheelKeys: [736, 672, 96, 64, (c, w, h) => { fill(c, 0, 0, w, h, '#101216', 12); circle(c, 48, 32, 25, '#22262c'); circle(c, 48, 32, 10, '#30353d'); stroke(c, '#e9edf0', 3, [[48, 11], [48, 17]]); stroke(c, '#e9edf0', 3, [[45, 14], [51, 14]]); stroke(c, '#e9edf0', 3, [[45, 51], [51, 51]]); put(c, '‹', 14, 31, 26, '#e9edf0'); put(c, '›', 82, 31, 26, '#e9edf0'); }],
  icecream: [672, 736, 256, 128, (c, w, h) => { fill(c, 0, 0, w, h, '#fff3e6', 8); [['#ff8fc0', 'Berry'], ['#8fd9c8', 'Mint'], ['#ffd76a', 'Lemon'], ['#8a5a3a', 'Cocoa']].forEach(([color, t], i) => { circle(c, 24, 20 + i * 29, 10, color); put(c, t, 46, 21 + i * 29, 18, '#7a3b56', { align: 'left', font: 'Georgia, serif', style: '700' }); put(c, `$${3 + i % 2}.50`, w - 14, 21 + i * 29, 17, '#7a3b56', { align: 'right' }); }); }]
};

function draw(c) {
  for (const [x, y, w, h, paint] of Object.values(SHEET)) {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.translate(x, y);
    paint(c, w, h);
    c.restore();
  }
}

let sheet = null;
function printTexture() {
  if (sheet) return sheet;
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH;
  draw(canvas.getContext('2d'));
  sheet = new THREE.CanvasTexture(canvas);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 8;
  return sheet;
}

// A picture of the sheet on a small pane that faces the driver. w, h in metres; glow: how much light it gives
function print(name, [w, h], at, { turn, glow = 0, round = false } = {}) {
  const [x, y, across, down] = SHEET[name], g = round ? new THREE.CircleGeometry(w / 2, 40) : new THREE.PlaneGeometry(w, h), { uv, position } = g.attributes, inset = 0.75;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + inset + uv.getX(i) * (across - inset * 2)) / WIDE, 1 - (y + inset + (1 - uv.getY(i)) * (down - inset * 2)) / HIGH);
  g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(position.count).fill(glow), 1));
  place(g.rotateY(Math.PI), at, turn);
  g.userData.kind = 'print';
  return g;
}

// A mirror. inside: 1 for the one under the roof, 0 for those on the doors, where flip is -1 on the left. See cockpit-mirror.js
function mirrorPane([w, h], at, inside, turn, flip = 1, oval = false) {
  const g = oval ? new THREE.CircleGeometry(0.5, 32).scale(w, h, 1) : new THREE.PlaneGeometry(w, h), { uv, position } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 - 1) * flip, uv.getY(i) * 2 - 1);
  g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(position.count).fill(inside || Math.min(0, flip)), 1));
  place(g.rotateY(Math.PI), at, turn);
  g.userData.kind = 'mirror';
  return g;
}

export { mirrorPane, print, printTexture };
