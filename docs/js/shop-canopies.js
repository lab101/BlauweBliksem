import * as THREE from 'three/webgpu';
import { Fn, attribute, float, mix, step, texture, uv, vec2, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHOP_KINDS, kindOf } from './shop-kinds.js';
import { shopNightFactor } from './tsl-materials.js';

// Some shops have a big box over the sidewalk instead of an awning: lit signs on three sides in a cream frame, panels and
// lamps below, and cables up to the wall. x: out over the sidewalk, z: across the shop (-0.5..0.5, scaled)
const OUT = 2.25, LOW = -0.62, HIGH = 0.5, TIE = 2.1; // m
const SHARE = 0.8; // of the shops that have a sign for it
const CREAM = 0xe6dcc0, UNDER = 0xb9b19a, DARK = 0x3a3733, LAMP = 0xfff3d6;
const FRONT = [1072, 160], SIDE = 336, STRETCH = 1.25, FINE = 1.5; // px as they are drawn
const HAN = '"PingFang TC", "Hiragino Sans", "Noto Sans CJK TC", "Microsoft JhengHei", sans-serif';

// kind of shop: field, letters, accent, big words, small words, words on the ends
const SIGNS = [
  ['NOODLE KITCHEN', '#b3161b', '#ffd95a', '#ffffff', '金福麵館', 'GOLDEN FORTUNE NOODLE HOUSE', '金福', true],
  ['NOODLE KITCHEN', '#0f6b4f', '#ffffff', '#ffd23f', 'PHỞ SÔNG XANH', 'BÚN  ·  BÁNH MÌ  ·  CÀ PHÊ SỮA ĐÁ', 'PHỞ'],
  ['FISH MARKET', '#0c4f8f', '#ffffff', '#ffd23f', '海龍海鮮', 'SEA DRAGON SEAFOOD', '海鮮', true],
  ['BAKERY', '#f7c531', '#a3151a', '#5a2a10', '甜甜麵包店', 'SWEET SWEET BAKERY', '麵包', true],
  ['BAKERY', '#5b3216', '#ffe6b8', '#f2a541', 'MORNING CRUMB', 'BREAD  ·  CAKES  ·  COFFEE', 'BREAD'],
  ['SUSHI BAR', '#17181c', '#ffffff', '#e8412f', '小波寿司', 'LITTLE WAVE SUSHI', '寿司', true],
  ['NEIGHBORHOOD DELI', '#f2c21a', '#c4161c', '#173a6b', 'LUCKY PIGEON DELI', 'GROCERY  ·  HOT COFFEE  ·  ATM INSIDE', 'DELI'],
  ['BODEGA 24 HOURS', '#1b6a3c', '#ffe14a', '#ffffff', 'CORNER MOON MARKET', 'OPEN 24 HOURS  ·  FLOWERS  ·  SANDWICHES', '24 HRS'],
  ['PIZZA', '#c4161c', '#ffffff', '#ffe08a', "BIG NICO'S PIZZA", 'WHOLE PIES  ·  SLICES  ·  WE DELIVER', 'PIZZA'],
  ['TAQUERIA', '#12908a', '#ffe45c', '#ffffff', 'EL GALLO AZUL', 'TACOS  ·  BURRITOS  ·  AGUAS FRESCAS', 'TACOS'],
  ['BURGERS & SHAKES', '#e2461f', '#fff2c9', '#26211f', 'BUNS & THUNDER', 'BURGERS  ·  FRIES  ·  SHAKES', 'BURGERS'],
  ['All Night Diner', '#13335c', '#ff5a4a', '#e9eef2', 'NIGHT OWL DINER', 'BREAKFAST ALL DAY', 'DINER'],
  ['PHARMACY', '#f4f6f1', '#0e8a4a', '#d3202a', 'CROSSTOWN PHARMACY', 'PRESCRIPTIONS  ·  BEAUTY  ·  SNACKS', 'Rx'],
  ['LAUNDROMAT', '#2f86c9', '#ffffff', '#ffe14a', 'SOCK DROP LAUNDRY', 'WASH & FOLD  ·  SAME DAY', 'LAUNDRY'],
  ['99 CENT STORE', '#d9211d', '#ffee3a', '#ffffff', '99¢ WONDERLAND', 'TOYS  ·  GIFTS  ·  HOUSEWARES', '99¢'],
  ['Nail Salon', '#e9569a', '#ffffff', '#7d1650', 'PINKY PROMISE', 'NAILS  ·  SPA  ·  WALK-INS WELCOME', 'NAILS'],
  ['STARDUST THEATRE', '#fdf6dc', '#17181c', '#c4161c', 'HAMSTERS ON WHEELS', 'THE MUSICAL  ·  TONIGHT AT 8  ·  "I LAUGHED, I SQUEAKED"', 'TONIGHT', false, true],
  ['STARDUST THEATRE', '#5c0f1e', '#ffd95a', '#ffffff', 'THE LAST SUBWAY HOME', 'A LOVE STORY WITH DELAYS', 'NOW ON', false, true],
  ['STARDUST THEATRE', '#101a3c', '#ffffff', '#ffd23f', 'MOONLIGHT PIGEONS', 'WINNER OF NINE GOLDEN BREADCRUMBS', '8 PM', false, true],
  ['SHOW TICKETS', '#c8102e', '#ffffff', '#ffe08a', 'CURTAIN CALL TICKETS', 'SAME DAY SHOWS  ·  UP TO HALF PRICE', 'TICKETS', false, true],
  ['BIG APPLE GIFTS', '#1f49b0', '#ffffff', '#ffe14a', 'BIG APPLE GIFTS', 'T-SHIRTS  ·  MAGNETS  ·  LUGGAGE  ·  SNOW GLOBES', 'GIFTS'],
  ['SOUVENIR CITY', '#ffd21f', '#c4161c', '#17181c', 'SOUVENIR CITY', '3 T-SHIRTS FOR 10  ·  OPEN LATE', '3 FOR 10'],
  ['CANDY PALACE', '#ff4f9a', '#fff6c8', '#ffffff', 'CANDY PALACE', 'PICK & MIX  ·  FOUR FLOORS OF SUGAR', 'CANDY'],
  ['MEGA TOYS', '#1f8fd6', '#ffffff', '#ffe14a', 'MEGA TOYS', 'ROBOTS  ·  TEDDIES  ·  TRAINS', 'TOYS']
].map(([kind, field, ink, accent, big, small, end, han, sure]) => ({ kind, field, ink, accent, big, small, end, han, sure }));

const byKind = new Map();
SIGNS.forEach(({ kind }, i) => byKind.set(kind, [...(byKind.get(kind) ?? []), i]));

// The sign of a shop with such a box, or -1. shop: { namePick, seed }
function canopySign({ namePick, seed }) {
  const signs = byKind.get(SHOP_KINDS[kindOf(namePick)].name);
  return signs && (SIGNS[signs[0]].sure || (seed * 0.7549) % 1 < SHARE) ? signs[seed % signs.length] : -1;
}

function sheet() {
  const canvas = document.createElement('canvas'), [w, h] = FRONT, ctx = canvas.getContext('2d');
  canvas.width = (w + SIDE) * STRETCH * FINE;
  canvas.height = h * SIGNS.length * FINE;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  SIGNS.forEach(({ field, ink, accent, big, small, end, han }, i) => {
    ctx.save();
    ctx.scale(STRETCH * FINE, FINE);
    ctx.translate(0, i * h);
    ctx.fillStyle = field;
    ctx.fillRect(0, 0, w + SIDE, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, h - 12, w + SIDE, 5);
    ctx.fillRect(0, 7, w + SIDE, 5);
    const write = (words, x, y, size, most, font) => {
      ctx.font = `900 ${size}px ${font}`;
      ctx.fillText(words, x, y, most);
    };
    const latin = '"Arial Black", "Arial", sans-serif';
    ctx.fillStyle = ink;
    if (han) {
      write(big, 250, 82, 100, 440, HAN);
      ctx.fillStyle = accent;
      write(small, 772, 82, 44, 510, latin);
    } else {
      write(big, w / 2, 66, 78, w - 70, latin);
      ctx.fillStyle = accent;
      write(small, w / 2, 126, 29, w - 90, '"Arial", sans-serif');
    }
    ctx.fillStyle = ink;
    write(end, w + SIDE / 2, 82, han ? 100 : 70, SIDE - 40, han ? HAN : latin);
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  return map;
}

// face: 0 painted, 1 a sign, 2 a lamp
function canopyGeometry() {
  const parts = [], share = FRONT[0] / (FRONT[0] + SIDE);
  const add = (geometry, hex, face = 0) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, { count } = g.attributes.position, color = new THREE.Color(hex), colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('face', new THREE.BufferAttribute(new Float32Array(count).fill(face), 1));
    parts.push(g);
  };
  const box = (x0, x1, y0, y1, z0, z1, hex, face) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), hex, face);
  const mid = (LOW + HIGH) / 2, tall = HIGH - LOW;
  const sign = (w, from, till, place) => {
    const g = new THREE.PlaneGeometry(w, tall - 0.1), at = g.attributes.uv;
    for (let i = 0; i < at.count; i++) at.setX(i, from + at.getX(i) * (till - from));
    add(place(g), 0xffffff, 1);
  };
  sign(1, 0, share, (g) => g.rotateY(Math.PI / 2).translate(OUT - 0.03, mid, 0));
  sign(OUT, share, 1, (g) => g.translate(OUT / 2, mid, 0.492));
  sign(OUT, share, 1, (g) => g.rotateY(Math.PI).translate(OUT / 2, mid, -0.492));
  // The frame round the signs, a lid and panels below (z is stretched to the width of the shop, about seven times)
  for (const y of [LOW, HIGH - 0.07]) {
    box(OUT - 0.07, OUT + 0.02, y, y + 0.07, -0.5, 0.5, CREAM);
    for (const z of [-0.5, 0.49]) box(0, OUT + 0.02, y, y + 0.07, z, z + 0.01, CREAM);
  }
  for (const z of [-0.5, 0.49]) for (const x of [0, OUT - 0.07]) box(x, x + 0.08, LOW, HIGH, z, z + 0.01, CREAM);
  box(0, OUT - 0.04, HIGH - 0.05, HIGH - 0.02, -0.495, 0.495, DARK);
  for (let i = 0; i < 6; i++) box(0.02, OUT - 0.06, LOW + 0.02, LOW + 0.05, -0.49 + i * 0.98 / 6 + 0.0015, -0.49 + (i + 1) * 0.98 / 6 - 0.0015, i % 2 ? UNDER : 0xc4bca5);
  for (const x of [0.62, 1.55]) box(x, x + 0.1, LOW - 0.005, LOW + 0.02, -0.42, 0.42, LAMP, 2);
  // Cables
  for (const z of [-0.44, 0, 0.44]) {
    const long = Math.hypot(OUT - 0.2, TIE - HIGH), cable = new THREE.BoxGeometry(long, 0.022, 0.0032);
    add(cable.rotateZ(-Math.atan2(TIE - HIGH, OUT - 0.2)).translate((OUT - 0.2) / 2, (TIE + HIGH) / 2, z), DARK);
    box(0, 0.03, TIE - 0.09, TIE + 0.09, z - 0.01, z + 0.01, DARK);
  }
  return mergeGeometries(parts);
}

function canopyMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
  const face = attribute('face', 'float'), look = attribute('look', 'vec2'), signs = sheet(); // sign, open late
  const printed = step(0.5, face).mul(step(face, 1.5)), lamp = step(1.5, face);
  const picture = Fn(() => texture(signs, vec2(uv().x, float(SIGNS.length - 1).sub(look.x).add(uv().y).div(SIGNS.length))).rgb)().toVar();
  material.colorNode = mix(vertexColor().rgb, picture, printed);
  const night = shopNightFactor().mul(look.y);
  material.emissiveNode = picture.mul(printed).mul(night.mul(0.85).add(0.1)).add(vertexColor().rgb.mul(lamp).mul(night.mul(1.6).add(0.15)));
  return material;
}

// Streams with the awnings: begin(), add(record), end(). record: see building-details.js
function createShopCanopies(group, most) {
  const geometry = canopyGeometry(), looks = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('look', looks);
  const mesh = new THREE.InstancedMesh(geometry, canopyMaterial(), most), pose = new THREE.Object3D();
  mesh.name = 'ShopCanopies';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  let count = 0;
  return {
    begin() { count = 0; },
    add(a) {
      if (count >= most) return false;
      pose.position.set(a.x - Math.cos(a.ry) * a.w / 2, a.y, a.z + Math.sin(a.ry) * a.w / 2);
      pose.rotation.y = a.ry;
      pose.scale.set(1, 1, a.d);
      pose.updateMatrix();
      mesh.setMatrixAt(count, pose.matrix);
      looks.setXY(count++, a.canopy, a.lit ? 1 : 0);
      return true;
    },
    end() {
      mesh.count = count;
      for (const data of [mesh.instanceMatrix, looks]) {
        data.clearUpdateRanges();
        data.addUpdateRange(0, Math.max(1, count) * data.itemSize);
        data.needsUpdate = true;
      }
    }
  };
}

export { createShopCanopies, canopySign };
