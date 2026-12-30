import * as THREE from 'three/webgpu';
import { Fn, attribute, fract, mix, smoothstep, texture, time, uv, varying, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR, GATE, HALF_X, LOW_ROWS, PLACE, STANDS, X, Z, around, dirt, seatRows } from './stadium-layout.js';
import { sweep } from './stadium-stands.js';

const PINK = 0xff1f8f, CYAN = 0x12d9ff, VIOLET = 0x8b3dff, LIME = 0x7dff2a, ORANGE = 0xff7a12;
const LINE = 0.2, CHASE = 34; // m: how thick a line is, and from one running light to the next

// Neon tubes: `color` and `place` (x: how far along, z: 1 when light runs through it)
function tubeMaterial(night) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide });
  const place = varying(attribute('place', 'vec3')), wave = fract(place.x.div(CHASE).sub(time.mul(0.55)));
  const run = mix(1, smoothstep(0, 0.5, wave).mul(smoothstep(1, 0.9, wave)).mul(1.7).add(0.35), place.z);
  material.colorNode = vertexColor().rgb.mul(0.25);
  material.emissiveNode = Fn(() => {
    const hue = vertexColor().rgb;
    return mix(hue, vec3(1), 0.05).mul(run).mul(night.mul(0.35).add(1.5));
  })();
  return material;
}

function strip(geometry, hex, along = null, runs = 0) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry, { position } = flat.attributes, n = position.count, tint = new THREE.Color(hex), color = new Float32Array(n * 3), place = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    tint.toArray(color, i * 3);
    place[i * 3] = along ? along(position.getX(i), position.getY(i), position.getZ(i)) : 0;
    place[i * 3 + 2] = runs;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', position);
  g.setAttribute('normal', flat.attributes.normal);
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('place', new THREE.BufferAttribute(place, 3));
  return g;
}

const beam = (w, h, d, x, y, z, hex, along, runs) => strip(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, along, runs);

// Lines all the way round
function rings(sides) {
  const upper = seatRows[LOW_ROWS], list = [
    [-0.17, 1.72, PINK, 1], [upper.out - 0.46, upper.y - 0.34, CYAN, 1], [9.42, 17.44, VIOLET, 1], [9.42, 17.74, PINK, 0],
    [STANDS + 0.03, 4.72, CYAN, 1], [STANDS - 0.47, seatRows.at(-1).y - 0.4, PINK, 1]
  ];
  return list.flatMap(([d, y, hex, runs]) => sides.map((side) => {
    const g = sweep(side, [[d, y], [d, y + LINE, hex, 1]]);
    const { place } = g.attributes;
    for (let i = 0; i < place.count; i++) place.setZ(i, runs);
    g.deleteAttribute('glow');
    return g;
  }));
}

// Arches in the way in, one after another, and lines along its walls
function tunnels() {
  const parts = [], hues = [PINK, VIOLET, CYAN, LIME, ORANGE];
  for (const end of [-1, 1]) {
    const x = (d) => X + end * (HALF_X + d);
    for (let i = 0; i < 6; i++) {
      const d = 2.6 + i * 4, hex = hues[i % hues.length], along = () => i * 5;
      for (const s of [-1, 1]) parts.push(beam(0.22, 7.3, 0.14, x(d), 4.0, Z + s * (GATE - 0.1), hex, along, 1));
      parts.push(beam(0.22, 0.14, GATE * 2, x(d), 7.7, Z, hex, along, 1));
    }
    // Round the mouth on the inside, and the towers outside
    for (const s of [-1, 1]) {
      parts.push(beam(0.16, 7.4, 0.16, x(0.22), 4, Z + s * (GATE - 0.1), PINK), beam(0.14, 14, 0.14, x(STANDS + 1.9), 9.2, Z + s * (GATE + 0.35), PINK), beam(0.14, 14, 0.14, x(STANDS + 1.9), 9.2, Z + s * (GATE + 2.9), CYAN));
    }
    for (const y of [7.62, 13.98]) parts.push(beam(0.16, 0.16, GATE * 2 + 2.6, x(0.22), y, Z, CYAN));
  }
  return parts;
}

// Along the edges and the lips of the ramps
function ramps() {
  const parts = [];
  PLACE.jumps.forEach(([jx, jz, turned, , ramp, gap, half], n) => {
    const hex = [LIME, ORANGE, PINK, CYAN, VIOLET][n], position = [], place = [], point = (a, b, lift = 0.07) => {
      const u = jx + (turned ? b : a), v = jz + (turned ? a : b);
      return [X + u, FLOOR + dirt(u, v) + lift, Z + v];
    };
    const quad = (a, b, c, d, s0, s1) => {
      position.push(...a, ...b, ...c, ...a, ...c, ...d);
      place.push(s0, 0, 1, s0, 0, 1, s1, 0, 1, s0, 0, 1, s1, 0, 1, s1, 0, 1);
    };
    for (const end of [-1, 1]) {
      const from = gap / 2 + 0.15, cells = Math.ceil(ramp * 2);
      for (const side of [-1, 1]) for (let i = 0; i < cells; i++) {
        const a = from + i * (ramp - 0.15) / cells, b = a + (ramp - 0.15) / cells, v = side * (half - 0.3);
        quad(point(end * a, v), point(end * a, v + 0.24), point(end * b, v + 0.24), point(end * b, v), (ramp - i * ramp / cells) * 2, (ramp - (i + 1) * ramp / cells) * 2);
      }
      for (let i = 0; i < 14; i++) {
        const a = -half + 0.3 + i * (half * 2 - 0.6) / 14, b = a + (half * 2 - 0.6) / 14;
        quad(point(end * from, a), point(end * from, b), point(end * (from + 0.24), b), point(end * (from + 0.24), a), ramp * 2, ramp * 2);
      }
    }
    const g = new THREE.BufferGeometry(), count = position.length / 3, tint = new THREE.Color(hex), color = new Float32Array(count * 3), normal = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { tint.toArray(color, i * 3); normal[i * 3 + 1] = 1; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setAttribute('place', new THREE.Float32BufferAttribute(place, 3));
    parts.push(g);
  });
  return parts;
}

const SIGN = [768, 384];
const PICTURES = [
  // A monster truck
  (line) => {
    line('#ff2d95', [[70, 205], [70, 150], [230, 150], [275, 80], [420, 80], [470, 150], [640, 165], [660, 205], [590, 205]]);
    line('#ff2d95', [[270, 205], [480, 205]]);
    line('#19dcff', [[290, 145], [315, 98], [400, 98], [430, 145], [290, 145]]);
    for (const x of [175, 545]) { line('#ffe14a', 82, x, 262); line('#19dcff', 34, x, 262); }
  },
  // A flash of lightning
  (line) => {
    line('#19dcff', [[440, 22], [235, 215], [355, 215], [300, 362], [530, 158], [405, 158], [440, 22]]);
    line('#ff2d95', [[150, 90], [60, 90]]);
    line('#ff2d95', [[160, 190], [30, 190]]);
    line('#ff2d95', [[200, 290], [80, 290]]);
    line('#ffe14a', [[610, 90], [700, 90]]);
    line('#ffe14a', [[600, 190], [735, 190]]);
    line('#ffe14a', [[560, 290], [690, 290]]);
  },
  (line, words) => { words('#7dff2a', 'JUMP', 384, 130, 170); words('#ff2d95', 'HIGHER', 384, 285, 150); },
  (line, words) => { words('#ffe14a', 'CRUSH', 384, 130, 170); words('#19dcff', 'HOUR', 384, 285, 160); }
];

function signMap() {
  const canvas = document.createElement('canvas'), [w, h] = SIGN;
  canvas.width = w * 2;
  canvas.height = h * 2;
  const c = canvas.getContext('2d');
  c.lineCap = c.lineJoin = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  // Wide and dim, then narrow and bright, then the white heart
  const glow = [[34, 0.12], [20, 0.25], [11, 1], [4, 0.9]];
  PICTURES.forEach((draw, i) => {
    c.save();
    c.translate((i % 2) * w, Math.floor(i / 2) * h);
    draw((hex, points, x, y) => glow.forEach(([width, alpha], k) => {
      c.globalAlpha = alpha;
      c.strokeStyle = k === 3 ? '#ffffff' : hex;
      c.lineWidth = width;
      c.beginPath();
      if (typeof points === 'number') c.arc(x, y, points, 0, Math.PI * 2);
      else points.forEach(([px, py]) => c.lineTo(px, py));
      c.stroke();
    }), (hex, text, x, y, size) => glow.forEach(([width, alpha], k) => {
      c.globalAlpha = alpha;
      c.strokeStyle = k === 3 ? '#ffffff' : hex;
      c.lineWidth = width;
      c.font = `italic 900 ${size}px Inter, Arial, sans-serif`;
      c.strokeText(text, x, y, w - 60);
    }));
    c.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Pictures that hang from the roof in the four corners
function pictures(night) {
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const seen = texture(signMap(), uv());
  material.colorNode = seen.rgb.mul(seen.a).mul(night.mul(0.1).add(1.3));
  const parts = [[1, -1], [-1, -1], [-1, 1], [1, 1]].map(([a, b], i) => {
    const g = new THREE.PlaneGeometry(17, 8.5), at = g.attributes.uv, turn = Math.atan2(-a, -b);
    for (let k = 0; k < at.count; k++) at.setXY(k, (i % 2 + at.getX(k)) / 2, 1 - (Math.floor(i / 2) + 1 - at.getY(k)) / 2);
    return g.rotateX(0.12).rotateY(turn).translate(X + a * (HALF_X - 9.96 + 6.5), 12.9, Z + b * (HALF_X - 9.96 - 22 + 6.5));
  });
  return new THREE.Mesh(mergeGeometries(parts), material);
}

function createNeon(night) {
  const group = new THREE.Group(), tubes = new THREE.Mesh(mergeGeometries([...rings(around()), ...tunnels(), ...ramps()]), tubeMaterial(night));
  group.add(tubes, pictures(night));
  // Their light on the dirt
  const lamps = [[-1, -1, PINK], [1, -1, CYAN], [-1, 1, VIOLET], [1, 1, PINK]].map(([a, b, hex]) => {
    const lamp = new THREE.PointLight(hex, 0, 75, 1.3);
    lamp.position.set(X + a * 62, 9, Z + b * 46);
    group.add(lamp);
    return lamp;
  });
  return { group, lamps };
}

export { createNeon };
