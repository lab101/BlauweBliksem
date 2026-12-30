import { BAND, shareOf } from './gauge-styles.js';

// Draws a speedometer on a square of 240 by 240: the still face once, the needle and digits over it
const SIZE = 240, C = 120, FONT = 'Inter, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', MONO = '"SF Mono", Menlo, Consolas, monospace', NITRO = '#38aaff';
const rad = (degrees) => (degrees - 90) * Math.PI / 180;
const RED_LINE = 7600, MAX_RPM = 9000;

function text(c, value, x, y, size, color, { style = '700', font = FONT, align = 'center', width } = {}) {
  c.font = `${style} ${size}px ${font}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(value, x, y, width);
}

function disc(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

function ring(c, x, y, r, width, color, from = 0, to = 360) {
  c.beginPath();
  c.arc(x, y, r, rad(from), rad(to));
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function mark(c, x, y, inner, outer, degrees, width, color) {
  const a = rad(degrees);
  c.beginPath();
  c.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
  c.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function needle(c, x, y, degrees, long, wide, color, tail = 14, shadow = true) {
  c.save();
  c.translate(x, y);
  c.rotate(degrees * Math.PI / 180);
  if (shadow) { c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 3; }
  c.beginPath();
  c.moveTo(-wide, tail);
  c.lineTo(-wide * 0.35, -long);
  c.lineTo(wide * 0.35, -long);
  c.lineTo(wide, tail);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.restore();
}

function box(c, x, y, w, h, r, fill, line, width = 2) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); }
}

const metal = (c, color, y0 = 0, y1 = SIZE) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, color);
  g.addColorStop(0.62, '#4c5157');
  g.addColorStop(1, color);
  return g;
};

// --- Round dials ---

const CHROME = new Set(['retro', 'elegant', 'heavy', 'field']);
const middle = (o) => C + (o.drop ?? 0); // half dials sit lower

function roundFace(c, o, top) {
  const cy = middle(o), angle = (kmh) => o.from + (o.to - o.from) * shareOf(o, kmh, top), half = Boolean(o.drop), R = 112;
  c.save();
  if (half) {
    // A wide window with a dial that shows its upper half
    box(c, 6, 20, 228, 196, 26, o.face, o.rim, 5);
    c.beginPath();
    c.roundRect(8, 22, 224, 192, 24);
    c.clip();
  } else {
    disc(c, C, C, R + 5, CHROME.has(o.look) ? metal(c, o.rim) : o.rim);
    disc(c, C, C, R - 2, '#08090b');
    disc(c, C, C, R - 4, o.face);
    const shade = c.createRadialGradient(C, C - 30, 20, C, C, R);
    shade.addColorStop(0, 'rgba(255,255,255,0.1)');
    shade.addColorStop(0.7, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.28)');
    disc(c, C, C, R - 4, shade);
  }
  const r = half ? 106 : 100, end = angle(o.max);
  if (o.look === 'sweet') for (let i = 0; i < 46; i++) {
    const a = i * 2.4, d = 26 + (i * 37 % 34);
    c.save();
    c.translate(C + Math.cos(a) * d, C + Math.sin(a) * d);
    c.rotate(i * 1.7);
    box(c, -4, -1.3, 8, 2.6, 1.3, ['#ff8fc0', '#8fd9c8', '#ffd76a', '#a9c8ff'][i % 4]);
    c.restore();
  }
  if (o.look === 'field') { ring(c, C, cy, r - 32, 1.5, 'rgba(223,230,200,0.3)', o.from, o.to); }
  if (o.accent) ring(c, C, cy, r + 3, 2.5, o.accent, o.from, end);
  if (o.red < o.max) ring(c, C, cy, r - 2, 6, '#e3241b', angle(o.red), end);
  if (top > o.max) {
    ring(c, C, cy, r - 3, 10, NITRO, end + 1.5, o.to);
    const a = rad((end + o.to) / 2), bx = C + Math.cos(a) * (r - 20), by = cy + Math.sin(a) * (r - 20);
    c.beginPath();
    for (const [px, py] of [[2, -8], [-5.5, 1.2], [-1, 1.2], [-2.4, 8], [5.5, -2], [0.8, -2]]) c.lineTo(bx + px, by + py);
    c.fillStyle = NITRO;
    c.fill();
  }
  const small = o.minor ?? 4, size = o.number, inner = o.look === 'heavy' ? 82 : 84, font = o.look === 'retro' || o.look === 'elegant' ? SERIF : FONT;
  for (let i = 0; i <= o.max / o.step * small; i++) {
    const v = i * o.step / small, major = i % small === 0;
    if (v > o.max) break;
    const mid = small === 10 && i % 5 === 0;
    mark(c, C, cy, major ? inner : mid ? 88 : 93, r, angle(v), major ? 3 : 1.4, o.ink);
    if (!major || (o.label && v % o.label)) continue;
    const a = rad(angle(v)), d = inner - size * 0.62 - 4;
    text(c, v, C + Math.cos(a) * d, cy + Math.sin(a) * d + 1, size, o.ink, { style: o.look === 'race' ? 'italic 750' : o.look === 'elegant' ? '400' : '700', font });
  }
  if (o.revs) revFace(c, o);
  else if (half) text(c, 'km/h', C, cy - 38, 11, o.ink, { style: '600' });
  else {
    const low = o.look === 'heavy' || o.look === 'police' ? 40 : 36;
    text(c, 'km/h', C, cy - 34, 10.5, o.ink, { style: '600' });
    if (o.name) text(c, o.name, C, cy + low + 32, o.look === 'retro' || o.look === 'sweet' ? 19 : 9.5, o.nameInk ?? o.ink, o.look === 'retro' || o.look === 'sweet' ? { style: 'italic 700', font: SERIF } : { style: '800' });
  }
  if (o.plate) { box(c, C - 26, 193, 52, 16, 3, o.plate); text(c, o.name, C, 201.5, 12, o.plateInk, { style: '900' }); }
  c.restore();
}

// The rev counter in the gap at the bottom
const revAngle = (rpm) => -125 + 250 * Math.min(MAX_RPM, rpm) / MAX_RPM;
function revFace(c, o) {
  const y = 178, r = 36;
  disc(c, C, y, r + 4, o.look === 'elegant' ? '#0a0d12' : '#050608');
  ring(c, C, y, r + 3, 1.6, o.rim);
  ring(c, C, y, r - 2, 3.4, '#e3241b', revAngle(RED_LINE), 125);
  for (let k = 0; k <= 9; k++) mark(c, C, y, r - 7, r - 1, revAngle(k * 1000), 1.5, o.ink);
}

const DIGITS = { race: [0, 13, 36, 'italic 800'], elegant: [0, 10, 26, '500'], classic: [0, 33, 20, '700'], retro: [0, 36, 21, '700'], field: [0, 36, 22, '800'], heavy: [0, 38, 24, '800'], plain: [0, 36, 22, '600'], sweet: [0, 38, 24, '800'] };
function roundLive(c, o, top, { shown, kmh, rpm, gear }) {
  const cy = middle(o), degrees = o.from + (o.to - o.from) * shareOf(o, shown, top), [dx, dy, size, style] = DIGITS[o.look], light = ['retro', 'sweet'].includes(o.look);
  c.save();
  if (o.drop) { c.beginPath(); c.roundRect(8, 22, 224, 192, 24); c.clip(); }
  // The speed in figures
  const x = C + dx, y = cy + dy;
  if (o.look !== 'race' && o.look !== 'elegant') box(c, x - size * 1.12, y - size * 0.62, size * 2.24, size * 1.2, 4, light ? '#1b1e22' : '#050607', 'rgba(140,150,160,0.5)', 1);
  if (o.revs) {
    needle(c, C, 178, revAngle(rpm), 31, 1.8, o.needle, 4, false);
    disc(c, C, 178, 11, '#15181d');
    text(c, gear, C, 179, 14, '#ffffff', { style: '800' });
  }
  const long = o.look === 'elegant' ? 92 : 88;
  if (!o.revs) {
    text(c, Math.round(kmh), x, y + 1, size, light ? '#ffd98a' : '#ffffff', { style, font: o.look === 'race' ? FONT : MONO });
    needle(c, C, cy, degrees, long, 3.4, o.needle, 18);
    disc(c, C, cy, 10, light ? metal(c, '#cfd4d8', cy - 10, cy + 10) : '#1b1d21');
    disc(c, C, cy, 3.5, light ? '#5a6067' : '#50565e');
  } else {
    // Only the end of the needle shows, around the figures
    const a = rad(degrees);
    c.beginPath();
    c.moveTo(C + Math.cos(a - 0.055) * 50, cy + Math.sin(a - 0.055) * 50);
    c.lineTo(C + Math.cos(a) * 98, cy + Math.sin(a) * 98);
    c.lineTo(C + Math.cos(a + 0.055) * 50, cy + Math.sin(a + 0.055) * 50);
    c.fillStyle = o.needle;
    c.shadowColor = o.needle;
    c.shadowBlur = 8;
    c.fill();
    c.shadowBlur = 0;
    text(c, Math.round(kmh), C, C - 8, 42, o.ink, { style });
    text(c, 'km/h', C, C + 16, 9.5, o.ink, { style: '600' });
  }
  c.restore();
}

// --- The pickup's strip ---

const LEFT = 26, LONG = 188;
function stripFace(c, o, top) {
  box(c, 4, 48, 232, 124, 12, metal(c, o.rim, 48, 172));
  box(c, 10, 54, 220, 112, 8, o.wood);
  c.save();
  c.beginPath();
  c.roundRect(10, 54, 220, 112, 8);
  c.clip();
  for (let i = 0; i < 26; i++) { c.beginPath(); c.moveTo(10, 56 + i * 4.4); c.bezierCurveTo(80, 52 + i * 4.4 + Math.sin(i) * 5, 150, 62 + i * 4.4 + Math.cos(i * 1.7) * 5, 230, 56 + i * 4.4); c.strokeStyle = `rgba(30,12,2,${0.18 + 0.12 * (i % 3)})`; c.lineWidth = 1 + i % 2; c.stroke(); }
  c.restore();
  box(c, 16, 62, 208, 60, 5, o.face, '#0a0806', 3);
  for (let i = 0; i <= o.max / o.step * 4; i++) {
    const v = i * o.step / 4, x = LEFT + LONG * shareOf(o, v, top), major = i % 4 === 0;
    c.fillStyle = o.ink;
    c.fillRect(x - (major ? 1.2 : 0.6), major ? 90 : 95, major ? 2.4 : 1.2, major ? 13 : 8);
    if (major && v % 40 === 0) text(c, v, x, 78, v >= 100 ? 12.5 : 14, o.ink, { style: '700', font: SERIF });
  }
  c.fillStyle = NITRO;
  c.fillRect(LEFT + LONG * (1 - BAND) + 2, 95, LONG * BAND, 8);
  box(c, 88, 131, 64, 26, 4, '#0a0806', '#c9ccd0', 1.5);
  text(c, 'km/h', 176, 145, 12, o.ink, { style: 'italic 700', font: SERIF });
}

function stripLive(c, o, top, { shown, kmh }) {
  const x = LEFT + LONG * shareOf(o, shown, top);
  const g = c.createLinearGradient(LEFT, 0, x, 0);
  g.addColorStop(0, 'rgba(255,74,34,0.2)');
  g.addColorStop(1, 'rgba(255,74,34,0.85)');
  c.fillStyle = g;
  c.fillRect(LEFT, 107, x - LEFT, 8);
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 4;
  c.fillStyle = o.needle;
  c.fillRect(x - 1.6, 66, 3.2, 53);
  c.shadowBlur = 0;
  text(c, String(Math.round(kmh)).padStart(3, '0'), 120, 145, 20, '#f7ecd0', { font: MONO });
}

// --- The minivan's green display ---

const SEGMENTS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const SEGMENT = { a: [6, 0, 30, 7], b: [33, 5, 7, 31], c: [33, 42, 7, 31], d: [6, 71, 30, 7], e: [1, 42, 7, 31], f: [1, 5, 7, 31], g: [6, 35.5, 30, 7] };
function lcdFace(c, o) {
  box(c, 6, 40, 228, 150, 16, '#15181b', '#2b3035', 4);
  box(c, 16, 50, 208, 130, 8, o.face, '#050a08', 3);
  text(c, 'km/h', 200, 146, 12, o.ink, { style: '600' });
}

function lcdLive(c, o, top, { shown, kmh, gear }) {
  const digits = String(Math.round(kmh)).padStart(3, ' ');
  for (let i = 0; i < 3; i++) for (const [name, [x, y, w, h]] of Object.entries(SEGMENT)) {
    const on = SEGMENTS[digits[i]]?.includes(name);
    c.fillStyle = on ? o.ink : o.dim;
    c.shadowColor = o.ink;
    c.shadowBlur = on ? 6 : 0;
    c.fillRect(42 + i * 47 + x - (y - 39) * 0.08, 76 + y, w, h);
  }
  c.shadowBlur = 0;
  const share = shareOf(o, shown, top);
  for (let i = 0; i < 26; i++) { c.fillStyle = (i + 0.5) / 26 < share ? (i >= 26 * (1 - BAND) ? NITRO : o.ink) : o.dim; c.fillRect(26 + i * 7.3, 58, 5.2, 11); }
  text(c, gear === 'N' ? 'P' : gear === 'R' ? 'R' : 'D', 203, 108, 34, o.ink, { style: '700', font: MONO });
  text(c, 'eco', 203, 168, 11, kmh > 60 ? o.dim : o.ink, { style: 'italic 700' });
}

const LOOKS = { strip: [stripFace, stripLive], lcd: [lcdFace, lcdLive] };

// Keeps `canvas` showing the speed. Draws only when something changed.
class GaugePainter {
  constructor(canvas, scale = 2) {
    this.canvas = canvas;
    this.scale = scale;
    canvas.width = canvas.height = SIZE * scale;
    this.ctx = canvas.getContext('2d');
    this.face = document.createElement('canvas');
    this.face.width = this.face.height = SIZE * scale;
    this.last = '';
  }

  use(style, top) {
    if (this.style === style && this.top === top) return;
    const [face, live] = LOOKS[style.look] ?? [roundFace, roundLive], c = this.face.getContext('2d');
    Object.assign(this, { style, top, live, last: '' });
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.clearRect(0, 0, SIZE, SIZE);
    face(c, style, top);
  }

  // Whether it was drawn anew
  show(values) {
    const now = `${values.shown.toFixed(1)} ${Math.round(values.kmh)} ${Math.round(values.rpm / 40)} ${values.gear}`;
    if (now === this.last) return false;
    this.last = now;
    const { ctx: c, style, top } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.face, 0, 0);
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.live(c, style, top, values);
    return true;
  }
}

export { GaugePainter };
