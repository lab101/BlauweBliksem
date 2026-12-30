import * as THREE from 'three/webgpu';
import { packed, ball, can, pipe, turned } from './shop-goods.js';
import { COUNTER } from './shop-displays.js';

// The people in a shop: one behind the counter and customers who wander past the goods.
const PER_SHOP = 4;
const PART = { top: 0, legs: 1, hair: 2, skin: 3 }, LIMB = { none: 0, leftLeg: 1, rightLeg: 2, leftArm: 3, rightArm: 4 };
const TOPS = [0xb8322c, 0x2f5f9a, 0xe9e4d6, 0x3f7a52, 0xd99a2f, 0x6b4a7a, 0x2a2d33, 0x8fb8cc, 0xc76a8a], LEGS = [0x26303f, 0x3f5674, 0x2a2623, 0x6e6454, 0x4a4d52];
const HAIR = [0x1d1512, 0x4a2c18, 0x8a5a2c, 0xc9a35a, 0x6e6a66, 0x7a2f1a], SKIN = [0xf0c8a4, 0xd9a07a, 0xa86e4a, 0x7a4a30, 0x55321f];

// A low-poly body, 1.72 m tall, with its front to +z. In goodsColor: x the part, y the limb
function personShape() {
  const parts = [], tag = (list, part, limb) => list.forEach((p) => parts.push([p, part, limb]));
  tag([turned([[0.13, 0.84], [0.17, 0.92], [0.155, 1.1], [0.19, 1.34], [0.13, 1.44], [0.055, 1.49], [0, 1.49]], 0, 'weave', 10)], PART.top, LIMB.none);
  tag([can(0.055, 0.06, 0.1, 0, 1.46, 0, 0, 'plain', 7), ball(0.105, 0, 1.62, 0.01, 0, 'skin', [0.92, 1.18, 1]), ball(0.02, 0, 1.6, 0.115, 0, 'skin', [0.8, 1.3, 1], 5)], PART.skin, LIMB.none);
  tag([ball(0.115, 0, 1.655, -0.018, 0, 'fur', [0.98, 1.05, 1.02]), ball(0.02, 0.036, 1.635, 0.1, 0, 'plain', [0.7, 0.5, 0.5], 5), ball(0.02, -0.036, 1.635, 0.1, 0, 'plain', [0.7, 0.5, 0.5], 5)], PART.hair, LIMB.none);
  for (const [s, leg, arm] of [[1, LIMB.leftLeg, LIMB.leftArm], [-1, LIMB.rightLeg, LIMB.rightArm]]) {
    tag([pipe([[s * 0.085, 0.92, 0], [s * 0.09, 0.5, 0.01], [s * 0.09, 0.06, -0.01]], 0.073, 0, 'denim', 4)], PART.legs, leg);
    tag([ball(0.075, s * 0.09, 0.05, 0.05, 0, 'plain', [0.8, 0.65, 1.7], 7)], PART.legs, leg);
    tag([pipe([[s * 0.19, 1.38, 0], [s * 0.235, 1.18, -0.01], [s * 0.24, 0.98, 0.02]], 0.047, 0, 'weave', 4), ball(0.062, s * 0.19, 1.37, 0, 0, 'weave', [1, 1, 1], 6)], PART.top, arm);
    tag([ball(0.048, s * 0.242, 0.92, 0.03, 0, 'skin', [0.75, 1.25, 1], 6)], PART.skin, arm);
  }
  const { position, normal, uv, index } = packed(parts.map(([p]) => p));
  const color = new Uint8Array(position.length / 3 * 4);
  let at = 0;
  for (const [[shape], part, limb] of parts) for (let i = 0; i < shape.attributes.position.count; i++, at++) color.set([part * 60, limb * 50, 0, 0], at * 4);
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(position, 3));
  shape.setAttribute('goodsNormal', new THREE.BufferAttribute(normal, 3));
  shape.setAttribute('goodsColor', new THREE.BufferAttribute(color, 4, true));
  shape.setAttribute('goodsUv', new THREE.BufferAttribute(uv, 2));
  shape.setIndex(new THREE.BufferAttribute(index, 1));
  return shape;
}

const dice = (seed) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };

// Who is in a shop, from its seed. x along the window from the middle of the shop, z into it
function crowd(shop, middle, span) {
  const next = dice((shop.seed + 1) * 104729 + Math.abs(Math.round(shop.x * 31 + shop.z * 17))), pick = (list) => new THREE.Color(list[Math.floor(next() * list.length)]);
  const looks = () => ({ top: pick(TOPS), legs: pick(LEGS), hair: pick(HAIR), skin: pick(SKIN), size: 0.92 + next() * 0.13, step: next() * 9 });
  const count = 1 + Math.floor(next() * PER_SHOP), half = span / 2 - 0.4;
  return Array.from({ length: count }, (_, i) => i === 0
    ? { ...looks(), keeper: true, x: middle + 0.1, z: COUNTER + 0.5, goal: middle, wait: next() * 4, face: 0, turn: 0, stride: 0, middle, half: 0.65, next }
    : { ...looks(), keeper: false, x: middle + (next() * 2 - 1) * half, z: 1.42 + (i - 1) * 0.2, goal: 0, wait: next() * 5, face: next() < 0.5 ? 0 : Math.PI, turn: Math.PI, stride: 0, middle, half, next });
}

// They stand a while, looking at the window or at the counter, and stroll on. turn: 0 faces the street
function stroll(p, dt) {
  if (p.wait > 0) {
    p.wait -= dt;
    p.stride *= Math.exp(-dt * 8);
    if (p.wait <= 0) {
      p.goal = p.middle + (p.next() * 2 - 1) * p.half;
      p.face = p.keeper || p.next() < 0.4 ? 0 : Math.PI;
    }
  } else {
    const way = p.goal - p.x, move = Math.min(Math.abs(way), dt * 0.6);
    p.x += Math.sign(way) * move;
    p.step += dt * 5.2;
    p.stride += (1 - p.stride) * (1 - Math.exp(-dt * 6));
    if (Math.abs(way) < 0.02) p.wait = 3 + p.next() * 7;
  }
  // World +x of the shop is to the right seen from the street, so facing it is a quarter turn
  const aim = p.wait > 0 ? p.face : Math.sign(p.goal - p.x) * Math.PI / 2;
  let off = (aim - p.turn) % (Math.PI * 2);
  if (off > Math.PI) off -= Math.PI * 2; else if (off < -Math.PI) off += Math.PI * 2;
  p.turn += off * (1 - Math.exp(-dt * 5));
}

export { personShape, crowd, stroll, PER_SHOP };
