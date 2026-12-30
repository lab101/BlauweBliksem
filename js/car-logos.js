import * as THREE from 'three/webgpu';
import { clamp, float, step, texture, vec2 } from 'three/tsl';

// The makes of the cars, all made up: a name for on the back, and an emblem for the grille, the back and the wheels
const SIZE = 128, COLUMNS = 5, ROWS = 2;
const MAKES = {
  sedan: { name: 'MERIDIAN', field: '#12315e', ink: '#f2f5f8', draw: (c) => { c.beginPath(); c.arc(0, 0, 30, 0, 7); c.moveTo(12, 0); c.ellipse(0, 0, 12, 30, 0, 0, 7); c.moveTo(-30, 0); c.lineTo(30, 0); c.stroke(); } },
  taxi: { name: 'METRONA', field: '#15171b', ink: '#ffc21e', draw: (c) => { c.beginPath(); c.moveTo(-26, 24); c.lineTo(-14, -24); c.lineTo(0, 8); c.lineTo(14, -24); c.lineTo(26, 24); c.stroke(); } },
  suv: { name: 'BOULDRA', field: '#1f4a33', ink: '#f3ead2', draw: (c) => { c.beginPath(); c.moveTo(-32, 22); c.lineTo(-8, -20); c.lineTo(4, 0); c.lineTo(13, -12); c.lineTo(32, 22); c.closePath(); c.fill(); } },
  pickup: { name: 'OXHORN', field: '#7c1518', ink: '#f4f0e6', draw: (c) => { c.beginPath(); c.moveTo(-34, -20); c.quadraticCurveTo(-28, 6, 0, 2); c.quadraticCurveTo(28, 6, 34, -20); c.stroke(); c.beginPath(); c.moveTo(-13, 2); c.lineTo(13, 2); c.lineTo(6, 30); c.lineTo(-6, 30); c.closePath(); c.fill(); } },
  van: { name: 'BOXWING', field: '#c65a12', ink: '#ffffff', draw: (c) => { c.fillRect(-13, -13, 26, 26); for (const s of [-1, 1]) for (const y of [-10, 0, 10]) c.fillRect(s > 0 ? 18 : -34 + (y + 10) * 0.35, y - 3, 16 - (y + 10) * 0.35, 6); } },
  minivan: { name: 'BUMBLA', field: '#f0b31a', ink: '#1b1c20', draw: (c) => { c.beginPath(); c.ellipse(0, 8, 24, 17, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(-9, -16, 9, 14, -0.5, 0, 7); c.ellipse(9, -16, 9, 14, 0.5, 0, 7); c.stroke(); c.fillStyle = '#f0b31a'; c.fillRect(-9, -8, 6, 32); c.fillRect(5, -8, 6, 32); } },
  sports: { name: 'VOLTARA', field: '#0a0b0e', ink: '#ffd42e', draw: (c) => { c.beginPath(); [[6, -34], [-20, 5], [-3, 5], [-8, 34], [20, -8], [3, -8]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); } },
  scooter: { name: 'ZIPPA', field: '#128a43', ink: '#fff6dc', draw: (c) => { c.beginPath(); c.moveTo(-22, -22); c.lineTo(22, -22); c.lineTo(-22, 22); c.lineTo(22, 22); c.stroke(); } },
  bus: { name: 'LONGMILE', field: '#0b5cff', ink: '#ffffff', draw: (c) => { for (const [y, w] of [[-14, 22], [0, 32], [14, 22]]) { c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke(); } } },
  supercar: { name: 'TEMPESTRA', field: '#0b2b33', ink: '#ff9d3c', draw: (c) => { for (const y of [-22, -2, 18]) { c.beginPath(); c.moveTo(-28, y - 8); c.lineTo(0, y + 10); c.lineTo(28, y - 8); c.stroke(); } } }
};
const KINDS = Object.keys(MAKES);

let emblems = null;
function emblemTexture() {
  if (emblems) return emblems;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE * COLUMNS;
  canvas.height = SIZE * ROWS;
  const c = canvas.getContext('2d');
  KINDS.forEach((kind, i) => {
    const { field, ink, draw } = MAKES[kind];
    c.save();
    c.translate((i % COLUMNS + 0.5) * SIZE, (Math.floor(i / COLUMNS) + 0.5) * SIZE);
    const ring = c.createLinearGradient(0, -58, 0, 58);
    [[0, '#ffffff'], [0.45, '#b9c2cb'], [0.55, '#59626b'], [1, '#dfe5ea']].forEach(([at, tone]) => ring.addColorStop(at, tone));
    for (const [r, fill] of [[60, ring], [49, field]]) { c.fillStyle = fill; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = 8;
    c.lineJoin = c.lineCap = 'round';
    draw(c);
    c.restore();
  });
  emblems = new THREE.CanvasTexture(canvas);
  emblems.colorSpace = THREE.SRGBColorSpace;
  emblems.anisotropy = 8;
  return emblems;
}

// The emblem of a make (its place in KINDS) at a place, -1..1 across it: colour and cover (vec4)
function emblem(which, at) {
  const cell = clamp(at.mul(0.5).add(0.5), 0.02, 0.98), index = float(which);
  const place = vec2(index.mod(COLUMNS).add(cell.x).div(COLUMNS), float(ROWS - 1).sub(index.div(COLUMNS).floor()).add(cell.y).div(ROWS));
  const seen = texture(emblemTexture(), place).level(1);
  return seen.mul(step(at.x.abs(), 1)).mul(step(at.y.abs(), 1));
}

let badges = null;
// An emblem to put on a vehicle, `size` metres across, facing +z
function createEmblem(kind, size) {
  if (!badges) {
    badges = new THREE.MeshStandardNodeMaterial({ map: emblemTexture(), roughness: 0.25, metalness: 0.3, alphaTest: 0.5 });
  }
  const i = KINDS.indexOf(kind), geometry = new THREE.PlaneGeometry(size, size), { uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % COLUMNS + uv.getX(k)) / COLUMNS, (ROWS - 1 - Math.floor(i / COLUMNS) + uv.getY(k)) / ROWS);
  return new THREE.Mesh(geometry, badges);
}

export { KINDS, MAKES, emblem, createEmblem };
