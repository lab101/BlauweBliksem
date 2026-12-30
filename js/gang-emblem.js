import * as THREE from 'three/webgpu';

const NAME = 'Donderwafels';

function wing(ctx, side) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.fillStyle = '#f2ead6';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(58, 22 - i * 18);
    ctx.rotate(-0.12 - i * 0.16);
    ctx.beginPath();
    ctx.ellipse(38 + i * 5, 0, 46 + i * 5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// The gang's own patch: a winged waffle split by a lightning bolt, under its name
function gangEmblem() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#17121f';
  ctx.beginPath();
  ctx.roundRect(4, 4, 248, 248, 30);
  ctx.fill();
  ctx.strokeStyle = '#ffb21a';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#ffb21a';
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 33px Inter, system-ui, sans-serif';
  ctx.fillText(NAME, 128, 56, 220);
  ctx.translate(128, 148);
  wing(ctx, 1);
  wing(ctx, -1);
  ctx.save();
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#8f4d12';
  ctx.beginPath();
  ctx.roundRect(-52, -52, 104, 104, 14);
  ctx.fill();
  ctx.fillStyle = '#e59a35';
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) ctx.fillRect(-45 + i * 23.5, -45 + k * 23.5, 19, 19);
  ctx.restore();
  ctx.beginPath();
  [[16, -66], [-30, 10], [-4, 10], [-18, 68], [32, -14], [6, -14]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = '#5b2bd6';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export { gangEmblem, NAME };
