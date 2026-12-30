// The stickers on the hippie vans, each drawn round 0,0 with r about its half width
const FACE = '"Arial Rounded MT Bold", "Arial Black", Arial, sans-serif', EDGE = '#fffdf4';

const disc = (c, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); };
const badge = (fill, draw, ring = null) => (c, r) => {
  disc(c, r, EDGE);
  disc(c, r * 0.9, fill);
  if (ring) { c.strokeStyle = ring; c.lineWidth = r * 0.07; c.beginPath(); c.arc(0, 0, r * 0.77, 0, 7); c.stroke(); }
  draw(c, r);
};
const picture = (emoji, size = 1.05) => (c, r) => {
  c.font = `${r * size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  c.fillStyle = '#000';
  c.fillText(emoji, 0, r * 0.05);
};
const strip = (fill, ink, ...lines) => (c, r) => {
  const w = r * 2.5, h = r * (lines.length > 1 ? 1.3 : 0.8);
  c.fillStyle = EDGE;
  c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, r * 0.2); c.fill();
  c.fillStyle = fill;
  c.beginPath(); c.roundRect(-w / 2 + r * 0.07, -h / 2 + r * 0.07, w - r * 0.14, h - r * 0.14, r * 0.15); c.fill();
  c.fillStyle = ink;
  c.font = `900 ${r * 0.48}px ${FACE}`;
  lines.forEach((line, i) => c.fillText(line, 0, (i - (lines.length - 1) / 2) * r * 0.52 + r * 0.03, w * 0.86));
};

function peace(c, r) {
  c.strokeStyle = '#ffffff';
  c.lineWidth = r * 0.14;
  c.beginPath(); c.arc(0, 0, r * 0.62, 0, 7);
  c.moveTo(0, -r * 0.62); c.lineTo(0, r * 0.62);
  for (const s of [-1, 1]) { c.moveTo(0, 0); c.lineTo(s * r * 0.44, r * 0.44); }
  c.stroke();
}
function smile(c, r) {
  c.fillStyle = c.strokeStyle = '#2b1c12';
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * r * 0.28, -r * 0.22, r * 0.08, r * 0.16, 0, 0, 7); c.fill(); }
  c.lineWidth = r * 0.09;
  c.lineCap = 'round';
  c.beginPath(); c.arc(0, r * 0.02, r * 0.52, 0.25, Math.PI - 0.25); c.stroke();
}
function record(c, r) {
  c.strokeStyle = '#4a4a52';
  c.lineWidth = r * 0.02;
  for (const k of [0.8, 0.7, 0.6, 0.5]) { c.beginPath(); c.arc(0, 0, r * k, 0, 7); c.stroke(); }
  disc(c, r * 0.36, '#ff8a3c');
  disc(c, r * 0.07, EDGE);
}
function bands(c, r) {
  ['#ff5d6c', '#ff9f45', '#ffd84d', '#5fc98a', '#58a8e8'].forEach((tint, i) => { c.strokeStyle = tint; c.lineWidth = r * 0.125; c.beginPath(); c.arc(0, r * 0.32, r * (0.76 - i * 0.12), Math.PI, 0); c.stroke(); });
}
function daisy(tint, heart) {
  return (c, r) => {
    for (const [k, fill] of [[1, EDGE], [0.86, tint]]) for (let i = 0; i < 7; i++) {
      c.save();
      c.rotate(i / 7 * Math.PI * 2);
      c.fillStyle = fill;
      c.beginPath(); c.ellipse(0, -r * 0.6, r * 0.3 * (k + 0.06), r * 0.44 * k, 0, 0, 7); c.fill();
      c.restore();
    }
    disc(c, r * 0.3, heart);
  };
}
function heart(tint, word) {
  return (c, r) => {
    for (const [k, fill] of [[1, EDGE], [0.86, tint]]) {
      c.fillStyle = fill;
      c.beginPath(); c.moveTo(0, r * 0.95 * k);
      c.bezierCurveTo(-r * 1.75 * k, -r * 0.1 * k, -r * 0.85 * k, -r * 1.35 * k, 0, -r * 0.45 * k);
      c.bezierCurveTo(r * 0.85 * k, -r * 1.35 * k, r * 1.75 * k, -r * 0.1 * k, 0, r * 0.95 * k); c.fill();
    }
    c.fillStyle = '#ffffff';
    c.font = `900 ${r * 0.42}px ${FACE}`;
    c.fillText(word, 0, -r * 0.08, r * 1.3);
  };
}

const STICKERS = [
  badge('#7d4fc0', peace), strip('#ffd23c', '#7a2f8f', 'JESUS', 'IS LOVE'), badge('#ffd84d', smile), daisy('#ff7eb6', '#ffe14d'), badge('#bfe8d2', picture('🍄'), '#ffffff'),
  strip('#1f9c94', '#fff6da', 'HUG A TREE'), heart('#e8344e', 'LOVE'), badge('#1c1c22', record), badge('#8fd3f0', bands), badge('#ffe9a8', picture('🦋'), '#ff9f45'),
  strip('#ff5d92', '#ffffff', 'NO BAD', 'DAYS'), daisy('#ffffff', '#ffb81c'), badge('#2b2a5c', picture('🌙'), '#ffd84d'), badge('#fff0c8', picture('🌻')), strip('#fff3da', '#c2541d', 'GOOD VIBES'),
  badge('#ff9f45', picture('🎸'), '#fff3da'), badge('#5fc98a', picture('🐢'), '#ffffff'), strip('#2f5fb0', '#ffe14d', 'I BRAKE FOR', 'BUTTERFLIES'), daisy('#ff8a3c', '#7a2f8f'), badge('#e8622c', peace, '#ffd84d'),
  badge('#ffc6d9', picture('🍉')), heart('#8a4fd0', 'PEACE'), badge('#c9f0ff', picture('🌍'), '#1f9c94'), strip('#e8344e', '#ffffff', 'SLOW IS', 'BEAUTIFUL'), badge('#fff3da', picture('🐞'), '#e8344e'),
  daisy('#ffe14d', '#ff6a3c'), strip('#1c1c22', '#8ff0c4', 'MAKE ART'), badge('#ff7eb6', smile), badge('#d9f0a8', picture('🐌'), '#5fa04a'), badge('#58a8e8', picture('🌈'), '#ffffff')
];

const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// Sticks them all over w x h where nothing is in the way. free(x, y, r): whether one fits there
function stick(c, w, h, { seed, count, size, free }) {
  const next = random(seed * 7919 + 31), placed = [];
  let kind = Math.floor(next() * STICKERS.length);
  for (let tries = 0; placed.length < count && tries < count * 60; tries++) {
    const r = size * (0.75 + next() * 0.6) * (tries > count * 25 ? 0.72 : 1), x = next() * w, y = next() * h;
    if (!free(x, y, r) || placed.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.93)) continue;
    placed.push({ x, y, r });
    c.save();
    c.translate(x, y);
    c.rotate((next() - 0.5) * 0.9);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    STICKERS[kind = (kind + 7) % STICKERS.length](c, r);
    c.restore();
  }
}

export { stick };
