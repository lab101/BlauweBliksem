import * as THREE from 'three/webgpu';
import { texture, time, sin, uv, vec3, positionLocal, attribute, positionGeometry, mix, step } from 'three/tsl';
import { GATE, HALF_X, PLACE, STANDS, X, Z, around } from './stadium-layout.js';

// The boards around the floor: [text, background, letters]
const ADS = [
  ['MONSTER ARENA', '#0d2f7d', '#ffffff'], ['FRITUUR DE GOUDEN FRIET', '#ffc91f', '#a3180f'], ['HUDSON TIRE CO.', '#101216', '#ff8a1c'], ['BIG BOLT ENERGY', '#0a7d3b', '#f4ff5c'],
  ['MUD KINGS', '#6a3a14', '#ffe3b0'], ['TONY\'S TOWING', '#b3121d', '#ffffff'], ['CRUNCH! CEREAL', '#5a1fa0', '#ffd84a'], ['RIVERSIDE BRAKES', '#dfe6ee', '#12305f']
];
const FONT = 'Inter, Arial, sans-serif', BOARD = 9; // m

function drawn(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function lit(map, power) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.6 });
  material.colorNode = texture(map, uv()).rgb;
  material.emissiveNode = texture(map, uv()).rgb.mul(power);
  return material;
}

function adBoards(night) {
  const map = drawn(2048, 512, (ctx) => ADS.forEach(([text, back, ink], i) => {
    const x = (i % 2) * 1024, y = Math.floor(i / 2) * 128;
    ctx.fillStyle = back;
    ctx.fillRect(x, y, 1024, 128);
    ctx.fillStyle = ink;
    ctx.font = `italic 900 84px ${FONT}`;
    ctx.fillText(text, x + 512, y + 68, 940);
  }));
  const position = [], uvs = [], normal = [];
  let n = 0;
  for (const side of around(BOARD, 30)) for (let i = 0; i + 1 < side.length; i++) {
    const a = side[i], b = side[i + 1], ad = n++ % ADS.length, u = (ad % 2) / 2, v = 1 - Math.floor(ad / 2) / 4;
    if (Math.hypot(a.x - b.x, a.z - b.z) < 4) continue;
    const at = (p, y) => [p.x - p.nx * 0.14, y, p.z - p.nz * 0.14], corners = [[at(a, 0.45), u + 0.5, v - 0.25], [at(b, 0.45), u, v - 0.25], [at(b, 1.6), u, v], [at(a, 1.6), u + 0.5, v]];
    const nx = -(a.nx + b.nx) / 2, nz = -(a.nz + b.nz) / 2;
    for (const k of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[k][0]);
      uvs.push(corners[k][1], corners[k][2]);
      normal.push(nx, 0, nz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const material = lit(map, night.mul(0.5).add(0.03));
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(g, material);
}

function bolt(ctx, x, y, size) {
  ctx.beginPath();
  for (const [px, py] of [[2.2, -10.2], [-7.4, 1.4], [-1.4, 1.4], [-3.2, 10.2], [7.4, -2.4], [0.8, -2.4]]) ctx.lineTo(x + px * size / 20, y + py * size / 20);
  ctx.closePath();
  ctx.fill();
}

// The name over the gates
function nameSigns(night) {
  const map = drawn(2048, 512, (ctx) => {
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, 2048, 512);
    ctx.fillStyle = '#3aa0ff';
    bolt(ctx, 190, 256, 400);
    bolt(ctx, 1858, 256, 400);
    const [first, ...rest] = PLACE.name.toUpperCase().split(' ');
    ctx.font = `italic 900 270px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(first, 1024, 170, 1300);
    ctx.fillStyle = '#ffb21a';
    ctx.font = `italic 900 210px ${FONT}`;
    ctx.fillText(rest.join(' '), 1024, 382, 1300);
  });
  const material = lit(map, night.mul(1.1).add(0.22)), group = new THREE.Group();
  for (const end of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(GATE * 2 - 0.6, 4.4), material);
    sign.position.set(X + end * (HALF_X + STANDS + 1.54), 11, Z);
    sign.rotation.y = end * Math.PI / 2;
    group.add(sign);
  }
  return group;
}

// The screens over the gates on the inside, with the last and the best jump
class ScoreScreen {
  constructor(night) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 320;
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.group = new THREE.Group();
    const material = lit(this.map, night.mul(0.6).add(0.55));
    for (const end of [-1, 1]) {
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(GATE * 2 + 1, 5.9), material);
      screen.position.set(X + end * (HALF_X + 0.25), 10.8, Z);
      screen.rotation.y = -end * Math.PI / 2;
      this.group.add(screen);
    }
    this.show(0, 0);
  }

  show(last, best) {
    const ctx = this.canvas.getContext('2d');
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, 1024, 320);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [x, title, value, ink] of [[262, 'JUMP', last, '#ffffff'], [762, 'BEST', best, '#ffb21a']]) {
      ctx.fillStyle = '#4db2ff';
      ctx.font = `800 58px ${FONT}`;
      ctx.fillText(title, x, 52);
      ctx.fillStyle = ink;
      ctx.font = `italic 900 190px ${FONT}`;
      ctx.fillText(value ? `${value} m` : '– m', x, 192, 470);
    }
    ctx.fillStyle = '#1d2636';
    ctx.fillRect(510, 30, 4, 260);
    this.map.needsUpdate = true;
  }
}

function flagMesh(places) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide }), hue = attribute('hue', 'float'), p = positionGeometry;
  const wave = sin(time.mul(5).sub(p.x.mul(2.6)).add(hue.mul(2.1))).mul(p.x.mul(0.14));
  material.positionNode = positionLocal.add(vec3(0, wave.mul(0.35), wave));
  material.colorNode = mix(vec3(0.01, 0.1, 0.6), vec3(0.85, 0.87, 0.9), step(0.5, hue));
  const g = new THREE.PlaneGeometry(2.6, 1.5, 8, 1).translate(1.3, 0, 0);
  g.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array(places.map((q) => q[3])), 1));
  const mesh = new THREE.InstancedMesh(g, material, places.length), pose = new THREE.Object3D();
  places.forEach(([x, y, z], i) => {
    pose.position.set(x, y, z);
    pose.rotation.y = 0.5 + Math.sin(i * 3.1) * 0.12;
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  });
  return mesh;
}

export { ScoreScreen, adBoards, flagMesh, nameSigns };
