import * as THREE from 'three/webgpu';
import { abs, clamp, cos, float, floor, fract, log2, max, mix, sign, sin, smoothstep, step, texture, vec2 } from 'three/tsl';
import { BODY, GLASS, FIRMS, W, H } from './sticker-art.js';

const COLUMNS = 8, ROWS = 6, SHARP = 1.5; // pixels per unit of the drawings
const DRAWINGS = [...BODY, ...GLASS, ...FIRMS];
const SETS = { body: [0, BODY.length], glass: [BODY.length, GLASS.length], firm: [BODY.length + GLASS.length, FIRMS.length] };

let atlas = null;
function stickerAtlas() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = W * COLUMNS * SHARP;
  canvas.height = H * ROWS * SHARP;
  const c = canvas.getContext('2d'), sheet = document.createElement('canvas');
  sheet.width = W * SHARP;
  sheet.height = H * SHARP;
  DRAWINGS.forEach((draw, i) => {
    const own = sheet.getContext('2d');
    own.reset();
    own.scale(SHARP, SHARP);
    own.textAlign = 'center';
    own.textBaseline = 'middle';
    draw(own);
    c.drawImage(sheet, (i % COLUMNS) * sheet.width, Math.floor(i / COLUMNS) * sheet.height);
  });
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  return atlas;
}

/**
 * The sticker at a place on a car, as colour and cover (vec4). p, n: place and normal on the car; w: size of a pixel
 * (m); seed: 0..1, the car's own. spots: the places for one, { on: 'back' or 'side', at: [x or z, y, half width, half
 * height], share: of the cars that have it, set: 'body', 'glass' or 'firm', tilt }. They may not overlap.
 */
function stickers({ p, n, w, seed, spots }) {
  const roll = (k) => fract(seed.mul(k).add(k * 0.37));
  const right = step(0, n.x), base = roll(7.13);
  let at = vec2(-1), half = float(1), which = float(0), there = float(0);
  spots.forEach(({ on, at: [along, up, wide, high], share = 0.4, set = 'body', tilt = 0 }, i) => {
    const back = on === 'back', facing = back ? step(n.z, -0.2) : step(0.5, abs(n.x));
    const a = back ? p.x.sub(along).negate() : p.z.sub(along).mul(sign(n.x)).negate(), b = p.y.sub(up);
    // Every one a bit askew, some more than others
    const turn = roll(3.3 + i * 1.7).sub(0.5).mul(0.16).add(tilt), cs = cos(turn), sn = sin(turn);
    const u = a.mul(cs).add(b.mul(sn)).div(2 * wide).add(0.5), v = b.mul(cs).sub(a.mul(sn)).div(2 * high).add(0.5);
    const inside = facing.mul(step(abs(u.sub(0.5)), 0.5)).mul(step(abs(v.sub(0.5)), 0.5));
    // Neighbours and the two sides of a car never get the same one
    const [first, many] = SETS[set], pick = floor(base.mul(many)).add(i * 7).add(back ? 0 : right.mul(3)).mod(many).add(first);
    at = mix(at, vec2(u, v), inside);
    half = mix(half, float(wide), inside);
    which = mix(which, pick, inside);
    there = mix(there, step(fract(roll(5.37 + i * 2.31).add(back ? 0 : right.mul(0.43))), share), inside);
  });
  const cell = clamp(at, 0.01, 0.99);
  const place = vec2(which.mod(COLUMNS).add(cell.x).div(COLUMNS), float(ROWS - 1).sub(floor(which.div(COLUMNS))).add(cell.y).div(ROWS));
  const lod = log2(max(w.mul(W * SHARP / 2).div(half).mul(0.75), 1));
  const seen = texture(stickerAtlas(), place).level(lod.min(5));
  return { color: seen.rgb.div(max(seen.a, 0.02)), cover: seen.a.mul(there).mul(smoothstep(6.5, 5, lod)) };
}

export { stickers };
