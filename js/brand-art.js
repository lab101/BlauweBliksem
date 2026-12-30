import * as THREE from 'three/webgpu';
import { printParcels } from './parcel-van-model.js';
import { printFirms } from './truck-models.js';

// The advertising of the firms with trucks, on one sheet: two columns of pictures, twice as wide as high, and a row of signs
const SHEET = 2048, CELL = [1024, 512], SIGN = [512, 256];
const FIRMS = {
  bananas: { wall: 0xf2c230, band: 0x2c7a4b, dark: 0x1f5a36 },
  pianos: { wall: 0x223a63, band: 0xe4b04a, dark: 0x141f36 },
  gravel: { wall: 0xb9462d, band: 0x2f3236, dark: 0x1f2124 },
  concrete: { wall: 0x23818d, band: 0xf0ede4, dark: 0x12454c },
  parcel: { wall: 0x8fd6bd, band: 0xff8a3c, dark: 0x43214f },
  garbage: { wall: 0x2f8f5b, band: 0xffb81c, dark: 0x1b4a31 }
};
const NAMES = Object.keys(FIRMS), SIGNS = ['in', 'out', 'yard', 'office'];

const cellOf = (firm) => [NAMES.indexOf(firm) % 2 * CELL[0], Math.floor(NAMES.indexOf(firm) / 2) * CELL[1], ...CELL];
const signOf = (name) => [SIGNS.indexOf(name) * SIGN[0], 3 * CELL[1], ...SIGN];
const place = ([x, y, w, h]) => [x / SHEET, 1 - (y + h) / SHEET, w / SHEET, h / SHEET];
const artOf = (firm) => place(cellOf(firm)), signAt = (name) => place(signOf(name));

const font = (c, style, size) => { c.font = `${style} ${size}px Inter, Arial, sans-serif`; };
const blob = (c, points, fill, line, width = 8) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (!line) return;
  c.strokeStyle = line;
  c.lineWidth = width;
  c.stroke();
};
const round = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };

const PICTURES = {
  // A heap of boulders, the largest with a guitar
  gravel(c, trucks) {
    c.fillStyle = '#c7472c';
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = '#2a2c30';
    c.fillRect(0, 420, 1024, 92);
    c.drawImage(trucks, 0, 512, 1024, 256, 20, 22, 1000, 250);
    for (const [x, y, r, shade] of [[90, 420, 70, '#8d8a84'], [215, 436, 54, '#75726c'], [930, 415, 78, '#8d8a84'], [800, 438, 52, '#75726c'], [360, 440, 46, '#a5a29b'], [690, 446, 40, '#a5a29b']]) {
      blob(c, Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2, k = r * (0.82 + 0.2 * Math.sin(i * 5.1 + x)); return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.86]; }), shade, '#2a2c30');
    }
    c.save();
    c.translate(520, 388);
    c.rotate(-0.24);
    blob(c, [[-150, -46], [-96, -62], [-52, -30], [0, -44], [22, -10], [22, 14], [0, 42], [-52, 30], [-104, 66], [-156, 44], [-138, 0]], '#ffb81c', '#2a2c30');
    c.fillStyle = '#5a3a20';
    c.fillRect(8, -13, 230, 26);
    blob(c, [[236, -20], [300, -34], [306, 8], [236, 20]], '#2a2c30');
    c.fillStyle = '#2a2c30';
    c.fillRect(-70, -26, 14, 52);
    c.fillRect(-30, -26, 14, 52);
    c.restore();
  },
  // The drum, turning
  concrete(c, trucks) {
    c.fillStyle = '#1f7f8c';
    c.fillRect(0, 0, 1024, 512);
    c.drawImage(trucks, 1024, 512, 1024, 256, 20, 24, 1000, 250);
    c.save();
    c.translate(512, 392);
    c.rotate(-0.09);
    blob(c, [[-330, -34], [-210, -104], [60, -112], [250, -62], [330, -46], [330, 38], [250, 54], [60, 104], [-210, 96], [-330, 28]], '#f0ede4', '#0e3f46', 10);
    c.clip();
    for (let i = -5; i < 6; i++) blob(c, [[i * 118, -130], [i * 118 + 44, -130], [i * 118 + 104, 130], [i * 118 + 60, 130]], '#ff8a3c');
    c.restore();
    c.strokeStyle = '#f0ede4';
    c.lineWidth = 12;
    c.lineCap = 'round';
    for (const [x, turn] of [[120, 0.4], [904, 3.5]]) for (const r of [44, 78]) { c.beginPath(); c.arc(x, 392, r, turn, turn + 4.2); c.stroke(); }
  },
  // A bin that lifts its lid
  garbage(c, trucks) {
    c.fillStyle = '#2f8f5b';
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = '#ffb81c';
    c.fillRect(0, 452, 1024, 60);
    c.drawImage(trucks, 0, 768, 512, 256, 400, 60, 640, 320);
    blob(c, [[96, 190], [354, 190], [326, 470], [124, 470]], '#9aa3a6', '#1b2a22', 10);
    c.fillStyle = '#6f787b';
    for (let i = 0; i < 5; i++) blob(c, [[128 + i * 44, 208], [146 + i * 44, 208], [150 + i * 36, 456], [136 + i * 36, 456]], '#6f787b');
    for (const [x, y, r, hex] of [[160, 178, 40, '#17181b'], [232, 162, 46, '#e8e6e0'], [300, 180, 38, '#17181b']]) round(c, x, y, r, hex);
    c.save();
    c.translate(226, 96);
    c.rotate(-0.24);
    blob(c, [[-150, 0], [-120, -30], [120, -30], [150, 0], [150, 20], [-150, 20]], '#b8c0c3', '#1b2a22', 10);
    c.fillStyle = '#1b2a22';
    c.fillRect(-28, -52, 56, 22);
    c.restore();
    for (const x of [196, 262]) { round(c, x, 300, 22, '#ffffff'); round(c, x + 5, 304, 10, '#1b2a22'); }
    c.strokeStyle = '#1b2a22';
    c.lineWidth = 9;
    c.beginPath();
    c.arc(228, 346, 40, 0.3, Math.PI - 0.3);
    c.stroke();
  }
};

function drawSign(c, name) {
  const [x, y, w, h] = signOf(name), go = name === 'in' || name === 'out';
  c.save();
  c.translate(x, y);
  c.fillStyle = name === 'in' ? '#1c7c46' : name === 'out' ? '#b3261e' : name === 'yard' ? '#f3c21c' : '#1b2230';
  c.fillRect(0, 0, w, h);
  c.fillStyle = name === 'yard' ? '#17181b' : '#ffffff';
  c.textAlign = 'center';
  if (name === 'yard') {
    font(c, '900', 92);
    c.fillText('TRUCKS', w / 2, 118, 470);
    font(c, '700', 52);
    c.fillText('beep back at them', w / 2, 192, 470);
  } else if (go) {
    font(c, '900', 158);
    c.fillText(name.toUpperCase(), w / 2 - 62, 184, 330);
    const down = name === 'in' ? 1 : -1;
    blob(c, [[436, 128 + 76 * down], [386, 128 + 6 * down], [418, 128 + 6 * down], [418, 128 - 70 * down], [454, 128 - 70 * down], [454, 128 + 6 * down], [486, 128 + 6 * down]], '#ffffff');
  } else {
    font(c, '800', 110);
    c.fillText('OFFICE', w / 2, 168, 460);
  }
  c.restore();
}

let sheet = null;
// The canvas with everything, made once
function brandSheet() {
  if (sheet) return sheet;
  const other = (w, h, draw) => { const one = document.createElement('canvas'); one.width = w; one.height = h; draw(one.getContext('2d')); return one; };
  const trucks = other(2048, 1024, printFirms), parcels = other(1024, 1024, printParcels);
  sheet = other(SHEET, SHEET, (c) => {
    for (const firm of NAMES) {
      const [x, y, w, h] = cellOf(firm);
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      c.translate(x, y);
      if (firm === 'bananas') c.drawImage(trucks, 0, 0, w, h, 0, 0, w, h);
      else if (firm === 'pianos') c.drawImage(trucks, 1024, 0, w, h, 0, 0, w, h);
      else if (firm === 'parcel') {
        c.fillStyle = '#8fd6bd';
        c.fillRect(0, 0, w, h);
        c.drawImage(parcels, 0, 0, w, h, 0, 0, w, h);
      } else PICTURES[firm](c, trucks);
      c.restore();
    }
    for (const name of SIGNS) drawSign(c, name);
  });
  return sheet;
}

let map = null;
function brandMap() {
  if (map) return map;
  map = new THREE.CanvasTexture(brandSheet());
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  return map;
}

export { FIRMS, NAMES as FIRM_NAMES, artOf, brandMap, cellOf, signAt };
