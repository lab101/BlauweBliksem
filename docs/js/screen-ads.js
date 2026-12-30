import { SLIM, PLAIN, ELEGANT, ROUND, SCRIPT } from './screen-kit.js';

// The ads on Times Square, all for things that do not exist. live: what moves where the drawing is open (square-screens.js),
// between two colours
const [WAVES, BARS, BUBBLES, BURST, RIPPLE, CLOCK] = [0, 1, 2, 3, 4, 5];
const W = 1344, H = 756, PW = 672, PH = 1344, BW = 2032, BH = 508;

const can = (k, x, y, size, turn, body, band, word) => k.turned(x, y, turn, () => {
  k.round(-90, -200, 180, 400, 26, k.fade(-90, 0, 90, 0, '#00000055', body, body, '#ffffff88', body, '#00000066'));
  k.ctx.globalCompositeOperation = 'destination-over';
  k.round(-90, -200, 180, 400, 26, body);
  k.ctx.globalCompositeOperation = 'source-over';
  k.round(-78, -214, 156, 22, 8, '#d5dade');
  k.round(-78, 192, 156, 18, 8, '#aeb6bb');
  k.path('M-90 60 C-40 0 40 120 90 50 L90 130 C40 190 -40 70 -90 140 Z', band);
  k.turned(0, -30, -Math.PI / 2, () => k.text(word, 0, 22, 250, 60, '#fff', { font: ROUND }));
}, size);

const burger = (k, x, y, s) => k.turned(x, y, 0, () => {
  k.path('M-230 -40 C-230 -210 230 -210 230 -40 Z', k.fade(0, -170, 0, -40, '#f0a648', '#c66f1f'));
  for (let i = 0; i < 15; i++) k.disc(-160 + (i * 73) % 320, -132 + (i * 41) % 62 + Math.abs(-160 + (i * 73) % 320) * 0.16, 9, '#ffe9b8', 5, i);
  k.path('M-250 -34 Q-210 10 -170 -20 T-90 -16 T-10 -20 T70 -14 T150 -20 T250 -34 L230 -50 L-230 -50 Z', '#5fae3a');
  k.round(-232, -22, 464, 32, 14, '#d8362a');
  k.path('M-236 8 L236 8 L150 60 L110 14 L20 14 L-40 66 L-110 14 Z', '#ffc62e');
  k.round(-238, 14, 476, 62, 28, k.fade(0, 14, 0, 76, '#7a3d1c', '#4b2310'));
  k.path('M-236 82 L236 82 C236 150 200 156 160 156 L-160 156 C-200 156 -236 150 -236 82 Z', k.fade(0, 82, 0, 156, '#e59b41', '#b8651b'));
}, s);

const sneaker = (k, x, y, s, turn, main, second) => k.turned(x, y, turn, () => {
  k.path('M-300 90 L-300 -40 C-290 -120 -250 -150 -190 -140 C-150 -90 -90 -100 -60 -150 C0 -60 120 -10 230 10 C300 24 320 60 312 100 Z', main);
  k.path('M-300 -10 C-220 40 -120 40 -40 20 C40 0 90 40 310 70 L312 100 L-300 100 Z', second);
  k.path('M-60 -150 L0 -170 C40 -100 90 -60 160 -36 L110 -16 C40 -40 -20 -90 -60 -150 Z', '#ffffff');
  for (let i = 0; i < 4; i++) k.path(`M${-20 + i * 40} ${-112 + i * 27} l34 -26`, null, '#20242b', 9);
  k.path('M-316 88 L322 88 C330 140 300 150 260 150 L-270 150 C-310 150 -322 130 -316 88 Z', '#ffffff');
  k.path('M-300 128 L300 128', null, second, 10);
}, s);

const car = (k, x, y, s, paint, dark) => k.turned(x, y, 0, () => {
  k.disc(0, 98, 470, 'rgba(0,0,0,0.45)', 22);
  k.path('M-450 60 C-460 0 -420 -30 -300 -44 C-190 -130 -90 -160 40 -156 C170 -150 240 -90 300 -52 C400 -40 452 -14 452 60 L440 84 L-440 84 Z', paint);
  k.path('M-230 -48 C-150 -112 -80 -134 10 -134 L20 -50 Z', dark);
  k.path('M44 -134 C140 -128 190 -94 240 -54 L52 -50 Z', dark);
  k.path('M-448 20 C-300 -8 200 -20 450 14', null, '#ffffffaa', 5);
  k.path('M-450 26 l70 -8 l-10 20 l-60 4 Z', '#fff7d0');
  k.path('M452 14 l-60 -6 l6 20 l54 6 Z', '#ff3b30');
  for (const wheel of [-280, 280]) { k.disc(wheel, 70, 74, '#0c0d10'); k.disc(wheel, 70, 50, '#c8ced4'); for (let i = 0; i < 5; i++) k.turned(wheel, 70, i * 1.2566, () => k.rect(-6, -46, 12, 46, '#3a4048')); k.disc(wheel, 70, 12, '#3a4048'); }
}, s);

const skyline = (k, w, base, fill, seed, tall) => {
  for (let x = 0, i = seed; x < w; i++) { const wide = 40 + (i * 53) % 70, high = tall * (0.35 + ((i * 97) % 100) / 150); k.rect(x, base - high, wide + 1, high + 2, fill); if (i % 4 === 0) k.rect(x + wide / 2 - 3, base - high - 50, 6, 52, fill); x += wide; }
};

const LANDSCAPE = [
  { live: BUBBLES, colors: ['#ff2f6d', '#ffb14a'], draw(k) {
    k.path('M0 756 L0 610 C300 520 500 720 820 620 C1050 550 1200 600 1344 540 L1344 756 Z', '#fff4dc');
    can(k, 1080, 400, 1.5, 0.2, '#ff2f6d', '#fff4dc', 'FIZZ');
    can(k, 880, 440, 1.2, -0.16, '#ff8a1f', '#fff4dc', 'PARADE');
    k.text('FIZZ', 70, 330, 640, 230, '#ffffff', { font: ROUND, at: 0, slant: true });
    k.text('PARADE', 70, 520, 640, 150, '#ffffff', { font: ROUND, at: 0, slant: true });
    k.text('THE LOUDEST SODA IN TOWN', 74, 700, 620, 40, '#e0245e', { font: PLAIN, at: 0 });
  } },
  { live: CLOCK, colors: ['#0e1c1a', '#e9cf94'], draw(k) {
    k.rect(0, 0, W, H, k.fade(0, 0, W, H, '#0b1f1c', '#123c34', '#081512'));
    k.disc(330, 378, 292, '#d9bb77'); k.disc(330, 378, 272, '#0d1917');
    for (let i = 0; i < 60; i++) k.turned(330, 378, i * Math.PI / 30, () => k.rect(i % 5 ? -2 : -6, -256, i % 5 ? 4 : 12, i % 5 ? 14 : 44, '#e9cf94'));
    k.open(() => k.disc(330, 378, 200, '#000'));
    k.text('Half Past', 1010, 350, 590, 130, '#f1dcae', { font: ELEGANT, weight: 700 });
    k.rect(760, 400, 500, 3, '#d9bb77');
    k.text('FINE WATCHES FOR PEOPLE WHO ARE LATE', 1010, 462, 520, 30, '#cfe0d8', { font: PLAIN, weight: 500, track: 6 });
    k.text('GRAND STREET  ·  SINCE THIS MORNING', 1010, 660, 460, 24, '#d9bb77', { font: PLAIN, weight: 500, track: 6 });
  } },
  { draw(k) {
    k.rect(0, 0, W, H, k.fade(0, 0, 0, H, '#090a2b', '#2b1b6b', '#7a2f8f')); k.stars(W, 560, 150);
    k.disc(960, 380, 330, k.glow(900, 300, 420, '#fffbe0', '#f0c86a')); for (const [x, y, r] of [[860, 260, 52], [1060, 330, 74], [930, 500, 60], [1130, 520, 34], [820, 420, 30]]) k.disc(x, y, r, '#d9a94f66');
    k.path('M0 756 L0 640 C300 590 520 690 800 640 C1000 610 1200 650 1344 620 L1344 756 Z', '#1a0f3d');
    k.turned(980, 640, -0.12, () => { k.path('M-46 0 L-46 -150 C-46 -230 46 -230 46 -150 L46 0 Z', '#f4f4f6'); k.disc(0, -150, 24, '#2a6fd0'); k.path('M-46 -60 L-92 20 L-46 0 Z M46 -60 L92 20 L46 0 Z', '#e4342e'); k.path('M-24 6 L0 90 L24 6 Z', '#ffb12b'); });
    k.text('MOONBASE', 70, 330, 780, 190, '#ffd95a', { font: SLIM, at: 0, line: 18, ink: '#3a1260', track: 4 });
    k.text('THE MUSICAL', 74, 440, 560, 84, '#ffffff', { font: SLIM, at: 0, track: 10 });
    k.text('“I SANG ALL THE WAY HOME”', 76, 520, 520, 34, '#ffc2e6', { font: PLAIN, at: 0, slant: true });
    k.text('ORPHEUM ROOF THEATRE  ·  TONIGHT 8 PM', 76, 712, 620, 34, '#ffd95a', { font: PLAIN, at: 0 });
    k.bulbs(24, 24, W - 48, H - 48, 54, 7, '#fff0b8');
  } },
  { draw(k) {
    k.rect(0, 0, W, H, k.fade(0, 0, 0, 520, '#0c1424', '#3b4d78', '#ff9a6a')); skyline(k, W, 520, '#101a30', 3, 260);
    k.rect(0, 520, W, 236, k.fade(0, 520, 0, H, '#1b2233', '#06080d')); for (let i = 0; i < 9; i++) k.shape([[60 + i * 160, 700], [160 + i * 160, 700], [150 + i * 160, 712], [40 + i * 160, 712]], '#ffffff66');
    car(k, 760, 540, 1.12, k.fade(0, -160, 0, 90, '#bff4ff', '#19b4d8', '#0a4f7c'), '#0a1420');
    k.text('VOLTA NINE', 60, 160, 700, 104, '#ffffff', { at: 0, slant: true, track: -2 });
    k.text('SILENT. UNTIL YOU HONK.', 64, 218, 520, 32, '#ffd2b8', { font: PLAIN, weight: 600, at: 0, track: 4 });
  } },
  { draw(k) {
    k.rect(0, 0, W, H, '#ffe11a'); k.shape([[620, 0], [W, 0], [W, H], [380, H]], '#111111'); k.shape([[560, 0], [600, 0], [360, H], [320, H]], '#111111');
    sneaker(k, 900, 440, 1.25, -0.2, '#ff4b2e', '#ffe11a');
    k.text('RUN', 50, 300, 385, 210, '#111111', { font: SLIM, at: 0, slant: true }); k.text('THE', 50, 440, 260, 100, '#111111', { font: SLIM, at: 0, slant: true }); k.text('BLOCK', 50, 660, 285, 180, '#111111', { font: SLIM, at: 0, slant: true });
    k.text('GLIDE', 1290, 120, 330, 74, '#ffffff', { at: 1, slant: true }); k.text('RUBBER STREET SHOES', 1290, 700, 420, 30, '#ffe11a', { font: PLAIN, at: 1, track: 5 });
  } },
  { draw(k) {
    k.rect(0, 0, W, H, k.fade(0, 0, W, H, '#0a4fa8', '#1f9be0')); k.rect(0, 0, W, 104, '#062a63');
    k.text('CITY WEATHER', 48, 78, 560, 50, '#ffffff', { at: 0 }); k.round(1130, 26, 166, 52, 8, '#e4283a'); k.text('LIVE', 1213, 66, 110, 30, '#fff');
    const sun = (x, y, r) => { for (let i = 0; i < 12; i++) k.turned(x, y, i * Math.PI / 6, () => k.round(-r * 0.08, -r * 1.55, r * 0.16, r * 0.36, r * 0.08, '#ffd23c')); k.disc(x, y, r, '#ffd23c'); };
    const cloud = (x, y, s, fill = '#ffffff') => { k.disc(x - 50 * s, y, 42 * s, fill); k.disc(x + 6 * s, y - 28 * s, 58 * s, fill); k.disc(x + 66 * s, y, 40 * s, fill); k.rect(x - 50 * s, y, 116 * s, 42 * s, fill); };
    sun(250, 330, 92); cloud(330, 390, 1.3); k.text('21°', 640, 440, 300, 190, '#ffffff', { font: PLAIN, weight: 700 }); k.text('BRIGHT, WITH A CHANCE OF PIGEONS', 48, 566, 760, 38, '#d9efff', { font: PLAIN, weight: 600, at: 0 });
    [['FRI', 23], ['SAT', 19], ['SUN', 24], ['MON', 17]].forEach(([day, t], i) => { const x = 880 + (i % 2) * 220, y = 150 + Math.floor(i / 2) * 225; k.round(x, y, 200, 205, 16, '#ffffff22'); k.text(day, x + 100, y + 44, 120, 28, '#fff', { font: PLAIN }); if (i % 2) cloud(x + 92, y + 104, 0.62); else sun(x + 100, y + 98, 27); k.text(t + '°', x + 104, y + 188, 100, 38, '#fff', { font: PLAIN }); });
    k.rect(0, 632, W, 124, '#ffffff'); k.rect(0, 632, 260, 124, '#e4283a'); k.text('NEXT', 130, 714, 170, 44, '#fff'); k.text('TUNNEL OPEN  ·  BRIDGE OPEN  ·  UMBRELLA CLOSED', 300, 712, 990, 40, '#0a2a5c', { font: PLAIN, at: 0 });
  } },
  { draw(k) {
    k.rect(0, 0, W, H, k.fade(0, 0, 0, H, '#3b2a78', '#e8607a', '#ffc978')); k.disc(1010, 520, 150, '#fff0b8');
    for (let i = 0; i < 26; i++) k.disc((i * 211) % 1440 - 40, 650 + (i * 37) % 90, 90 + (i * 29) % 60, i % 2 ? '#ffe3cf' : '#ffd0c0', 46);
    k.turned(840, 330, -0.24, () => { k.path('M-330 0 C-330 -46 -200 -56 180 -56 C290 -56 350 -20 350 4 C350 30 260 46 160 46 L-220 46 C-300 40 -330 24 -330 0 Z', '#ffffff'); k.path('M40 20 L-120 210 L-50 210 L150 24 Z', '#dfe6f2'); k.path('M30 -50 L-70 -170 L-20 -170 L110 -54 Z', '#c8d2e4'); k.path('M-330 -10 L-390 -150 L-320 -150 L-240 -44 Z', '#7b3ff2'); for (let i = 0; i < 13; i++) k.round(-190 + i * 32, -24, 16, 18, 6, '#35407a'); k.path('M282 -40 L330 -20 L290 -16 Z', '#35407a'); });
    k.text('CLOUD NINE', 60, 180, 640, 110, '#ffffff', { font: ROUND, at: 0 }); k.text('AIRWAYS', 64, 250, 330, 48, '#ffffff', { font: PLAIN, weight: 500, at: 0, track: 16 });
    k.text('LISBON  ·  TOKYO  ·  CAIRO  ·  HOME', 64, 716, 780, 42, '#5a2360', { font: PLAIN, at: 0 });
  } },
  { live: BURST, colors: ['#e02a1f', '#f4502c'], draw(k) {
    burger(k, 940, 400, 1.35); k.text('BIG', 60, 270, 420, 180, '#fff3c9', { font: SLIM, at: 0 }); k.text('PICKLE', 60, 470, 500, 170, '#ffd02e', { font: SLIM, at: 0 });
    k.text('BURGER HALL', 64, 560, 480, 58, '#fff3c9', { font: SLIM, at: 0, track: 6 }); k.turned(1190, 640, -0.15, () => { k.disc(0, 0, 100, '#3f8f2f'); k.text('OPEN', 0, 0, 130, 38, '#fff'); k.text('TILL 4 AM', 0, 38, 140, 24, '#fff', { font: PLAIN }); });
    k.text('ONE PICKLE. AS LONG AS THE BUN.', 64, 700, 560, 32, '#fff3c9', { font: PLAIN, at: 0 });
  } },
  { live: WAVES, colors: ['#ff2fa0', '#3a1bd0'], draw(k) {
    const { ctx } = k; k.rect(0, 440, W, 316, '#0b0226'); ctx.strokeStyle = '#ff4fd8'; ctx.lineWidth = 4;
    for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 34, 440); ctx.lineTo(W / 2 + i * 210, H); ctx.stroke(); } for (let i = 0; i < 9; i++) { const y = 440 + 316 * (i / 8) ** 2.1; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let i = 0; i < 7; i++) k.open(() => {}); k.disc(672, 330, 200, k.fade(0, 130, 0, 530, '#fff08a', '#ff5fa8')); for (let i = 0; i < 5; i++) k.rect(460, 330 + i * 24, 424, 5 + i * 2, '#5a1c9c'); k.rect(0, 440, W, 5, '#ffb8f0'); skyline(k, 430, 440, '#0b0226', 5, 200); k.turned(W, 0, 0, () => k.ctx.scale(-1, 1)); k.turned(914, 0, 0, () => skyline(k, 430, 440, '#0b0226', 11, 200));
    k.text('NEON KNIGHTS', W / 2, 420, 1180, 190, '#ffffff', { font: SLIM, slant: true, line: 26, ink: '#2a0a6b', track: 2 }); k.text('THE GAME WITH NO PAUSE BUTTON', W / 2, 690, 820, 44, '#7df3ff', { font: PLAIN, track: 6, line: 10, ink: '#0b0226' });
  } },
  { live: BARS, colors: ['#17c3b2', '#ffcb3c'], draw(k) {
    k.rect(0, 0, W, 190, '#0d1117'); k.open(() => k.rect(0, 0, W, 190, k.fade(0, 60, 0, 190, 'rgba(0,0,0,0)', '#000')));
    k.path('M760 520 C700 130 1240 130 1180 520', null, '#f3f4f6', 46); for (const s of [-1, 1]) { k.round(970 + s * 215 - 52, 420, 104, 230, 46, '#f3f4f6'); k.round(970 + s * 172 - 30, 440, 60, 190, 28, '#22272f'); }
    k.text('LOOP', 60, 420, 560, 190, '#ffffff', { font: ROUND, at: 0, line: 20, ink: '#0d1117' }); k.text('HEAR NOTHING BUT THE GOOD PART', 66, 500, 540, 34, '#ffffff', { font: PLAIN, at: 0, line: 12, ink: '#0d1117' });
  } },
  { draw(k) {
    const c = ['#ef3e36', '#f7b32b', '#2d9cdb', '#27ae60', '#9b51e0', '#f2789f']; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const x = i * 168, y = j * 189, n = (i * 5 + j * 3) % 6; k.rect(x, y, 168, 189, c[n]); const d = c[(n + 2) % 6]; if ((i + j) % 3 === 0) k.disc(x + 84, y + 94, 70, d); else if ((i + j) % 3 === 1) k.shape([[x, y], [x + 168, y], [x, y + 189]], d); else { k.ctx.fillStyle = d; k.ctx.beginPath(); k.ctx.arc(x, y + 189, 160, -Math.PI / 2, 0); k.ctx.lineTo(x, y + 189); k.ctx.fill(); } }
    k.round(150, 190, 1044, 376, 30, '#111418'); k.text('HELLO', 672, 380, 900, 140, '#ffffff'); k.text('NEW YORK', 672, 530, 940, 120, '#f7b32b');
  } },
  { live: BURST, colors: ['#ffb400', '#ff7a00'], draw(k) {
    const { ctx } = k; k.turned(960, 400, 0, () => { k.disc(0, 0, 250, '#ff8c1a'); for (const s of [-1, 1]) { k.disc(s * 185, -190, 78, '#ff8c1a'); k.disc(s * 185, -190, 42, '#2a1408'); k.disc(s * 90, 80, 100, '#fff2dd', 84); k.disc(s * 100, -40, 42, '#fff', 50); k.disc(s * 94, -34, 22, '#16323a', 30); for (let i = 0; i < 3; i++) k.turned(0, 0, s * (0.95 + i * 0.3), () => k.path('M-14 -250 L14 -250 L0 -150 Z', '#1c1008')); k.path(`M${s * 60} 90 L${s * 280} 60 M${s * 60} 110 L${s * 280} 120`, null, '#1c1008', 5); } for (const x of [-44, 0, 44]) k.path(`M${x - 13} -248 L${x + 13} -248 L${x} -150 Z`, '#1c1008'); k.path('M-34 28 L34 28 L0 62 Z', '#e4455e'); k.path('M-60 110 Q0 190 60 110 Z', '#6b1020'); });
    ctx.lineWidth = 1; k.text('PAPER', 60, 300, 560, 180, '#1c1008', { font: SLIM, at: 0 }); k.text('TIGERS', 60, 490, 600, 170, '#ffffff', { font: SLIM, at: 0, line: 18, ink: '#1c1008' }); k.rect(60, 540, 560, 74, '#1c1008'); k.text('LIVE  ·  TWO NIGHTS  ·  LOUD', 340, 592, 500, 36, '#ffd23c', { font: PLAIN });
  } }
];

const PORTRAIT = [
  { live: WAVES, colors: ['#e7b7ff', '#5b2fa8'], draw(k) {
    k.open(() => k.rect(0, 0, PW, PH, '#000')); k.ctx.shadowColor = '#2a0f5a'; k.ctx.shadowBlur = 60;
    k.round(176, 560, 320, 430, 50, k.fade(176, 0, 496, 0, '#ffffffee', '#f6d8ff', '#c08cf0', '#ffffffdd')); k.ctx.shadowBlur = 0; k.round(196, 700, 280, 270, 36, '#9a5be0cc'); k.rect(286, 500, 100, 62, '#e9cf94'); k.round(256, 390, 160, 116, 20, k.fade(256, 0, 416, 0, '#b98d3f', '#fff0c4', '#b98d3f'));
    k.text('LUNA', 336, 860, 200, 70, '#ffffff', { font: ELEGANT, weight: 700, track: 8 }); k.text('Smell like midnight', PW / 2, 240, 560, 84, '#ffffff', { font: SCRIPT, weight: 700 }); k.text('EAU DE PARFUM', PW / 2, 1160, 420, 40, '#ffffff', { font: PLAIN, weight: 500, track: 12 });
  } },
  { draw(k) {
    k.rect(0, 0, PW, PH, k.fade(0, 0, 0, PH, '#02060a', '#0c2f38', '#d8762c')); for (let i = 0; i < 9; i++) { const s = 1 - i * 0.095; k.ctx.strokeStyle = i % 2 ? '#0a2028' : '#16414b'; k.ctx.lineWidth = 34 * s; k.ctx.beginPath(); k.ctx.ellipse(336, 760, 420 * s, 520 * s, 0, Math.PI, 0); k.ctx.stroke(); }
    k.round(216, 600, 240, 330, 30, '#aab4ba'); k.round(240, 650, 88, 110, 12, '#fff2b0'); k.round(344, 650, 88, 110, 12, '#fff2b0'); k.disc(336, 624, 16, '#e4283a'); for (const x of [256, 416]) { k.disc(x, 860, 60, '#fff2b066'); k.disc(x, 860, 20, '#fffbe0'); } k.shape([[250, 930], [422, 930], [600, PH], [72, PH]], '#0a1216'); k.shape([[290, 930], [300, 930], [200, PH], [170, PH]], '#c98a55'); k.shape([[372, 930], [382, 930], [502, PH], [472, PH]], '#c98a55');
    k.text('THE LAST', PW / 2, 200, 560, 100, '#ffffff', { font: SLIM, track: 8 }); k.text('SUBWAY', PW / 2, 400, 600, 180, '#ffb547', { font: SLIM, track: 4 }); k.text('IT NEVER SAID IT WOULD STOP', PW / 2, 460, 520, 28, '#cfe7ea', { font: PLAIN, weight: 600, track: 5 }); k.text('ONLY IN CINEMAS', PW / 2, 1290, 420, 44, '#ffffff', { font: SLIM, track: 10 });
  } },
  { live: BUBBLES, colors: ['#ff9a1f', '#ffd84a'], draw(k) {
    k.turned(336, 700, 0.12, () => { k.round(-150, -380, 300, 560, 140, k.fade(0, -380, 0, 180, '#ff5a3c', '#ff9d2a', '#ffd23c')); k.round(-90, -300, 40, 380, 20, '#ffffff77'); k.round(-30, 180, 60, 250, 26, '#e6c08a'); k.path('M150 -380 L150 -280 A60 60 0 0 1 60 -380 Z', '#fff3cf'); });
    k.text('MANGO', PW / 2, 170, 600, 130, '#ffffff', { font: ROUND, line: 18, ink: '#e0561c' }); k.text('MANGO', PW / 2, 1290, 600, 130, '#ffffff', { font: ROUND, line: 18, ink: '#e0561c' });
  } },
  { live: RIPPLE, colors: ['#31d0ff', '#5b2bff'], draw(k) {
    k.rect(0, 0, PW, PH, '#f2f3f5'); k.ctx.shadowColor = '#00000055'; k.ctx.shadowBlur = 50; k.ctx.shadowOffsetY = 24; k.round(136, 330, 400, 780, 62, '#14161b'); k.ctx.shadowColor = 'transparent'; k.open(() => k.round(154, 348, 364, 744, 46, '#000')); k.round(276, 366, 120, 30, 15, '#14161b');
    k.text('9:41', 336, 560, 240, 90, '#ffffff', { font: PLAIN, weight: 300 }); k.text('Tap Tap 12', PW / 2, 170, 560, 100, '#14161b', { font: PLAIN, weight: 700 }); k.text('Now with a front and a back.', PW / 2, 240, 500, 40, '#5c6470', { font: PLAIN, weight: 500 }); k.text('taptap', PW / 2, 1260, 240, 60, '#14161b', { font: ROUND });
  } },
  { draw(k) {
    k.rect(0, 0, PW, PH, '#f4e9dc'); k.shape([[0, 420], [PW, 180], [PW, PH], [0, PH]], '#d63c2f');
    k.path('M190 1344 C180 1050 250 900 336 890 C430 900 500 1050 490 1344 Z', '#16181d'); k.path('M250 960 L336 1130 L420 960 L380 896 L292 896 Z', '#f4e9dc'); k.path('M300 820 h72 v96 q-36 34 -72 0 Z', '#c98a63'); k.disc(336, 740, 96, '#d99a72', 122); k.path('M238 740 C220 600 450 590 436 740 C420 680 380 660 330 664 C290 668 250 690 238 740 Z', '#2a1712'); k.disc(336, 650, 250, '#16181d', 40); k.path('M216 646 C210 500 460 500 456 646 Z', '#16181d'); k.rect(214, 610, 244, 26, '#f7c23c'); k.round(256, 716, 72, 40, 18, '#16181d'); k.round(346, 716, 72, 40, 18, '#16181d'); k.path('M328 730 h20', null, '#16181d', 8); k.path('M304 812 Q336 832 368 812', null, '#8f2f2a', 9);
    k.text('KITE', 44, 210, 380, 170, '#16181d', { font: ELEGANT, weight: 700, at: 0 }); k.text('HATS & COATS', 48, 270, 330, 34, '#16181d', { font: PLAIN, weight: 600, at: 0, track: 8 }); k.text('AUTUMN IS WINDY', PW / 2, 1300, 580, 50, '#ffffff', { font: PLAIN, track: 4 });
  } },
  { draw(k) {
    k.rect(0, 0, PW, PH, '#c8202a'); k.disc(336, 720, 300, '#f6e6c8');
    for (let i = 0; i < 3; i++) k.path(`M${246 + i * 90} 620 c-50 -60 50 -110 0 -180 c-30 -40 10 -70 0 -100`, null, '#ffffffcc', 16);
    k.path('M96 740 L576 740 C566 930 470 1000 336 1000 C202 1000 106 930 96 740 Z', '#15161a'); k.rect(250, 996, 172, 34, '#15161a'); k.disc(336, 740, 240, '#e8a043', 58); for (let i = 0; i < 6; i++) k.path(`M${150 + i * 50} ${734 + i % 2 * 8} q40 -36 80 0 t80 0`, null, '#fbe1a0', 12); k.disc(250, 730, 44, '#fff', 30); k.disc(250, 730, 22, '#ffa51f', 17); k.path('M400 700 l70 -20 l20 34 l-70 20 Z', '#2c4d2e'); k.path('M470 660 L620 480 M500 676 L650 500', null, '#6b3a1c', 14); k.path('M110 830 h452', null, '#c8202a', 12);
    k.text('ラーメン', PW / 2, 250, 580, 140, '#ffffff', { font: '"Hiragino Sans", "Noto Sans CJK JP", sans-serif' }); k.text('SLURP STREET', PW / 2, 1190, 580, 90, '#ffd95a', { font: SLIM, track: 4 }); k.text('NOODLES UNTIL 3 AM', PW / 2, 1262, 460, 38, '#ffffff', { font: PLAIN, track: 4 });
  } },
  { live: BURST, colors: ['#1b1140', '#5c2bb0'], draw(k) {
    k.path('M180 1130 C120 900 200 760 250 700 L230 520 L300 590 L380 590 L450 520 L430 700 C500 780 540 900 500 1130 Z', '#0b0714'); k.path('M500 1100 C640 1060 620 860 560 820', null, '#0b0714', 38); for (const s of [-1, 1]) { k.disc(340 + s * 48, 660, 24, '#ffe14a', 17); k.disc(340 + s * 48, 660, 6, '#0b0714', 16); } k.path('M328 700 h24 l-12 14 Z', '#ff6fa0'); k.path('M250 520 L430 520 L410 380 L270 380 Z', '#e02a55'); k.rect(226, 508, 228, 20, '#e02a55'); k.rect(262, 470, 156, 22, '#ffe14a');
    k.text('ALLEY', PW / 2, 200, 560, 150, '#ffe14a', { font: SLIM, track: 6 }); k.text('CATS CLUB', PW / 2, 320, 560, 100, '#ffffff', { font: SLIM, track: 4 }); k.text('ALL SINGING  ·  SOME DANCING', PW / 2, 1220, 580, 36, '#ffffff', { font: PLAIN }); k.text('MAJESTIC BASEMENT THEATRE', PW / 2, 1276, 520, 30, '#ffe14a', { font: PLAIN }); k.bulbs(22, 22, PW - 44, PH - 44, 52, 6, '#fff0b8');
  } },
  { draw(k) {
    for (let i = -6; i < 16; i++) k.shape([[0, i * 130], [PW, i * 130 - 330], [PW, i * 130 - 265], [0, i * 130 + 65]], i % 2 ? '#17b890' : '#0f9f7c'); k.rect(0, 0, PW, 0, '#000');
    k.ctx.globalCompositeOperation = 'destination-over'; k.rect(0, 0, PW, PH, '#e9fff6'); k.ctx.globalCompositeOperation = 'source-over';
    k.turned(336, 690, -0.35, () => { k.round(-140, -330, 280, 660, 26, '#ffffff'); k.round(-140, -330, 280, 200, 26, '#0b5f8a'); k.text('COOL', 0, -30, 220, 80, '#0f9f7c', { font: ROUND }); k.text('BEANS', 0, 56, 220, 70, '#0b5f8a', { font: ROUND }); k.text('MINT GUM', 0, 130, 200, 34, '#0f9f7c', { font: PLAIN }); k.round(-100, -430, 90, 150, 14, '#c5f5e4'); k.round(10, -400, 90, 130, 14, '#c5f5e4'); });
    k.text('CHEW', PW / 2, 190, 560, 140, '#0b5f8a', { font: ROUND, line: 26, ink: '#fff' }); k.text('ON THIS', PW / 2, 1270, 560, 110, '#0b5f8a', { font: ROUND, line: 26, ink: '#fff' });
  } },
  { draw(k) {
    k.rect(0, 0, PW, PH, k.fade(0, 0, 0, PH, '#ffcf3c', '#ff7a4a')); skyline(k, PW, 1130, '#e8603a', 7, 420); k.rect(0, 1130, PW, 214, '#5a1f3a');
    k.round(176, 480, 320, 240, 40, '#3aa0d8'); k.disc(270, 590, 50, '#fff'); k.disc(402, 590, 50, '#fff'); k.disc(276, 596, 22, '#132a3a'); k.disc(396, 596, 22, '#132a3a'); k.round(270, 664, 132, 24, 12, '#132a3a'); k.rect(328, 420, 16, 62, '#24708f'); k.disc(336, 408, 26, '#e4283a'); k.round(150, 740, 372, 300, 40, '#2f86b8'); k.round(230, 800, 212, 130, 18, '#ffe9b0'); for (let i = 0; i < 3; i++) k.disc(270 + i * 66, 866, 22, ['#e4283a', '#2fae5a', '#f0b429'][i]); k.round(60, 760, 90, 220, 40, '#3aa0d8'); k.turned(570, 800, -0.6, () => k.round(-40, -200, 84, 230, 40, '#3aa0d8')); k.round(210, 1040, 90, 110, 16, '#24708f'); k.round(372, 1040, 90, 110, 16, '#24708f');
    k.text('ROBOT', PW / 2, 180, 600, 130, '#ffffff', { font: ROUND, line: 24, ink: '#5a1f3a' }); k.text('PARADE', PW / 2, 330, 600, 120, '#ffffff', { font: ROUND, line: 24, ink: '#5a1f3a' }); k.text('BIG FEET. BIGGER HEART.', PW / 2, 1240, 560, 40, '#ffcf3c', { font: PLAIN }); k.text('THE MOVIE', PW / 2, 1304, 260, 34, '#ffffff', { font: PLAIN, track: 8 });
  } },
  { draw(k) {
    k.rect(0, 0, PW, PH, '#ffb7cf'); for (let i = 0; i < 40; i++) k.turned((i * 0.7548 % 1) * PW, (i * 0.5698 % 1) * PH, i, () => k.round(-22, -5, 44, 10, 5, ['#fff', '#ff5f8f', '#5fc9e0', '#ffd23c'][i % 4]));
    k.shape([[176, 760], [496, 760], [336, 1180]], '#e0a45a'); for (let i = 0; i < 5; i++) { k.path(`M${200 + i * 60} 764 L${300 + i * 18} ${1086 - Math.abs(i - 2) * 60}`, null, '#b9772f', 7); k.path(`M${470 - i * 60} 764 L${372 - i * 18} ${1086 - Math.abs(i - 2) * 60}`, null, '#b9772f', 7); } k.disc(246, 680, 120, '#fff4dc'); k.disc(426, 680, 120, '#7a4326'); k.disc(336, 520, 130, '#ff7aa5'); k.path('M206 520 C230 610 260 560 290 620 C320 560 350 640 380 590 C410 640 450 590 466 520 Z', '#ff7aa5'); k.disc(336, 380, 34, '#d81e3a');
    k.text('Triple Scoop', PW / 2, 210, 600, 120, '#8a1f4a', { font: SCRIPT, weight: 700 }); k.round(96, 1210, 480, 86, 43, '#8a1f4a'); k.text('MELT RESPONSIBLY', PW / 2, 1268, 400, 38, '#ffffff', { font: PLAIN });
  } },
  { draw(k) {
    k.rect(0, 0, PW, PH, k.fade(0, 0, 0, PH, '#051433', '#1b4f8f', '#f59a5b')); k.stars(PW, 700, 110); k.disc(540, 210, 58, '#fff3c4');
    k.shape([[250, 1344], [250, 760], [286, 700], [286, 540], [318, 500], [330, 330], [342, 330], [354, 500], [386, 540], [386, 700], [422, 760], [422, 1344]], '#0a1a36'); for (let y = 560; y < 1320; y += 26) for (let x = y < 760 ? 298 : 264; x < (y < 760 ? 380 : 412); x += 24) if ((x * 7 + y * 3) % 5) k.rect(x, y, 12, 14, '#ffd98a'); skyline(k, 250, 1344, '#0d2347', 2, 420); k.turned(422, 0, 0, () => skyline(k, 250, 1344, '#0d2347', 9, 460));
    k.text('GO', 44, 260, 240, 170, '#ffffff', { at: 0 }); k.text('UP', 44, 440, 220, 150, '#ffd98a', { at: 0 }); k.rect(0, 1190, PW, 154, '#ffd98a'); k.text('SKY PORCH  ·  FLOOR 91', PW / 2, 1262, 560, 48, '#0a1a36', { font: SLIM, track: 3 }); k.text('OPEN LATE, WEATHER PERMITTING', PW / 2, 1312, 520, 26, '#0a1a36', { font: PLAIN });
  } },
  { draw(k) {
    k.rect(0, 0, PW, PH, '#efe2cd'); k.disc(336, 760, 280, '#1f6b4f'); for (let i = 0; i < 3; i++) k.path(`M${256 + i * 80} 560 c-40 -50 40 -90 0 -150`, null, '#efe2cd', 16);
    k.path('M206 600 L466 600 L432 960 L240 960 Z', '#ffffff'); k.round(190, 560, 292, 50, 16, '#3a2217'); k.path('M216 700 L456 700 L444 850 L228 850 Z', '#c9753a'); k.disc(336, 775, 48, '#ffffff'); k.disc(336, 775, 22, '#c9753a', 34, 0.5);
    k.text('MUG LIFE', PW / 2, 220, 580, 150, '#3a2217', { font: SLIM, track: 4 }); k.text('COFFEE FOR LOUD MORNINGS', PW / 2, 290, 560, 34, '#1f6b4f', { font: PLAIN }); k.text('ON EVERY OTHER CORNER', PW / 2, 1220, 540, 40, '#3a2217', { font: PLAIN });
  } }
];

const BANNER = [
  { live: WAVES, colors: ['#1a237e', '#00a7c4'], draw(k) { k.text('THE VERY LATE SHOW', 70, 300, 1240, 150, '#ffffff', { font: SLIM, at: 0, track: 4 }); k.text('WEEKNIGHTS 1:30 AM  ·  GO TO BED', 74, 400, 900, 48, '#ffe14a', { font: PLAIN, at: 0 }); k.disc(1690, 254, 190, '#ffe14a'); k.disc(1770, 200, 170, '#123a8a'); for (const [x, y] of [[1480, 120], [1920, 330], [1860, 110]]) k.turned(x, y, 0.3, () => k.shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 16 : 38; return [Math.sin(i * Math.PI / 5) * r, -Math.cos(i * Math.PI / 5) * r]; }), '#ffffff')); } },
  { draw(k) { k.rect(0, 0, BW, BH, '#14812f'); k.rect(0, 0, BW, 40, '#fff'); k.rect(0, BH - 40, BW, 40, '#fff'); for (let i = 0; i < 64; i++) for (const y of [0, BH - 40]) k.rect(i * 32, y + (i % 2) * 20, 32, 20, '#d8232a'); k.turned(1560, 254, 0, () => { k.round(-400, -90, 800, 180, 60, '#d9963f'); k.round(-376, -70, 752, 140, 46, '#ffc93c'); for (let i = 0; i < 15; i++) { k.disc(-330 + i * 47, (i % 3 - 1) * 34, 24, '#c9261f'); k.disc(-306 + i * 46, ((i + 1) % 3 - 1) * 40, 9, '#2f6b2a'); } }); k.text('STRETCH PIZZA', 60, 270, 980, 140, '#ffffff', { font: SLIM, at: 0 }); k.text('TWO METRES. ONE BOX. NO SHARING.', 64, 370, 900, 50, '#ffe14a', { font: PLAIN, at: 0 }); } },
  { draw(k) { k.rect(0, 0, BW, BH, k.fade(0, 0, BW, 0, '#8fd3f4', '#c8f0c0')); k.path('M0 508 L0 380 C400 260 700 420 1100 330 C1500 250 1800 380 2032 300 L2032 508 Z', '#4b9b4a'); k.path('M700 380 L1900 380 C1990 380 2010 300 1940 260 C1880 226 1820 216 1700 216 L700 216 Z', '#e9edf0'); k.path('M700 330 L1984 330 L1970 356 L700 356 Z', '#d8232a'); for (let i = 0; i < 10; i++) k.round(730 + i * 105, 244, 80, 56, 10, '#22384a'); k.path('M1830 240 C1900 246 1940 270 1950 300 L1830 300 Z', '#22384a'); k.rect(0, 390, BW, 10, '#5b5047'); k.text('GREEN MILES', 50, 190, 620, 110, '#134a2c', { at: 0 }); k.text('THE SCENIC TRAIN', 54, 256, 460, 44, '#134a2c', { font: PLAIN, at: 0 }); } },
  { live: BARS, colors: ['#ff4fa3', '#ffe14a'], draw(k) { k.round(60, 90, 1180, 328, 60, '#2a0f3f'); k.text('BUBBLEGUM RADIO', 650, 270, 1080, 130, '#ffffff', { font: ROUND }); k.text('101.7  ·  ALL HITS, NO TASTE', 650, 366, 860, 50, '#ff9fd0', { font: PLAIN }); k.disc(1600, 254, 180, '#2a0f3f'); k.disc(1600, 254, 150, '#111'); for (let r = 70; r < 146; r += 14) k.ring(1600, 254, r, 2, '#444'); k.disc(1600, 254, 54, '#ff4fa3'); k.disc(1600, 254, 9, '#111'); } },
  { live: RIPPLE, colors: ['#0b6fd0', '#7fe0ff'], draw(k) { k.text('DRINK SOME WATER', BW / 2, 310, 1760, 170, '#ffffff', { font: ROUND, line: 24, ink: '#07488f' }); k.text('A REMINDER FROM NOBODY IN PARTICULAR', BW / 2, 410, 1100, 44, '#ffffff', { font: PLAIN, line: 10, ink: '#07488f' }); } },
  { draw(k) { k.rect(0, 0, BW, BH, '#1f3f73'); for (let i = 0; i < 340; i++) k.rect(i * 6, 0, 2, BH, '#2a4d86'); k.ctx.setLineDash([26, 14]); k.ctx.strokeStyle = '#f2a33a'; k.ctx.lineWidth = 8; k.ctx.strokeRect(26, 26, BW - 52, BH - 52); k.ctx.setLineDash([]); k.text('JUMBO JEANS', 90, 290, 1160, 150, '#ffffff', { at: 0 }); k.text('ROOM FOR SECONDS', 94, 390, 800, 60, '#f2a33a', { font: PLAIN, at: 0 }); k.turned(1640, 254, -0.12, () => { k.round(-260, -140, 520, 280, 24, '#f2a33a'); k.text('SALE', 0, 60, 440, 140, '#1f3f73', { font: SLIM }); k.text('BOTH LEGS INCLUDED', 0, 112, 420, 30, '#1f3f73', { font: PLAIN }); }); } }
];

const TICKER = [
  ['#120800', '#ffb000', 'TAXI DRIVER WINS TROPHY FOR LOUDEST HORN   ★   MARKET UP, THEN DOWN, THEN LUNCH   ★   MR Big ears SEEN NEAR THE PARK   ★   HOT DOG STAND OPENS SECOND UMBRELLA   ★   '],
  ['#b3121d', '#ffffff', 'BREAKING: NOTHING IS BREAKING   ●   PIGEON DELAYS TRAIN, SIGNS AUTOGRAPHS   ●   MAYOR FINDS PARKING SPOT, DECLARES HOLIDAY   ●   RAIN EXPECTED ON ONE SIDE OF THE STREET   ●   '],
  ['#03122e', '#7fd4ff', 'CITY SPORTS   ▲   BRONX BADGERS 4 QUEENS COMETS 2   ▲   HARBOR HERONS 88 UPTOWN OWLS 91   ▲   CHESS IN THE PARK: STILL THINKING   ▲   MARATHON RUNNERS ASK FOR SHORT CUT   ▲   '],
  ['#03150a', '#54f08a', 'PIZZ +2.4   BAGL +1.1   TAXI −0.3   PRTZ +4.8   SODA +0.6   UMBR −3.2   DNUT +7.7   SOCK −0.1   HONK +12.5   COFE +5.0   LAMP +0.2   PIGN +9.9   ']
];

const SCREEN_ADS = { landscape: LANDSCAPE, portrait: PORTRAIT, banner: BANNER, ticker: TICKER };
const SCREEN_SIZES = { landscape: [W, H], portrait: [PW, PH], banner: [BW, BH], ticker: [4080, 88] };

export { SCREEN_ADS, SCREEN_SIZES };
