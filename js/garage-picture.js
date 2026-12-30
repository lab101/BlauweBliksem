import * as THREE from 'three/webgpu';

const W = 1024, SIGN_H = 432, ROOM_H = 648, BLADE_W = 1024 / 3;

function neon(ctx, color, width, draw) {
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const [blur, w, alpha, style] of [[42, width * 1.5, 0.75, color], [16, width, 1, color], [4, width * 0.4, 1, '#ffffff']]) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = style;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = w;
    draw();
    ctx.restore();
  }
}

function car(ctx) {
  ctx.beginPath();
  ctx.moveTo(292, 132);
  ctx.lineTo(306, 104);
  ctx.quadraticCurveTo(360, 88, 404, 84);
  ctx.quadraticCurveTo(456, 40, 520, 38);
  ctx.quadraticCurveTo(592, 40, 640, 82);
  ctx.quadraticCurveTo(716, 88, 738, 112);
  ctx.lineTo(738, 134);
  ctx.moveTo(432, 82);
  ctx.quadraticCurveTo(470, 56, 516, 54);
  ctx.lineTo(516, 82);
  ctx.closePath();
  ctx.moveTo(532, 54);
  ctx.quadraticCurveTo(580, 58, 614, 82);
  ctx.lineTo(532, 82);
  ctx.closePath();
  ctx.moveTo(410, 136);
  ctx.lineTo(610, 136);
  ctx.stroke();
}

function wheels(ctx) {
  for (const x of [370, 652]) {
    for (const r of [34, 12]) {
      ctx.beginPath();
      ctx.arc(x, 134, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function bolt(ctx, x, y, size) {
  ctx.beginPath();
  [[2.2, -10.2], [-7.4, 1.4], [-1.4, 1.4], [-3.2, 10.2], [7.4, -2.4], [0.8, -2.4]].forEach(([px, py], i) => (i ? ctx.lineTo(x + px * size, y + py * size) : ctx.moveTo(x + px * size, y + py * size)));
  ctx.closePath();
  ctx.stroke();
}

function sign(ctx) {
  ctx.fillStyle = '#05060d';
  ctx.fillRect(0, 0, W, SIGN_H);
  neon(ctx, '#18d8ff', 8, () => car(ctx));
  neon(ctx, '#ffa012', 7, () => wheels(ctx));
  for (const x of [150, 874]) neon(ctx, '#2f7bff', 10, () => bolt(ctx, x, 100, 7));
  ctx.font = 'italic 900 196px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = '6px';
  neon(ctx, '#ff2fa0', 13, () => ctx.strokeText('GARAGE', W / 2, 296, 900));
}

// Letters below each other, with an arrow down to the doorway
function blade(ctx) {
  const x = W + BLADE_W / 2;
  ctx.fillStyle = '#05060d';
  ctx.fillRect(W, 0, BLADE_W, SIGN_H + ROOM_H);
  ctx.font = '900 168px Inter, Arial, sans-serif';
  ctx.letterSpacing = '0px';
  [...'GARAGE'].forEach((letter, i) => neon(ctx, '#ff2fa0', 13, () => ctx.strokeText(letter, x, 104 + i * 143)));
  neon(ctx, '#ffa012', 16, () => {
    ctx.beginPath();
    ctx.moveTo(x - 82, 930);
    ctx.lineTo(x, 1012);
    ctx.lineTo(x + 82, 930);
    ctx.stroke();
  });
}

// The room behind the doorway, drawn in perspective
function room(ctx) {
  const top = SIGN_H, back = { l: 250, r: 774, t: top + 150, b: top + 420 };
  const face = (points, from, to) => {
    const g = ctx.createLinearGradient(...from, ...to);
    g.addColorStop(0, points.near);
    g.addColorStop(1, points.far);
    ctx.fillStyle = g;
    ctx.beginPath();
    points.at.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
  };
  const { l, r, t, b } = back, end = top + ROOM_H;
  face({ at: [[0, top], [W, top], [r, t], [l, t]], near: '#1a1f33', far: '#39436a' }, [0, top], [0, t]);
  face({ at: [[0, end], [W, end], [r, b], [l, b]], near: '#4b4f5e', far: '#8b90a3' }, [0, end], [0, b]);
  face({ at: [[0, top], [l, t], [l, b], [0, end]], near: '#1d2440', far: '#4a5791' }, [0, 0], [l, 0]);
  face({ at: [[W, top], [r, t], [r, b], [W, end]], near: '#1d2440', far: '#4a5791' }, [W, 0], [r, 0]);
  ctx.fillStyle = '#5f6fb0';
  ctx.fillRect(l, t, r - l, b - t);
  // Lamps on the ceiling
  ctx.fillStyle = '#f4fbff';
  for (const [x, y, w] of [[512, top + 34, 300], [512, top + 88, 220], [512, top + 124, 170]]) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y - 9);
    ctx.lineTo(x + w / 2, y - 9);
    ctx.lineTo(x + w / 2.2, y + 6);
    ctx.lineTo(x - w / 2.2, y + 6);
    ctx.fill();
  }
  // Tools on the back wall, a red chest of drawers, a rack of tyres
  ctx.fillStyle = '#2b335c';
  ctx.fillRect(l + 30, t + 26, 230, 92);
  ctx.strokeStyle = '#dfe6f5';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(l + 56 + i * 36, t + 44);
    ctx.lineTo(l + 56 + i * 36, t + 74 + (i % 3) * 12);
    ctx.stroke();
  }
  ctx.fillStyle = '#d8262c';
  ctx.fillRect(l + 40, b - 118, 190, 118);
  ctx.fillStyle = '#ffd6d0';
  for (let i = 0; i < 4; i++) ctx.fillRect(l + 100, b - 102 + i * 28, 70, 7);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = '#14151b';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.arc(r - 200 + i * 72, b - 48 - row * 100, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // The lift
  ctx.fillStyle = '#ffc21a';
  for (const x of [l - 60, r + 26]) ctx.fillRect(x, t - 6, 34, b - t + 60);
}

function garagePicture() {
  const canvas = document.createElement('canvas');
  canvas.width = W + BLADE_W;
  canvas.height = SIGN_H + ROOM_H;
  const ctx = canvas.getContext('2d');
  room(ctx);
  sign(ctx);
  blade(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export { garagePicture };
