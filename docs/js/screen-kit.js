// Drawing for the big screens of Times Square. A canvas is cleared where a moving picture shows through the ad
const HEAVY = '"Arial Black", "Helvetica Neue", Arial, sans-serif', SLIM = 'Impact, "Arial Narrow", sans-serif', PLAIN = '"Helvetica Neue", Arial, sans-serif',
  ELEGANT = 'Didot, "Bodoni 72", Georgia, serif', ROUND = '"Arial Rounded MT Bold", "Arial Black", Arial, sans-serif', SCRIPT = '"Snell Roundhand", "Brush Script MT", cursive';

function screenKit(ctx) {
  const kit = {
    ctx,
    rect(x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); },
    round(x, y, w, h, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); },
    disc(x, y, r, fill, ry = r, turn = 0) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, r, ry, turn, 0, Math.PI * 2); ctx.fill(); },
    ring(x, y, r, wide, ink) { ctx.strokeStyle = ink; ctx.lineWidth = wide; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); },
    shape(points, fill) { ctx.fillStyle = fill; ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); },
    path(d, fill, ink, wide = 6) {
      const p = new Path2D(d);
      if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
      if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = wide; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(p); }
    },
    fade(x0, y0, x1, y1, ...stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; },
    glow(x, y, r, from, to) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, from); g.addColorStop(1, to); return g; },
    // Words as large as fit in w by h, standing on the line y. at: 0 left, 0.5 centre, 1 right of x
    text(words, x, y, w, h, fill, { font = HEAVY, weight = 900, at = 0.5, slant = false, line = 0, ink = '#000', track = 0 } = {}) {
      ctx.save();
      ctx.letterSpacing = `${track}px`;
      const set = (size) => { ctx.font = `${slant ? 'italic ' : ''}${weight} ${size}px ${font}`; };
      set(100);
      const m = ctx.measureText(words), size = Math.min(h / Math.max(m.actualBoundingBoxAscent, 1), w / m.width) * 100;
      ctx.letterSpacing = `${track * size / 100}px`;
      set(size);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const from = x - ctx.measureText(words).width * at;
      if (line) { ctx.lineWidth = line; ctx.lineJoin = 'round'; ctx.strokeStyle = ink; ctx.strokeText(words, from, y); }
      ctx.fillStyle = fill;
      ctx.fillText(words, from, y);
      ctx.restore();
      return size;
    },
    // Lets the moving picture through: all that draw() paints
    open(draw) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; draw(); ctx.restore(); },
    turned(x, y, angle, draw, size = 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size, size); draw(); ctx.restore(); },
    bulbs(x, y, w, h, gap, r, fill) {
      const across = Math.round(w / gap), down = Math.round(h / gap);
      for (let i = 0; i <= across; i++) for (const j of [0, down]) { kit.disc(x + i * w / across, y + j * h / down, r * 2.1, 'rgba(255,190,70,0.28)'); kit.disc(x + i * w / across, y + j * h / down, r, fill); }
      for (let j = 1; j < down; j++) for (const i of [0, across]) { kit.disc(x + i * w / across, y + j * h / down, r * 2.1, 'rgba(255,190,70,0.28)'); kit.disc(x + i * w / across, y + j * h / down, r, fill); }
    },
    stars(w, h, count, fill = '#fff') { for (let i = 0; i < count; i++) kit.disc((i * 0.754877) % 1 * w, (i * 0.569840) % 1 * h, 1 + (i * 7 % 5) * 0.55, fill); }
  };
  return kit;
}

export { screenKit, HEAVY, SLIM, PLAIN, ELEGANT, ROUND, SCRIPT };
