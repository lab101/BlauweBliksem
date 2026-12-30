import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, float, fract, mix, normalWorldGeometry, positionGeometry, positionWorld, smoothstep, step, texture, uv, varying, vec2, vec3 } from 'three/tsl';
import { artOf, brandMap } from './brand-art.js';
import { LAMP, part } from './fleet-shapes.js';
import { tableNoise } from './tsl-materials.js';

const SHEETING = 11, CONCRETE = 12, TARMAC = 13, SHUTTER = 14; // more kinds of surface, next to those of LAMP
const STEEL = 0x8d9498, DARK = 0x2a2d31;
const BOARD = [13, 6.5], LEAN = 0.6; // the pair of boards on a roof: size and how far each turns away from the street

// Paint, ribbed sheeting, concrete, tarmac and the printed boards, which light up at night
let paint = null;
function brandMaterial(night) {
  if (paint) return paint;
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.FrontSide }), map = brandMap();
  const at = uv(), code = at.x.negate().sub(1), is = (k) => step(abs(code.sub(k)), 0.25), printed = step(-0.5, at.x), own = varying(attribute('tint', 'vec3')), p = positionWorld;
  const side = p.x.mul(abs(normalWorldGeometry.z)).add(p.z.mul(abs(normalWorldGeometry.x))), seen = texture(map, at);
  const wave = abs(fract(side.mul(2.6)).sub(0.5)).mul(2), slats = abs(fract(positionGeometry.y.mul(8)).sub(0.5)).mul(2);
  material.colorNode = Fn(() => {
    const blot = tableNoise(p.xz.add(p.y).mul(0.42)), fine = tableNoise(vec2(side, p.y).mul(3.1)), ground = tableNoise(p.xz.mul(1.9)), grain = tableNoise(p.xz.mul(8));
    const runs = smoothstep(0.52, 0.85, tableNoise(vec2(side.mul(2.3), p.y.mul(0.16))).y).mul(0.24), foot = smoothstep(1.7, 0.2, p.y).mul(fine.x.mul(0.4).add(0.12));
    const wall = own.mul(mix(1, smoothstep(0, 0.5, wave).mul(0.3).add(0.72), is(SHEETING))).mul(mix(1, slats.mul(0.35).add(0.68), is(SHUTTER))).mul(blot.x.mul(0.16).add(0.9)).mul(runs.add(foot).oneMinus());
    const oil = smoothstep(0.62, 0.82, blot.z.mul(0.7).add(ground.y.mul(0.3))), floor = own.mul(ground.x.mul(0.3).add(grain.x.mul(0.25)).add(0.72)).mul(oil.mul(0.5).oneMinus());
    const plain = mix(wall, floor, is(CONCRETE).add(is(TARMAC)).min(1));
    return mix(plain, seen.rgb.mul(runs.mul(0.5).oneMinus()), printed);
  })();
  material.emissiveNode = seen.rgb.mul(printed).mul(night.mul(0.85)).add(vec3(1, 0.93, 0.8).mul(is(LAMP.strip)).mul(night.mul(1.6).add(0.9)));
  material.roughnessNode = mix(mix(float(0.72), 0.95, is(CONCRETE).add(is(TARMAC)).min(1)), 0.3, is(LAMP.gloss).add(is(LAMP.chrome)).add(is(LAMP.glass)).min(1));
  material.metalnessNode = is(LAMP.chrome).mul(0.7);
  return paint = material;
}

function board(firm, x, y, z, turn) {
  const [w, h] = BOARD, frame = 0.22, place = (g) => g.rotateY(turn).translate(x, y, z), slab = (bx, by, bz, bw, bh, bd, tint, kind) => part(place(new THREE.BoxGeometry(bw, bh, bd).translate(bx, by, bz)), tint, kind);
  const parts = [part(place(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0.13)), 0xffffff, LAMP.none, artOf(firm)), slab(0, h / 2, 0, w, h, 0.2, 0x565b5f)];
  for (const s of [-1, 1]) parts.push(slab(s * (w + frame) / 2, h / 2, 0, frame, h + frame * 2, 0.36, DARK), slab(0, h / 2 + s * (h + frame) / 2, 0, w, frame, 0.36, DARK));
  for (const u of [-w * 0.36, 0, w * 0.36]) {
    parts.push(slab(u, h / 2 - 0.9, -0.3, 0.2, h + 1.8, 0.2, STEEL));
    parts.push(part(place(new THREE.CylinderGeometry(0.07, 0.07, 6.4, 8).rotateX(0.5).translate(u, 1.8, -1.9)), STEEL));
  }
  for (const u of [-0.36, -0.12, 0.12, 0.36]) parts.push(slab(u * w, h + 0.55, 0.75, 0.06, 0.06, 1.2, DARK), slab(u * w, h + 0.5, 1.4, 1.1, 0.1, 0.24, 0xffffff, LAMP.strip), slab(u * w, h + 0.58, 1.4, 1.2, 0.08, 0.32, DARK));
  return parts;
}

// Two boards side by side on steel legs, y: their lower edge
const boards = (firm, y, z) => [...board(firm, 5.7, y, z, LEAN), ...board(firm, -5.7, y, z, -LEAN)];

export { CONCRETE, DARK, SHEETING, SHUTTER, STEEL, TARMAC, boards, brandMaterial };
