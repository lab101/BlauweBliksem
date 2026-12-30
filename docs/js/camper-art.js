// The paintings on the hippie vans: three vans, each with its own. What stays open shows the van's paint
import { stick } from './camper-stickers.js';

const SIDE = 1420, WIDE = 3480, HIGH = 512, LOOKS = 3;
const SHEET = { left: [0, 0, SIDE / WIDE, 1], right: [1430 / WIDE, 0, SIDE / WIDE, 1], front: [2860 / WIDE, 0, 300 / WIDE, 1], rear: [3170 / WIDE, 0, 300 / WIDE, 1] };

function flower(c, x, y, r, petals, tint, heart, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.fillStyle = tint;
  for (let i = 0; i < petals; i++) {
    c.rotate(Math.PI * 2 / petals);
    c.beginPath();
    c.ellipse(0, -r * 0.6, r * 0.62 * Math.sin(Math.PI / petals) * 1.35, r * 0.44, 0, 0, 7);
    c.fill();
  }
  c.fillStyle = heart;
  c.beginPath();
  c.arc(0, 0, r * 0.27, 0, 7);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath();
  c.arc(-r * 0.07, -r * 0.08, r * 0.1, 0, 7);
  c.fill();
  c.restore();
}

function peace(c, x, y, r, ink) {
  c.strokeStyle = ink;
  c.lineWidth = r * 0.17;
  c.lineCap = 'butt';
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.moveTo(x, y - r);
  c.lineTo(x, y + r);
  for (const s of [-1, 1]) { c.moveTo(x, y); c.lineTo(x + s * r * 0.71, y + r * 0.71); }
  c.stroke();
}

function sun(c, x, y, r, tint, face) {
  c.fillStyle = tint;
  for (let i = 0; i < 14; i++) {
    c.save();
    c.translate(x, y);
    c.rotate(i / 14 * Math.PI * 2);
    c.beginPath();
    c.moveTo(-r * 0.2, -r);
    c.quadraticCurveTo(r * 0.16, -r * 1.25, r * 0.02, -r * (i % 2 ? 1.75 : 1.45));
    c.quadraticCurveTo(r * 0.3, -r * 1.2, r * 0.2, -r);
    c.fill();
    c.restore();
  }
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  c.strokeStyle = c.fillStyle = face;
  c.lineWidth = r * 0.08;
  c.lineCap = 'round';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.35, y - r * 0.05, r * 0.16, Math.PI, 0); c.stroke(); }
  c.beginPath();
  c.arc(x, y + r * 0.1, r * 0.45, 0.35, Math.PI - 0.35);
  c.stroke();
}

function rainbow(c, x, y, r, wide, tints) {
  c.lineWidth = wide;
  tints.forEach((tint, i) => { c.strokeStyle = tint; c.beginPath(); c.arc(x, y, r - i * wide * 0.96, Math.PI, 0); c.stroke(); });
}

function wave(c, y, high, long, tint, w, thick) {
  c.fillStyle = tint;
  c.beginPath();
  for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x / long * Math.PI * 2) * high);
  for (let x = w; x >= 0; x -= 8) c.lineTo(x, y + thick + Math.sin(x / long * Math.PI * 2 + 0.5) * high);
  c.fill();
}

const words = (c, text, x, y, size, ink, wide, edge = null) => {
  c.font = `italic 900 ${size}px "Arial Rounded MT Bold", Inter, Arial, sans-serif`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  if (edge) { c.strokeStyle = edge; c.lineWidth = size * 0.2; c.strokeText(text, x, y, wide); }
  c.fillStyle = ink;
  c.fillText(text, x, y, wide);
};

// Each draws on the lower half of a side (the paint begins at `line`), and on the nose and the back
const PAINTINGS = [
  {
    side(c, w, line) {
      [[330, 34, '#ff7eb6', '#ffe14d'], [1120, 40, '#ffe14d', '#ff6a3c'], [500, 40, '#ffe14d', '#ff5d92'], [930, 34, '#ffffff', '#ff7eb6']].forEach(([x, r, a, b], i) => flower(c, x, line + 72 + (i % 3) * 24, r, 5 + i % 2, a, b, i));
      peace(c, 712, line + 92, 58, '#ffffff');
    },
    nose(c, w, line) { flower(c, w / 2 - 112, line + 34, 25, 6, '#ff7eb6', '#ffe14d'); flower(c, w / 2 + 112, line + 34, 25, 5, '#ffe14d', '#ff6a3c', 0.4); },
    back(c, w, line) { peace(c, w / 2 - 172, line + 150, 20, '#ffffff'); flower(c, w / 2 + 172, line + 150, 25, 6, '#ffffff', '#ffb81c'); }
  },
  {
    side(c, w, line) {
      wave(c, line + 26, 16, 420, '#ff8a3c', w, 30);
      wave(c, line + 62, 16, 420, '#ffd23c', w, 28);
      wave(c, line + 96, 16, 420, '#ff5d92', w, 26);
      sun(c, 712, line + 88, 46, '#fff0b0', '#c2541d');
      words(c, 'far out', 420, line + 116, 74, '#ffffff', 300, '#7a2f8f');
      words(c, 'far out', 1000, line + 116, 74, '#ffffff', 300, '#7a2f8f');
    },
    nose(c, w, line) { sun(c, w / 2 - 112, line + 36, 15, '#fff0b0', '#c2541d'); flower(c, w / 2 + 112, line + 34, 25, 7, '#ffffff', '#ff5d92'); },
    back(c, w, line) { flower(c, w / 2 - 172, line + 150, 25, 7, '#ffffff', '#8a4fd0'); flower(c, w / 2 + 172, line + 150, 25, 7, '#ffd23c', '#ff5d92'); }
  },
  {
    side(c, w, line) {
      rainbow(c, 712, line + 176, 150, 17, ['#ff5d6c', '#ff9f45', '#ffd84d', '#5fc98a', '#58a8e8', '#a77be0']);
      for (let i = 0; i < 22; i++) { const x = 40 + (i * 0.618 % 1) * (w - 80); if (Math.abs(x - 712) > 180) flower(c, x, line + 40 + (i * 0.37 % 1) * 118, 13 + i % 4 * 5, 5, ['#ffffff', '#ffe14d', '#ff7eb6', '#9be8ff'][i % 4], '#ffb81c', i); }
    },
    nose(c, w, line) { peace(c, w / 2 - 112, line + 34, 19, '#fff3c8'); flower(c, w / 2 + 112, line + 34, 25, 5, '#ff7eb6', '#ffe14d'); },
    back(c, w, line) { flower(c, w / 2 - 172, line + 150, 25, 5, '#ffe14d', '#ff6a3c'); flower(c, w / 2 + 172, line + 150, 25, 5, '#9be8ff', '#ffb81c'); }
  }
];

// A little rust that creeps up from the sills
function rust(c, w, h, seed) {
  for (let i = 0; i < 30; i++) {
    const x = ((i ** 1.6 + seed * 0.37) * 0.618 % 1) * w, r = 2 + (i * 7 % 11) ** 2 / 9, y = h - 2 - (i * 5 % 7);
    const glow = c.createRadialGradient(x, y, 0, x, y, r * 1.7);
    glow.addColorStop(0, 'rgba(112,58,28,0.6)');
    glow.addColorStop(0.55, 'rgba(134,74,38,0.32)');
    glow.addColorStop(1, 'rgba(134,74,38,0)');
    c.fillStyle = glow;
    c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  }
}

// waist: how far down (0..1) the two colours of the body meet. free[face](x, y, r): where nothing is on the skin, in
// parts of its width and height
const camperArt = (waist, free) => (c) => {
  c.scale(c.canvas.width / WIDE, c.canvas.width / WIDE);
  PAINTINGS.forEach((look, i) => {
    [['left', 'side', 0, SIDE], ['right', 'side', 1430, SIDE], ['front', 'nose', 2860, 300], ['rear', 'back', 3170, 300]].forEach(([face, name, x, w], k) => {
      c.save();
      c.beginPath();
      c.rect(x, i * HIGH, w, HIGH);
      c.clip();
      c.translate(x, i * HIGH);
      // The nose and the back are squeezed on the sheet
      const squeeze = name === 'side' ? 1 : 0.51, wide = w / squeeze;
      c.scale(squeeze, 1);
      look[name](c, wide, HIGH * waist);
      rust(c, wide, HIGH, i * 4 + k);
      stick(c, wide, HIGH, { seed: i * 4 + k + 1, count: name === 'side' ? 64 : 26, size: 37, free: (a, b, r) => free[face](a / wide, b / HIGH, r / wide, r / HIGH) });
      c.restore();
    });
  });
};

export { HIGH, LOOKS, SHEET, WIDE, camperArt };
