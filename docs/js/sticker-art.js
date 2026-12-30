// The drawings on stickers, 256 x 128 each. All made up.
const W = 256, H = 128;
const HEAVY = 'Arial Black, Arial', NARROW = 'Impact, "Arial Narrow", sans-serif', SCRIPT = '"Snell Roundhand", "Brush Script MT", cursive', PLAIN = 'Arial, sans-serif';

const font = (c, size, face, style = '') => { c.font = `${style} 900 ${size}px ${face}`; };
const words = (c, text, x, y, size, ink, face = HEAVY, wide = W - 40, style = '') => {
  c.fillStyle = ink;
  font(c, size, face, style);
  c.fillText(text, x, y, wide);
};
const plate = (c, fill, r = 16, ink = null, h = H - 12) => {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(6, (H - h) / 2, W - 12, h, r);
  c.fill();
  if (ink) { c.strokeStyle = ink; c.lineWidth = 4; c.beginPath(); c.roundRect(13, (H - h) / 2 + 7, W - 26, h - 14, Math.max(r - 6, 2)); c.stroke(); }
};
const picture = (c, emoji, x, y, size) => {
  c.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  c.fillStyle = '#000';
  c.fillText(emoji, x, y);
};
const disc = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const shape = (c, points, fill) => { c.fillStyle = fill; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const down = (c, y0, y1, ...colors) => { const g = c.createLinearGradient(0, y0, 0, y1); colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color)); return g; };

// ---- Small pictures, about 50 px across round x, y
const checks = (c, x, y, w, h, size, dark = '#111318') => {
  for (let i = 0; i * size < w; i++) for (let j = 0; j * size < h; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : dark; c.fillRect(x + i * size, y + j * size, size + 0.5, size + 0.5); }
};
const flag = (c, x, y) => {
  c.save(); c.translate(x, y); c.rotate(-0.18);
  c.fillStyle = '#c9cdd2'; c.fillRect(-26, -26, 5, 58);
  checks(c, -21, -26, 45, 31, 7.6);
  c.restore();
};
const tyre = (c, x, y, r = 26) => {
  disc(c, x, y, r, '#2a2c31'); disc(c, x, y, r * 0.68, '#d5dae0'); disc(c, x, y, r * 0.56, '#5a6069');
  c.strokeStyle = '#d5dae0'; c.lineWidth = r * 0.15;
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62); c.stroke(); }
  disc(c, x, y, r * 0.16, '#d5dae0');
};
const dial = (c, x, y, r = 27) => {
  disc(c, x, y, r, '#f4f5f6'); disc(c, x, y, r * 0.86, '#15171b');
  for (let i = 0; i <= 8; i++) { const a = 2.4 + i * 0.555; c.strokeStyle = i > 5 ? '#ff3b2e' : '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58); c.lineTo(x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76); c.stroke(); }
  c.strokeStyle = '#ff3b2e'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r * 0.62, y - r * 0.24); c.stroke();
  disc(c, x, y, 5, '#ff3b2e');
};
const flame = (c, x, y, s = 1) => {
  for (const [k, fill] of [[1, '#ff5a1f'], [0.66, '#ffb02e'], [0.36, '#fff0a0']]) {
    const q = s * k;
    c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + 26 * s);
    c.bezierCurveTo(x - 30 * q, y + 24 * s, x - 22 * q, y - 6 * q, x - 6 * q, y + (26 - 54 * k) * s);
    c.bezierCurveTo(x - 4 * q, y - 2 * q, x + 10 * q, y, x + 11 * q, y - 14 * q);
    c.bezierCurveTo(x + 30 * q, y + 8 * q, x + 22 * q, y + 25 * s, x, y + 26 * s); c.fill();
  }
};
const bolt = (c, x, y, s, fill) => shape(c, [[4, -28], [-16, 5], [-3, 5], [-7, 28], [16, -8], [3, -8], [12, -28]].map(([a, b]) => [x + a * s, y + b * s]), fill);
const wrench = (c, x, y, turn, fill) => {
  c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = fill;
  c.fillRect(-6, -24, 12, 48);
  for (const s of [-1, 1]) { c.beginPath(); c.arc(0, s * 28, 14, s * 1.57 + 0.55, s * 1.57 + 5.73); c.lineTo(0, s * 24); c.fill(); }
  c.restore();
};
const peaks = (c, x, y, s, fill) => {
  c.strokeStyle = fill; c.lineWidth = 5 * s; c.lineJoin = 'round';
  c.beginPath(); [[-58, 20], [-28, -10], [-18, 0], [2, -30], [22, -2], [32, -12], [58, 20]].forEach(([a, b], i) => (i ? c.lineTo(x + a * s, y + b * s) : c.moveTo(x + a * s, y + b * s))); c.stroke();
  shape(c, [[2, -30], [-8, -14], [-1, -17], [4, -10], [8, -17], [13, -14]].map(([a, b]) => [x + a * s, y + b * s]), fill);
};
const heart = (c, x, y, s, fill) => {
  c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + 20 * s);
  c.bezierCurveTo(x - 40 * s, y - 6 * s, x - 20 * s, y - 32 * s, x, y - 12 * s);
  c.bezierCurveTo(x + 20 * s, y - 32 * s, x + 40 * s, y - 6 * s, x, y + 20 * s); c.fill();
};

// ---- Kinds of sticker
const lines = (fill, ink, first, second, emoji) => (c) => {
  plate(c, fill, 16, ink, 100);
  picture(c, emoji, 48, 68, 48);
  words(c, first, 158, 48, 26, ink, undefined, 152);
  words(c, second, 158, 82, 26, ink, undefined, 152);
};
const round = (fill, ring, emoji) => (c) => {
  disc(c, W / 2, H / 2, 60, ring);
  disc(c, W / 2, H / 2, 52, fill);
  picture(c, emoji, W / 2, H / 2 + 4, 62);
};
const firm = (ink, name, below, emoji) => (c) => {
  picture(c, emoji, 46, 62, 62);
  words(c, name, 164, 50, 36, ink, undefined, 160);
  words(c, below, 164, 88, 19, ink, PLAIN, 160);
};
// A long strip for the bumper: a big word or line, and a small one under it
const strip = (fill, ink, big, small, { face = NARROW, edge = null, foot = null } = {}) => (c) => {
  plate(c, edge ?? fill, 8, null, 84);
  if (edge) { c.fillStyle = fill; c.beginPath(); c.roundRect(14, 30, W - 28, 68, 10); c.fill(); }
  words(c, big, W / 2, 54, 40, ink, face, W - 44);
  if (foot === 'checks') checks(c, 6, 92, W - 12, 13, 6.6);
  words(c, small, W / 2, 84, 17, ink, HEAVY, W - 44);
};
// Cut out round slanted letters, in colours on black with a white edge
const cut = (texts, inks, art = null) => (c) => {
  const x = art ? 98 : W / 2, wide = art ? 168 : W - 44, step = 92 / texts.length, size = Math.min(step * 0.98, 40);
  const each = (draw) => texts.forEach((text, i) => { font(c, size, HEAVY, 'italic'); draw(text, x, 64 + (i - (texts.length - 1) / 2) * step, i); });
  c.lineJoin = 'round';
  for (const [fill, width, grow] of [['#ffffff', 30, 6], ['#101216', 20, 0]]) {
    c.strokeStyle = c.fillStyle = fill; c.lineWidth = width;
    each((text, tx, ty) => c.strokeText(text, tx, ty, wide));
    if (art) disc(c, 212, 64, 32 + grow, fill);
  }
  each((text, tx, ty, i) => { c.fillStyle = down(c, ty - size / 2, ty + size / 2, ...[].concat(inks[i % inks.length], inks[i % inks.length])); c.fillText(text, tx, ty, wide); });
  art?.(c, 212, 64);
};

const FIRE = ['#ffe14d', '#ff5a1f'], ICE = ['#bdf3ff', '#2a8cff'], CANDY = ['#ff9de0', '#8a4dff'], WHITE = '#ffffff', PEARL = ['#ffc7e6', '#c9d4ff', '#b8f5e4', '#fff3b8', '#ffc7e6'];

// For on the paint
const BODY = [
  (c) => { plate(c, '#fffaf0', 10, '#b3131b', 92); heart(c, 46, 66, 0.95, '#d3232b'); words(c, 'JESUS', 158, 47, 36, '#17324f', undefined, 150); words(c, 'IS LOVE', 158, 82, 30, '#b3131b', undefined, 150); },
  cut(["I'M NOT SPEEDING", "I'M QUALIFYING"], [WHITE, FIRE], flag),
  strip('#ffd42e', '#15161a', 'WATCH OUT!', 'I LEARNED THIS IN A GAME'),
  strip('#ffffff', '#15161a', 'KEEP HONKING', "I'M SINGING ALONG", { foot: 'checks' }),
  strip('#fffdf4', '#1d6b34', 'HONK IF PARTS FALL OFF', 'THANK YOU FOR YOUR HELP', { edge: '#58b947' }),
  strip('#15161a', '#f4efe2', 'RUST IS A COLOUR', 'AND IT IS MY FAVOURITE'),
  cut(['FULL', 'SEND'], [FIRE, FIRE], (c, x, y) => flame(c, x, y, 1)),
  cut(['MUD FIRST', 'WASH NEVER'], [['#ffd9a0', '#b8743a'], WHITE], tyre),
  cut(['SIDEWAYS', 'IS ALSO', 'FORWARD'], [ICE, WHITE, CANDY]),
  cut(['ONE MORE', 'LAP, MUM'], [WHITE, CANDY], dial),
  cut(['BRAKES', 'ARE SHY'], [ICE, WHITE], tyre),
  lines('#fff7dd', '#b3131b', 'I BRAKE FOR', 'RABBITS', '🐇'),
  lines('#1b1c20', '#ffd42e', 'POWERED BY', 'DONUTS', '🍩'),
  lines('#0b5cff', '#ffffff', 'BLAUWE', 'BLIKSEM', '⚡'),
  lines('#f26fa7', '#ffffff', 'NO FLAMINGO', 'PARKING', '🦩'),
  lines('#2f7d32', '#fff6c8', 'HONK IF YOU', 'LIKE PICKLES', '🥒'),
  lines('#ffffff', '#12384f', 'MY OTHER CAR', 'IS A SCOOTER', '🛵'),
  lines('#17324f', '#ffe9b0', 'THE DOG', 'IS DRIVING', '🐕'),
  round('#ffd42e', '#1b1c20', '🐔'),
  round('#ffffff', '#d3232b', '🍕'),
  round('#7fd1ff', '#ffffff', '🗽'),
  round('#8d3fc4', '#ffe14d', '🎸'),
  round('#1d6b34', '#f4efe2', '🏕️'),
  round('#ff8a3c', '#fff6dc', '🌮'),
  (c) => { plate(c, '#ffffff', 58, '#1b1c20', 104); words(c, 'NYC', W / 2, 68, 60, '#1b1c20'); },
  (c) => { ['#e23b3b', '#f59b23', '#ffe14d', '#3fb64f', '#2f7de0'].forEach((ink, i) => { c.strokeStyle = ink; c.lineWidth = 11; c.beginPath(); c.arc(W / 2, 112, 94 - i * 11, Math.PI, 0); c.stroke(); }); },
  (c) => { for (const x of [50, 128, 206]) picture(c, '🐾', x, 68, 60); },
  strip('#d3232b', '#ffffff', 'I BUY OLD RADIOS', 'WAY TOO MANY OLD RADIOS'),
  strip('#f4efe2', '#7a2d8c', 'SLOW ON SUNDAYS', 'SORRY ABOUT MONDAY', { edge: '#7a2d8c' }),
  cut(['LOUD PIPES', 'SOFT HEART'], [WHITE, CANDY], (c, x, y) => heart(c, x, y + 4, 0.9, '#ff4d7a')),
  cut(['COFFEE', 'THEN GEARS'], [['#ffe0b0', '#c98a4a'], WHITE], (c, x, y) => picture(c, '☕', x, y + 2, 42)),
  (c) => { c.lineJoin = 'round'; for (const [ink, w] of [['#fff', 14], ['#15161a', 6]]) { c.strokeStyle = ink; c.lineWidth = w; c.font = `italic 900 50px ${HEAVY}`; c.strokeText('TURBO', 154, 68, 160); } words(c, 'TURBO', 154, 68, 50, down(c, 40, 92, ...FIRE), HEAVY, 160, 'italic'); bolt(c, 44, 64, 1.8, '#ffd42e'); }
];

// For on the glass: cut from one colour, white or the foil that shines in every colour
const foil = (draw) => (c) => {
  draw(c);
  const g = c.createLinearGradient(0, 0, W, H);
  PEARL.concat(PEARL).forEach((color, i, all) => g.addColorStop(i / (all.length - 1), color));
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
};
const GLASS = [
  (c) => { peaks(c, 128, 36, 0.95, WHITE); words(c, 'THE HILLS', 74, 80, 23, WHITE, NARROW, 110); words(c, 'are calling', 180, 78, 32, WHITE, SCRIPT, 120); c.fillStyle = WHITE; c.fillRect(34, 103, 180, 5); shape(c, [[232, 105], [208, 95], [208, 116]], WHITE); for (const x of [24, 36, 48]) shape(c, [[x, 95], [x + 8, 95], [x + 16, 105], [x + 8, 116], [x, 116], [x + 8, 105]], WHITE); },
  foil((c) => { words(c, 'Loved', 128, 38, 50, WHITE, SCRIPT, 200); words(c, 'NOT POLISHED', 128, 86, 38, WHITE, NARROW, 220); }),
  foil((c) => { wrench(c, 30, 64, -0.5, WHITE); wrench(c, 226, 64, 0.5, WHITE); words(c, 'FIXED', 128, 46, 46, WHITE, HEAVY, 150, 'italic'); words(c, 'WITH TAPE', 128, 88, 28, WHITE, HEAVY, 150, 'italic'); }),
  (c) => { words(c, 'JESUS', 128, 42, 46, WHITE, SCRIPT, 200); words(c, 'IS LOVE', 128, 88, 40, WHITE, NARROW, 170); heart(c, 28, 64, 0.8, WHITE); heart(c, 228, 64, 0.8, WHITE); },
  foil((c) => { words(c, "I'M NOT SPEEDING", 128, 42, 34, WHITE, NARROW, 230); words(c, "I'M QUALIFYING", 128, 86, 42, WHITE, NARROW, 230, 'italic'); }),
  (c) => { words(c, 'PLEASE BE PATIENT', 128, 38, 27, WHITE, NARROW, 220); words(c, 'THE ENGINE IS SHY', 128, 82, 38, WHITE, NARROW, 230); c.fillStyle = WHITE; c.fillRect(20, 56, 216, 4); c.fillRect(20, 108, 216, 4); },
  (c) => { for (let i = 0, x = 44; x < 208; i++) { const w = 2 + (i * 7 % 5) * 1.6; c.fillStyle = WHITE; c.fillRect(x, 14, w, 64); x += w + 2.5 + (i * 3 % 3); } words(c, 'MADE IN A HURRY', 128, 100, 25, WHITE, NARROW, 200); },
  (c) => { [[36, 1, 0], [84, 0.92, 1], [126, 0.62, 0], [162, 0.5, 1]].forEach(([x, s, skirt]) => { const y = 112; c.strokeStyle = WHITE; c.lineWidth = 6; c.lineCap = 'round'; disc(c, x, y - 82 * s, 12 * s + 2, WHITE); c.beginPath(); c.moveTo(x, y - 68 * s); c.lineTo(x, y - 30 * s); c.moveTo(x - 18 * s, y - 52 * s); c.lineTo(x + 18 * s, y - 52 * s); c.moveTo(x - 10 * s, y); c.lineTo(x, y - 30 * s); c.lineTo(x + 10 * s, y); c.stroke(); if (skirt) shape(c, [[x, y - 60 * s], [x - 17 * s, y - 20 * s], [x + 17 * s, y - 20 * s]], WHITE); }); c.fillStyle = WHITE; c.beginPath(); c.roundRect(190, 82, 38, 16, 8); c.fill(); disc(c, 230, 78, 10, WHITE); for (const x of [194, 204, 214, 224]) c.fillRect(x, 94, 5, 18); },
  foil((c) => { words(c, 'smoke tyres', 128, 40, 38, WHITE, SCRIPT, 220); words(c, 'NOT SALMON', 128, 88, 40, WHITE, NARROW, 210); }),
  (c) => { words(c, 'LOST', 128, 40, 52, WHITE, HEAVY, 200); words(c, 'on purpose', 128, 90, 44, WHITE, SCRIPT, 210); },
  foil((c) => { words(c, 'BUILT', 128, 42, 48, WHITE, HEAVY, 200, 'italic'); words(c, "IN GRANDPA'S SHED", 128, 88, 28, WHITE, NARROW, 220); }),
  (c) => { bolt(c, 36, 64, 1.5, WHITE); words(c, 'LOW BATTERY', 152, 46, 32, WHITE, NARROW, 170); words(c, 'high hopes', 152, 88, 38, WHITE, SCRIPT, 170); }
];

const FIRMS = [
  firm('#0f4c81', 'PIPE DREAMS', 'plumbers, day and night', '🔧'),
  firm('#b3131b', 'BIG CHEESE', 'fresh every morning', '🧀'),
  firm('#2f6b35', 'GREEN THUMBS', 'gardens and roof terraces', '🪴'),
  firm('#5b2a86', 'PIGEON POST', 'parcels before lunch', '🕊️')
];

export { BODY, GLASS, FIRMS, W, H };
