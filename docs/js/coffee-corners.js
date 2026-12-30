import * as THREE from 'three/webgpu';
import { attribute, float, texture, uv, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, blob, paint } from './motorcycle-model.js';
import { shopShape } from './shop-shapes.js';
import { HATCH } from './shop-scene-sites.js';

// A coffee window in the front of a shop on a corner: a bar with someone behind it, under an overhang with the name on it
const WIDE = 3.1, DEEP = 0.98, HIGH = 2.42, OVER = 2.35; // m; how far the overhang reaches from the wall
const POOL = 4, VIEW = 280;
const SHOPS = [
  { name: 'CORNER CUP', small: 'COFFEE TO GO', paint: 0x1f4f46, trim: 0xe9d6ad, sign: '#1f4f46', ink: '#f6e7c4' },
  { name: 'LITTLE BEAN', small: 'ESPRESSO  ·  ICED COFFEE', paint: 0x5a2a1c, trim: 0xf0c98a, sign: '#5a2a1c', ink: '#ffe3b0' },
  { name: 'BREW & GO', small: 'HOT COFFEE  ·  BAGELS', paint: 0xd8a21e, trim: 0x2a211b, sign: '#f2bd2c', ink: '#2a1a10' },
  { name: 'NIGHT SHIFT', small: 'COFFEE ALL NIGHT', paint: 0x24304a, trim: 0xd97b4a, sign: '#1b2438', ink: '#ffb27a' }
];

// Its back to the wall at z = 0, on the ground at y = 0
function stall({ paint: hex, trim }) {
  const box = (w, h, d, x, y, z, color, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color, glow);
  const can = (r, h, x, y, z, color, low = r) => paint(new THREE.CylinderGeometry(r, low, h, 16).translate(x, y + h / 2, z), color);
  const W = WIDE / 2, parts = [
    // The room: back wall, sides, ceiling, floor
    box(WIDE, HIGH, 0.03, 0, 0, 0.02, 0xc98f58, 0.22), ...[-1, 1].map((s) => box(0.08, HIGH, DEEP, s * (W - 0.04), 0, DEEP / 2, hex)), box(WIDE, 0.05, DEEP, 0, HIGH - 0.05, DEEP / 2, 0xf3e6cc, 0.35), box(WIDE, 0.06, DEEP, 0, 0, DEEP / 2, 0x4a3524),
    // The front below the window, with panels, and the bar
    box(WIDE, 1.0, 0.07, 0, 0, DEEP - 0.05, hex), ...[-1.15, -0.38, 0.38, 1.15].map((x) => box(0.62, 0.66, 0.02, x, 0.18, DEEP - 0.01, trim)), ...[-1.15, -0.38, 0.38, 1.15].map((x) => box(0.54, 0.58, 0.025, x, 0.22, DEEP - 0.008, hex)),
    box(WIDE + 0.06, 0.05, 0.46, 0, 1.0, DEEP + 0.02, 0x8a5a32), box(WIDE, 0.1, 0.1, 0, 0, DEEP, 0x26282c),
    // The frame above it
    box(WIDE, 0.22, 0.09, 0, HIGH - 0.22, DEEP - 0.045, hex), ...[-1, 1].map((s) => box(0.1, HIGH - 1, 0.1, s * (W - 0.05), 1, DEEP - 0.04, trim)),
    // Shelves with cups, tins and bags; the menu
    ...[1.45, 1.82].flatMap((y, line) => [box(1.35, 0.03, 0.2, -0.75, y, 0.13, 0x6b4224), ...Array.from({ length: 9 }, (_, i) => (i + line) % 3 ? can(0.045, 0.12, -1.33 + i * 0.145, y + 0.03, 0.13, [0xf4efe2, 0xb3402a, 0xe9d3a4][i % 3], 0.034) : box(0.11, 0.2, 0.07, -1.33 + i * 0.145, y + 0.03, 0.13, line ? 0x2b1a12 : 0x8a5a32))]),
    box(1.25, 0.72, 0.03, 0.72, 1.5, 0.05, 0x17181b), ...[0, 1, 2, 3, 4].flatMap((i) => [box(0.6 - (i % 3) * 0.09, 0.035, 0.01, 0.45 - (i % 3) * 0.045, 2.06 - i * 0.115, 0.07, 0xf6ead0, 0.5), box(0.13, 0.035, 0.01, 1.2, 2.06 - i * 0.115, 0.07, 0xffc94a, 0.5)]),
    // The espresso machine, a grinder, stacks of cups, pastries under glass
    box(0.62, 0.34, 0.34, -1.05, 1.05, 0.78, 0xc9ced2), box(0.66, 0.05, 0.38, -1.05, 1.39, 0.78, 0x8b9196), box(0.5, 0.16, 0.02, -1.05, 1.16, 0.6, 0x26282c), ...[-1.2, -0.9].map((x) => can(0.03, 0.1, x, 1.13, 0.58, 0x26282c)), ...[-1.22, -1.1, -0.98, -0.86].map((x) => can(0.04, 0.1, x, 1.44, 0.78, 0xf4efe2, 0.03)),
    can(0.08, 0.2, -0.6, 1.25, 0.8, 0x4a2a16, 0.05), box(0.14, 0.22, 0.14, -0.6, 1.05, 0.8, 0x26282c), ...[0, 1, 2].map((i) => can(0.045, 0.24 + i * 0.05, 1.25 + (i % 2) * 0.11, 1.05, 0.72 + i * 0.09, i % 2 ? 0xb98d5e : 0xf4efe2, 0.034)),
    box(0.5, 0.02, 0.26, 0.85, 1.06, 1.02, 0xe9d3a4), ...[0, 1, 2, 3].map((i) => blob(0.05, [1.3, 0.7, 1], [0.68 + i * 0.115, 1.11, 1.02], i % 2 ? 0xc07a2c : 0xd99a4a)), box(0.13, 0.16, 0.1, 0.32, 1.05, 1.02, 0x2f6f7a),
    // The overhang, its posts to the wall and lamps
    box(WIDE + 0.5, 0.13, OVER, 0, HIGH + 0.04, OVER / 2, trim), box(WIDE + 0.4, 0.02, OVER - 0.1, 0, HIGH + 0.02, OVER / 2, 0xf6ecd6, 0.12), ...[-1.2, 0, 1.2].flatMap((x) => [bar([x, HIGH, 1.72], [x, HIGH - 0.17, 1.72], 0.006, 0x17181b), paint(new THREE.CylinderGeometry(0.03, 0.12, 0.1, 16, 1, true).translate(x, HIGH - 0.19, 1.72), hex), blob(0.05, [1, 1, 1], [x, HIGH - 0.24, 1.72], 0xffe2a8, 2.2)]),
    ...[-1.55, 1.55].map((x) => bar([x, HIGH + 1.15, 0.04], [x, HIGH + 0.16, OVER - 0.25], 0.014, 0x26282c)),
    box(WIDE + 0.1, 0.62, 0.09, 0, HIGH + 0.2, OVER - 0.1, hex), ...[-0.6, 0.6].map((x) => bar([x * 2, HIGH + 0.17, OVER - 0.7], [x * 2, HIGH + 0.7, OVER - 0.16], 0.014, 0x26282c)),
    // Two little shelves to lean on, at the sides
    ...[-1, 1].map((s) => box(0.34, 0.04, 0.4, s * (W + 0.19), 1.06, 0.62, 0x8a5a32))
  ];
  const cup = shopShape('cup').clone().scale(0.42, 0.42, 0.42).translate(W - 0.1, HIGH + 1.12, OVER - 0.1);
  for (const name of Object.keys(cup.attributes)) if (!parts[0].attributes[name]) cup.deleteAttribute(name);
  return mergeGeometries([...parts, cup]);
}

function board({ name, small, sign, ink }) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  canvas.width = 1536;
  canvas.height = 288;
  c.fillStyle = sign;
  c.fillRect(0, 0, 1536, 288);
  c.strokeStyle = c.fillStyle = ink;
  c.lineWidth = 6;
  c.strokeRect(18, 18, 1500, 252);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 150px "Arial Rounded MT Bold", "Arial Black", sans-serif';
  c.fillText(name, 768, 118, 1380);
  c.font = '700 52px "Arial", sans-serif';
  c.fillText(small, 768, 224, 1300);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  return map;
}

// sites: those of shop-scene-sites.js where they sell coffee. night: 0..1
function createCoffeeCorners({ scene, sites, height, addCollider, night = float(0) }) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
  material.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float')).mul(night.mul(1.4).add(0.6));
  const pool = SHOPS.map((look) => {
    const group = new THREE.Group(), printed = texture(board(look), uv()), body = new THREE.Mesh(stall(look), material);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, 0.56), new THREE.MeshStandardNodeMaterial({ roughness: 0.6, colorNode: printed.rgb, emissiveNode: printed.rgb.mul(night.mul(0.75).add(0.06)) }));
    front.position.set(0, HIGH + 0.51, OVER - 0.05);
    body.castShadow = body.receiveShadow = front.receiveShadow = true;
    group.name = 'CoffeeCorner';
    group.add(body, front);
    scene.add(group);
    return group;
  });
  const stands = sites.map((site, i) => {
    const { x, z } = site.at(HATCH, 0), y = height(site.x + site.door.nx, site.z + site.door.nz), s = Math.sin(site.out), c = Math.cos(site.out);
    const cx = x + s * DEEP / 2, cz = z + c * DEEP / 2, hx = WIDE / 2, hz = DEEP / 2, ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
    addCollider({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: 0, maxY: y + HIGH, obb: { cx, cz, hx, hz, cs: c, sn: s } });
    return { x, y, z, yaw: site.out, look: i % POOL };
  });
  let warmup = 3, wait = 0;
  return {
    stands,
    update(dt, x, z) {
      if ((wait -= dt) > 0 && !warmup) return;
      wait = 0.4;
      if (warmup) warmup--;
      pool.forEach((group, look) => {
        let best = null, near = VIEW;
        for (const stand of stands) {
          if (stand.look !== look) continue;
          const far = Math.hypot(stand.x - x, stand.z - z);
          if (far < near) { near = far; best = stand; }
        }
        group.visible = Boolean(best) || warmup > 0;
        if (!best || group.userData.stand === best) return;
        group.userData.stand = best;
        group.position.set(best.x, best.y, best.z);
        group.rotation.y = best.yaw;
        group.updateMatrixWorld(true);
      });
    }
  };
}

export { createCoffeeCorners };
