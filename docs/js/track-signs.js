import * as THREE from 'three/webgpu';

// The pictures on the boards around the circuit, all on one sheet. The names are made up
const WIDE = 1024, HIGH = 256, ROWS = 12;
const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

const bolt = (c, x, y, s, color) => {
  c.fillStyle = color;
  c.beginPath();
  for (const [px, py] of [[0.62, 0], [0.12, 0.56], [0.44, 0.56], [0.3, 1], [0.88, 0.38], [0.54, 0.38], [0.8, 0]]) c.lineTo(x + px * s, y + py * s);
  c.fill();
};

function words(c, text, x, y, size, color, { slant = 0, align = 'center', most = 900 } = {}) {
  c.save();
  c.translate(x, y);
  c.transform(1, 0, -slant, 1, 0, 0);
  c.font = `900 ${size}px ${FONT}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, 0, 0, most);
  c.restore();
}

const DRAW = {
  bliksem(c) {
    c.fillStyle = '#0d2f7a'; c.fillRect(0, 0, WIDE, HIGH);
    c.fillStyle = '#1c6fe0'; c.beginPath(); c.moveTo(0, HIGH); c.lineTo(340, 0); c.lineTo(520, 0); c.lineTo(180, HIGH); c.fill();
    bolt(c, 40, 24, 206, '#ffd21f');
    words(c, 'BLAUWE BLIKSEM', 625, 134, 98, '#ffffff', { slant: 0.2, most: 730 });
  },
  start(c) {
    c.fillStyle = '#101216'; c.fillRect(0, 0, WIDE, HIGH);
    for (let i = 0; i < 40; i++) for (let k = 0; k < 2; k++) for (const y of [0, HIGH - 52]) { c.fillStyle = (i + k) % 2 ? '#f4f1e8' : '#101216'; c.fillRect(i * 26, y + k * 26, 26, 26); }
    words(c, 'START / FINISH', 512, 132, 118, '#ffffff', { slant: 0.12 });
  },
  dustline(c) {
    c.fillStyle = '#e8821e'; c.fillRect(0, 0, WIDE, HIGH);
    c.fillStyle = '#c4570f';
    for (let i = 0; i < 5; i++) c.fillRect(0, 176 + i * 17, WIDE - i * 130, 8);
    words(c, 'DUSTLINE', 512, 104, 150, '#fff3dc', { slant: 0.22 });
    words(c, 'SHOCKS & SPRINGS', 770, 214, 40, '#3a1a08');
  },
  redrock(c) {
    c.fillStyle = '#b3271d'; c.fillRect(0, 0, WIDE, HIGH);
    c.strokeStyle = '#17120f'; c.lineWidth = 40; c.beginPath(); c.arc(140, 128, 82, 0, 7); c.stroke();
    c.strokeStyle = '#f3ead9'; c.lineWidth = 7; c.beginPath(); c.arc(140, 128, 56, 0, 7); c.stroke();
    words(c, 'REDROCK', 630, 106, 136, '#fff6e6', { most: 720 });
    words(c, 'TYRES', 630, 206, 62, '#17120f');
  },
  mesa(c) {
    c.fillStyle = '#f2e4c6'; c.fillRect(0, 0, WIDE, HIGH);
    c.fillStyle = '#d8562a'; c.beginPath(); for (const [x, y] of [[0, 256], [40, 170], [70, 90], [210, 90], [240, 165], [300, 175], [320, 120], [390, 120], [410, 256]]) c.lineTo(x, y); c.fill();
    c.fillStyle = '#f0b03a'; c.beginPath(); c.arc(300, 66, 40, 0, 7); c.fill();
    words(c, 'Mesa Cola', 700, 122, 122, '#7c1d12', { slant: 0.16, most: 600 });
    c.fillStyle = '#7c1d12'; c.fillRect(440, 198, 520, 9);
  },
  sundown(c) {
    const g = c.createLinearGradient(0, 0, 0, HIGH); g.addColorStop(0, '#f6c04a'); g.addColorStop(1, '#d9472b');
    c.fillStyle = g; c.fillRect(0, 0, WIDE, HIGH);
    c.fillStyle = '#fff2cf'; c.beginPath(); c.arc(150, 170, 88, Math.PI, 0); c.fill();
    for (let i = 0; i < 3; i++) c.fillRect(44, 184 + i * 24, 212, 11);
    words(c, 'SUNDOWN', 630, 108, 128, '#ffffff', { most: 700 });
    words(c, 'FUEL & OIL', 630, 206, 58, '#4a130b');
  },
  coyote(c) {
    c.fillStyle = '#17404a'; c.fillRect(0, 0, WIDE, HIGH);
    c.fillStyle = '#f0d9a8'; c.beginPath(); for (const [x, y] of [[70, 226], [84, 130], [60, 60], [104, 86], [138, 82], [176, 44], [178, 104], [236, 150], [220, 172], [160, 168], [170, 226]]) c.lineTo(x, y); c.fill();
    words(c, 'COYOTE', 620, 104, 140, '#f0d9a8', { most: 680 });
    words(c, 'BRAKES', 620, 204, 60, '#e98b3a');
  },
  pits(c) {
    c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, WIDE, HIGH);
    c.fillStyle = '#0d2f7a'; c.fillRect(0, 196, WIDE, 60);
    bolt(c, 26, 20, 160, '#1c6fe0');
    words(c, 'DESERT CIRCUIT', 590, 106, 108, '#0d2f7a', { slant: 0.12, most: 780 });
  },
  arrows(c) {
    c.fillStyle = '#c3261c'; c.fillRect(0, 0, WIDE, HIGH);
    c.fillStyle = '#f7f3ea';
    for (let i = 0; i < 4; i++) { const x = 30 + i * 256; c.beginPath(); for (const [px, py] of [[0, 20], [90, 20], [190, 128], [90, 236], [0, 236], [100, 128]]) c.lineTo(x + px, py); c.fill(); }
  },
  marks(c) {
    ['150', '100', '50', 'PIT'].forEach((text, i) => {
      c.fillStyle = i === 3 ? '#0d2f7a' : '#f6f3ea'; c.fillRect(i * 256, 0, 256, HIGH);
      c.lineWidth = 18; c.strokeStyle = i === 3 ? '#ffd21f' : '#c3261c'; c.strokeRect(i * 256 + 9, 9, 238, HIGH - 18);
      words(c, text, i * 256 + 128, 134, 104, i === 3 ? '#ffffff' : '#14161a', { most: 200 });
    });
  },
  numbers(c) {
    c.fillStyle = '#16305f'; c.fillRect(0, 0, WIDE, HIGH);
    for (let i = 0; i < 12; i++) {
      const x = i % 6 * 170, y = Math.floor(i / 6) * 128;
      c.fillStyle = i % 2 ? '#16305f' : '#1d3f7c'; c.fillRect(x, y, 170, 128);
      words(c, String(i + 1), x + 85, y + 68, 92, '#ffffff');
    }
  },
  prices(c) {
    c.fillStyle = '#f6ead0'; c.fillRect(0, 0, WIDE, HIGH);
    ['REGULAR', 'SUPER', 'DIESEL', 'ICE'].forEach((text, i) => {
      c.fillStyle = ['#d9472b', '#e9a02c', '#17404a', '#3a8fc0'][i]; c.fillRect(i * 256 + 8, 8, 240, 78);
      words(c, text, i * 256 + 128, 50, 44, '#ffffff', { most: 220 });
      words(c, ['1.62', '1.79', '1.58', '3.00'][i], i * 256 + 128, 168, 92, '#22201c', { most: 226 });
    });
  }
};
const NAMES = Object.keys(DRAW);

function signSheet() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH * ROWS;
  const c = canvas.getContext('2d');
  NAMES.forEach((name, i) => {
    c.save();
    c.beginPath();
    c.rect(0, i * HIGH, WIDE, HIGH);
    c.clip();
    c.translate(0, i * HIGH);
    DRAW[name](c);
    c.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Where a picture lies on the sheet, as [left, bottom, right, top]; part: [from, to] of its width, rows: of its height
function pictureAt(name, [from, to] = [0, 1], [low, high] = [0, 1]) {
  const i = NAMES.indexOf(name), edge = 1.5 / HIGH, y = (v) => 1 - (i + 1 - Math.max(edge, Math.min(1 - edge, v))) / ROWS;
  return [from, y(low), to, y(high)];
}

const BRANDS = ['bliksem', 'dustline', 'redrock', 'mesa', 'sundown', 'coyote'];

export { BRANDS, pictureAt, signSheet };
