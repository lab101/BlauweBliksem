import * as THREE from 'three/webgpu';
import { texture, uv } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breakableSites } from './breakable-sites.js';
import { createSiteGrid } from './breakables.js';
import { placeSigns } from './sign-sites.js';

// Traffic signs on some of the poles along the streets. What they say follows from the roads, see sign-sites.js
const SHEET = 2048, ROW = 4, CELL = SHEET / ROW, OFF = 0.155; // m from the middle of the pole
const WHITE = '#f4f4ef', BLACK = '#17191b', RED = '#c01e26', GREEN = '#11693f', BACK = ROW * ROW - 1;

function arrow(ctx, points, width) {
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  const [x, y] = points.at(-1), [a, b] = points.at(-2), l = Math.hypot(x - a, y - b), ux = (x - a) / l, uy = (y - b) / l, s = width * 1.25;
  ctx.beginPath();
  ctx.moveTo(x + ux * s * 1.3, y + uy * s * 1.3);
  ctx.lineTo(x - uy * s, y + ux * s);
  ctx.lineTo(x + uy * s, y - ux * s);
  ctx.fill();
}
function words(ctx, lines, x, most) {
  for (const [line, y, size] of lines) {
    ctx.font = `800 ${size}px "Arial Narrow", Arial, sans-serif`;
    ctx.fillText(line, x, y, most);
  }
}
function plate(ctx, w, h, fill, edge) {
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = w > 60 ? 1.6 : 1;
  ctx.beginPath();
  ctx.roundRect(2, 2, w - 4, h - 4, 4);
  ctx.stroke();
}
const mustTurn = (side) => (ctx, w, h) => {
  plate(ctx, w, h, WHITE, BLACK);
  ctx.fillStyle = BLACK;
  words(ctx, [[`${side} LANE`, 17, 17], ['MUST', 38, 17], [`TURN ${side}`, 59, 17]], w / 2, w - 10);
};
const noTurn = (dir) => (ctx, w, h) => {
  plate(ctx, w, h, WHITE, BLACK);
  ctx.fillStyle = ctx.strokeStyle = BLACK;
  const m = w / 2;
  arrow(ctx, [[m - dir * 8, 50], [m - dir * 8, 28], [m + dir * 11, 28]], 7);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(m, h / 2, 24, 0, Math.PI * 2);
  ctx.moveTo(m - 17, h / 2 - 17);
  ctx.lineTo(m + 17, h / 2 + 17);
  ctx.stroke();
};
const oneWay = (dir) => (ctx, w, h) => {
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = WHITE;
  const tip = dir > 0 ? w - 5 : 5, tail = w - tip, neck = tip - dir * 22;
  ctx.beginPath();
  for (const [x, y] of [[tail, 7], [neck, 7], [neck, 2], [tip, h / 2], [neck, h - 2], [neck, h - 7], [tail, h - 7]]) ctx.lineTo(x, y);
  ctx.fill();
  ctx.fillStyle = BLACK;
  words(ctx, [['ONE WAY', h / 2 + 0.8, 16]], w / 2 - dir * 6, w - 34);
};
const parking = (top, lines) => (ctx, w, h) => {
  plate(ctx, w, h, WHITE, RED);
  ctx.fillStyle = RED;
  words(ctx, [['NO', 9, 11], [top, 19, 7.6], ...lines], w / 2, w - 5);
  ctx.strokeStyle = RED;
  arrow(ctx, [[w / 2, h - 6], [w - 8, h - 6]], 1.8);
  arrow(ctx, [[w / 2, h - 6], [8, h - 6]], 1.8);
};

// size in cm, round: radius of the corners
const SIGNS = {
  oneWayRight: { w: 91, h: 31, draw: oneWay(1) },
  oneWayLeft: { w: 91, h: 31, draw: oneWay(-1) },
  leftMustTurn: { w: 76, h: 76, draw: mustTurn('LEFT') },
  rightMustTurn: { w: 76, h: 76, draw: mustTurn('RIGHT') },
  noLeft: { w: 61, h: 61, draw: noTurn(-1) },
  noRight: { w: 61, h: 61, draw: noTurn(1) },
  stop: {
    w: 76, h: 76, octagon: true, draw(ctx, w, h) {
      ctx.fillStyle = WHITE;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = RED;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) ctx.lineTo(w / 2 + Math.cos((i + 0.5) * Math.PI / 4) * 39, h / 2 + Math.sin((i + 0.5) * Math.PI / 4) * 39);
      ctx.fill();
      ctx.fillStyle = WHITE;
      words(ctx, [['STOP', h / 2 + 1, 27]], w / 2, 62);
    }
  },
  noEntry: {
    w: 76, h: 76, draw(ctx, w, h) {
      ctx.fillStyle = WHITE;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = WHITE;
      ctx.fillRect(w / 2 - 25, h / 2 - 5.5, 50, 11);
      words(ctx, [['DO NOT', 22, 11], ['ENTER', 56, 11]], w / 2, 46);
    }
  },
  speed: {
    w: 61, h: 76, draw(ctx, w, h) {
      plate(ctx, w, h, WHITE, BLACK);
      ctx.fillStyle = BLACK;
      words(ctx, [['SPEED', 13, 13], ['LIMIT', 26, 13], ['40', 48, 32], ['km/h', 68, 9]], w / 2, w - 10);
    }
  },
  crossing: {
    w: 61, h: 76, draw(ctx, w, h) {
      plate(ctx, w, h, WHITE, BLACK);
      ctx.fillStyle = BLACK;
      words(ctx, [['TURNING', 13, 11], ['VEHICLES', 25, 11], ['YIELD', 40, 14], ['TO', 53, 9], ['PEDESTRIANS', 65, 9.5]], w / 2, w - 9);
    }
  },
  honk: {
    w: 46, h: 61, draw(ctx, w, h) {
      plate(ctx, w, h, WHITE, BLACK);
      ctx.fillStyle = BLACK;
      words(ctx, [["DON'T", 13, 12], ['HONK', 27, 14], ['$350', 43, 12], ['PENALTY', 53, 7]], w / 2, w - 8);
    }
  },
  noParking: { w: 31, h: 46, draw: parking('PARKING', [['8AM - 6PM', 28, 5], ['MON THRU FRI', 34, 4.2]]) },
  noStanding: { w: 31, h: 46, draw: parking('STANDING', [['ANYTIME', 30, 6.4]]) }
};

function sheet(names) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  names.forEach((name, i) => {
    const { w, h, draw } = SIGNS[name];
    ctx.save();
    ctx.beginPath();
    ctx.rect((i % ROW) * CELL, Math.floor(i / ROW) * CELL, CELL, CELL);
    ctx.clip();
    ctx.translate((i % ROW) * CELL, Math.floor(i / ROW) * CELL);
    ctx.scale(CELL / w, CELL / h);
    draw(ctx, w, h);
    ctx.restore();
  });
  ctx.fillStyle = '#82888b';
  ctx.fillRect(SHEET - CELL, SHEET - CELL, CELL, CELL);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  return map;
}

// A plate with its picture in front and bare metal behind
function plateGeometry({ w, h, octagon }, cell) {
  const shape = new THREE.Shape(), x = w / 200, y = h / 200, r = 0.035;
  if (octagon) for (let i = 0; i < 8; i++) shape[i ? 'lineTo' : 'moveTo'](Math.cos((i + 0.5) * Math.PI / 4) * x / Math.cos(Math.PI / 8), Math.sin((i + 0.5) * Math.PI / 4) * y / Math.cos(Math.PI / 8));
  else {
    shape.moveTo(-x + r, -y);
    for (const [cx, cy, a] of [[x - r, -y + r, -0.5], [x - r, y - r, 0], [-x + r, y - r, 0.5], [-x + r, -y + r, 1]]) shape.absarc(cx, cy, r, a * Math.PI, (a + 0.5) * Math.PI, false);
  }
  const side = (index, turned) => {
    const g = new THREE.ShapeGeometry(shape, 3), at = g.attributes.uv, inset = 0.004;
    for (let i = 0; i < at.count; i++) {
      const u = THREE.MathUtils.clamp(at.getX(i) / (2 * x) + 0.5, inset, 1 - inset), v = THREE.MathUtils.clamp(at.getY(i) / (2 * y) + 0.5, inset, 1 - inset);
      at.setXY(i, (index % ROW + u) / ROW, 1 - (Math.floor(index / ROW) + 1 - v) / ROW);
    }
    if (turned) g.rotateY(Math.PI);
    return g.translate(0, 0, turned ? -0.004 : 0.004);
  };
  return mergeGeometries([side(cell, false), side(BACK, true)]);
}

// They hang on the poles that can break, and go down with them
function createTrafficSigns(scene, edges) {
  const poles = breakableSites.filter((s) => s.kind === 'signal' || s.kind === 'streetlight' || s.kind === 'lamppost');
  const names = Object.keys(SIGNS), group = new THREE.Group(), matrices = new Map(names.map((name) => [name, []]));
  group.name = 'TrafficSigns';
  const signs = placeSigns(edges, createSiteGrid(poles)), unit = new THREE.Vector3(1, 1, 1), turn = new THREE.Euler();
  for (const { name, pole, nx, nz, y, lean } of signs) {
    turn.set(0, Math.atan2(nx, nz) + lean, lean * 0.6);
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(pole.x + nx * OFF, y, pole.z + nz * OFF), new THREE.Quaternion().setFromEuler(turn), unit);
    matrices.get(name).push(matrix);
    pole.bodies[0].matrices.push(matrix);
  }
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0.15 });
  material.colorNode = texture(sheet(names), uv()).rgb;
  names.forEach((name, i) => {
    const list = matrices.get(name);
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(plateGeometry(SIGNS[name], i), material, list.length);
    list.forEach((matrix, k) => mesh.setMatrixAt(k, matrix));
    mesh.receiveShadow = true; // (thin plates: their shadows cost more draws than they show)
    group.add(mesh);
  });
  scene.add(group);
  return signs;
}

export { createTrafficSigns };
