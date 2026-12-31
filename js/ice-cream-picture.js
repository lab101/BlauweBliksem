const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const SPRINKLES = ['#ff3d7f', '#22b88a', '#ffb400', '#2f9fe0', '#8a4fd0'];
// The ropes of soft ice from the bottom up: middle, half width, half height
const ROPES = [[-0.02, -0.02, 0.5, 0.17], [0.02, -0.25, 0.41, 0.155], [-0.01, -0.46, 0.31, 0.14], [0.02, -0.65, 0.2, 0.12]];

const shade = (ctx, x0, x1, stops) => {
  const fill = ctx.createLinearGradient(x0, 0, x1, 0);
  stops.forEach(([at, color]) => fill.addColorStop(at, color));
  return fill;
};

function waffle(ctx) {
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(-0.4, 0.14);
    ctx.lineTo(0.4, 0.14);
    ctx.lineTo(0.05, 1.02);
    ctx.quadraticCurveTo(0, 1.09, -0.05, 1.02);
    ctx.closePath();
  };
  ctx.save();
  outline();
  ctx.fillStyle = shade(ctx, -0.4, 0.4, [[0, '#f0bd72'], [0.45, '#e3a04f'], [1, '#b26a28']]);
  ctx.fill();
  ctx.clip();
  for (const [color, wide, off] of [['#a4611f', 0.032, 0], ['#ffdb9c', 0.012, -0.022]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    for (let i = -7; i < 8; i++) for (const s of [-1, 1]) {
      ctx.moveTo(i * 0.17 + off, 0.1);
      ctx.lineTo(i * 0.17 + s * 0.55 + off, 1.1);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(-0.45, 0.07, 0.9, 0.16, 0.05);
  ctx.fillStyle = shade(ctx, -0.45, 0.45, [[0, '#f6c981'], [0.5, '#e8aa5a'], [1, '#b06d28']]);
  ctx.fill();
}

function swirl(ctx, { ice, dark, light }) {
  const fill = shade(ctx, -0.5, 0.5, [[0, css(ice)], [0.28, css(light)], [0.5, css(ice)], [1, css(dark)]]);
  for (const [x, y, w, h] of ROPES) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, -0.12, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    // The groove under each turn
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.97, h * 0.94, -0.12, 0.12, Math.PI * 0.94);
    ctx.strokeStyle = css(dark);
    ctx.lineWidth = 0.035;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-0.15, -0.71);
  ctx.quadraticCurveTo(-0.06, -0.86, 0.09, -0.97);
  ctx.quadraticCurveTo(0.17, -0.82, 0.2, -0.68);
  ctx.fillStyle = fill;
  ctx.fill();
}

// A soft ice in a waffle cone around (x, y), 2 x `size` high
function iceCreamPicture(ctx, x, y, size, flavour, lean = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.scale(size, size);
  ctx.lineCap = 'round';
  waffle(ctx);
  // A chocolate stick
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = '#4a2413';
  ctx.beginPath();
  ctx.moveTo(0.16, -0.5);
  ctx.lineTo(0.44, -0.92);
  ctx.stroke();
  ctx.lineWidth = 0.022;
  ctx.strokeStyle = '#a56a45';
  ctx.stroke();
  swirl(ctx, flavour);
  ctx.lineWidth = 0.042;
  for (let i = 0; i < 20; i++) {
    const [mx, my, w, h] = ROPES[i % 4], a = i * 2.4, r = 0.35 + (i * 0.618 % 1) * 0.45, sx = mx + Math.cos(a) * w * r, sy = my + Math.sin(a) * h * r * 0.7, turn = i * 1.3;
    ctx.strokeStyle = SPRINKLES[i % 5];
    ctx.beginPath();
    ctx.moveTo(sx - Math.cos(turn) * 0.035, sy - Math.sin(turn) * 0.035);
    ctx.lineTo(sx + Math.cos(turn) * 0.035, sy + Math.sin(turn) * 0.035);
    ctx.stroke();
  }
  ctx.restore();
}

export { iceCreamPicture };
