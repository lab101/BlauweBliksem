import * as THREE from 'three/webgpu';
import { Fn, attribute, color, cos, dot, float, fract, ivec2, length, max, min, mix, positionWorld, sin, smoothstep, specularColor, specularColorBlended, specularF90, step, texture, textureLoad, time, transformNormalToView, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { NONE, PIXEL, SIZE } from './lawn-map.js';
import { mulberry32 } from './random.js';
import { tableNoise } from './tsl-materials.js';

const TURF = 2.6; // m: the piece of turf that is drawn once
const DENSE = 7.5; // m within which every blade stands

const lawn = {
  eye: uniform(new THREE.Vector3(0, 1e5, 0)), corner: uniform(new THREE.Vector2()), reach: uniform(0), many: uniform(0),
  car: uniform(new THREE.Vector4(0, 0, 0, 1)), size: uniform(new THREE.Vector3()) // where the car is, and half its width and length, and its height
};
const map = (data, format, type) => {
  const image = new THREE.DataTexture(data, SIZE, SIZE, format, type);
  image.needsUpdate = true;
  return image;
};
const heights = map(new Float32Array(SIZE * SIZE).fill(NONE), THREE.RedFormat, THREE.FloatType), trodden = map(new Uint8Array(SIZE * SIZE), THREE.RedFormat, THREE.UnsignedByteType);

const pixelOf = (xz) => ivec2(xz.sub(lawn.corner).div(PIXEL).clamp(0, SIZE - 1));

// The colours of a lawn at xz (m), and in w how well it grows there: lush, dry, or worn to the earth
const lawnTone = Fn(([xz]) => {
  const broad = tableNoise(xz.mul(0.045)), wide = tableNoise(xz.mul(vec2(0.21, 0.19)).add(broad.xy.mul(1.7))), small = tableNoise(xz.mul(0.83)), fine = tableNoise(xz.mul(3.1));
  const green = mix(color(0x434f28), color(0x66743c), broad.x.mul(0.5).add(wide.x.mul(0.3)).add(small.x.mul(0.2)));
  const sunny = mix(green, color(0x8d9253), smoothstep(0.45, 0.95, wide.y.mul(0.6).add(small.y.mul(0.4))).mul(0.65));
  const clover = mix(sunny, color(0x3b5033), smoothstep(0.64, 0.74, wide.z.mul(0.7).add(fine.x.mul(0.3))).mul(0.6));
  const dry = smoothstep(0.55, 0.78, broad.z.mul(0.4).add(wide.w.mul(0.35)).add(small.z.mul(0.25))), straw = mix(clover, color(0x9c9350), dry.mul(0.75));
  const worn = smoothstep(0.62, 0.74, broad.w.mul(0.3).add(wide.z.oneMinus().mul(0.4)).add(small.w.mul(0.2)).add(fine.y.mul(0.1)));
  return vec4(mix(straw, color(0x6a5638), worn.mul(0.8)), dry.mul(0.35).oneMinus().mul(worn.mul(0.85).oneMinus()));
});

// The share of the blades that stands d m from the eye
const standing = (d) => min(1, float(DENSE).div(max(d, 0.1))).pow(1.35).mul(smoothstep(lawn.reach, lawn.reach.mul(0.7), d)).mul(lawn.many);

// Turf from above, drawn once: r light, g hue, b whether it is a fallen leaf
let turf = null;
function turfTexture() {
  if (turf) return turf;
  const canvas = document.createElement('canvas'), size = canvas.width = canvas.height = 1024, ctx = canvas.getContext('2d', { willReadFrequently: true }), roll = mulberry32(977);
  ctx.fillStyle = 'rgb(44,120,0)';
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  // Around the edges too, so that it repeats
  const around = (x, y, r, draw) => {
    for (const dx of x < r ? [0, size] : x > size - r ? [0, -size] : [0]) for (const dy of y < r ? [0, size] : y > size - r ? [0, -size] : [0]) draw(x + dx, y + dy);
  };
  const blades = 21000;
  for (let i = 0; i < blades; i++) {
    const light = 40 + 150 * (i / blades) ** 1.2 + roll() * 60, turn = roll() * 6.28, long = 12 + roll() * 26, bend = (roll() - 0.5) * 12, hue = Math.floor(roll() * 255);
    ctx.strokeStyle = `rgb(${Math.floor(light)},${hue},0)`;
    ctx.lineWidth = 1.6 + roll() * 2.2;
    around(roll() * size, roll() * size, 44, (x, y) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(turn) * long / 2 - Math.sin(turn) * bend, y + Math.sin(turn) * long / 2 + Math.cos(turn) * bend, x + Math.cos(turn) * long, y + Math.sin(turn) * long);
      ctx.stroke();
    });
  }
  for (let i = 0; i < 26; i++) {
    const turn = roll() * 6.28, long = 13 + roll() * 11, hue = Math.floor(roll() * 255), light = 110 + roll() * 110;
    around(roll() * size, roll() * size, 30, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.fillStyle = `rgb(${Math.floor(light)},${hue},255)`;
      ctx.beginPath();
      ctx.moveTo(-long, 0);
      ctx.quadraticCurveTo(0, -long * 0.9, long, 0);
      ctx.quadraticCurveTo(0, long * 0.9, -long, 0);
      ctx.fill();
      ctx.restore();
    });
  }
  turf = new THREE.DataTexture(new Uint8Array(ctx.getImageData(0, 0, size, size).data.buffer), size, size, THREE.RGBAFormat);
  Object.assign(turf, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16, needsUpdate: true });
  return turf;
}

const leafColour = (hue) => mix(mix(color(0x7a4a1c), color(0xb98a2a), step(0.35, hue)), color(0x8c3318), step(0.8, hue));

// Blades shadow each other, so they hardly mirror the sky at a low angle
function dull(material) {
  material.setupSpecular = () => {
    specularColor.assign(vec3(0.02));
    specularColorBlended.assign(vec3(0.02));
    specularF90.assign(0.15);
  };
  return material;
}

// The ground of the lawns: all there is from afar, and the earth and thatch between the blades close by
function createLawnMaterial() {
  const material = dull(new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }));
  material.userData.lawn = true;
  const xz = positionWorld.xz;
  material.colorNode = Fn(() => {
    const tone = lawnTone(xz).toVar(), near = texture(turfTexture(), xz.div(TURF)), far = texture(turfTexture(), vec2(xz.x.mul(0.8).sub(xz.y.mul(0.6)), xz.x.mul(0.6).add(xz.y.mul(0.8))).div(TURF * 3.7));
    const light = near.x.mul(1.35).add(0.22).mul(far.x.mul(0.9).add(0.5)), hue = mix(vec3(0.86, 0.98, 0.8), vec3(1.2, 1.04, 0.95), near.y);
    const grass = tone.xyz.mul(light).mul(hue).toVar();
    // Leaves gather in some places
    const leaves = near.z.mul(smoothstep(0.5, 0.75, tableNoise(xz.mul(0.13).add(31)).x));
    grass.assign(mix(grass, leafColour(near.y).mul(near.x.mul(0.8).add(0.4)), leaves));
    const d = length(positionWorld.sub(lawn.eye)), blades = standing(d).mul(tone.w);
    const inside = step(d, lawn.reach.max(24)), pressed = textureLoad(trodden, pixelOf(xz)).x.mul(inside);
    return mix(grass, tone.xyz.mul(near.x.mul(0.5).add(0.22)), blades.mul(0.8).mul(pressed.oneMinus())).mul(pressed.mul(0.28).oneMinus());
  })();
  return material;
}

// Blades of tiles of grass. position: where in the tile (0..1) and how far up; blade: side, turn, rank (0..1), chance; tile: x, z, quarter turns
function createBladeMaterial(tileSize) {
  const material = dull(new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide }));
  const at = attribute('position', 'vec3'), blade = attribute('blade', 'vec4'), tile = attribute('tile', 'vec3');
  const tint = varying(vec3(0), 'vLawnTint'), facing = varying(vec3(0, 1, 0), 'vLawnFacing');
  material.positionNode = Fn(() => {
    const q = tile.z.mul(Math.PI / 2), c = cos(q), s = sin(q), spot = at.xz.sub(0.5), root = vec2(spot.x.mul(c).add(spot.y.mul(s)), spot.y.mul(c).sub(spot.x.mul(s))).add(0.5).mul(tileSize).add(tile.xy).toVar();
    const pixel = pixelOf(root), ground = textureLoad(heights, pixel).x.toVar(), pressed = textureLoad(trodden, pixel).x.toVar();
    const tone = lawnTone(root).toVar(), t = at.y, chance = blade.w, other = fract(chance.mul(57.3)), isLeaf = step(1.5, blade.x.abs());
    const d = length(vec3(root.x, ground, root.y).sub(lawn.eye)), share = standing(d).toVar();
    // The last ones of those that stand here are still coming up
    const grown = smoothstep(share, share.mul(0.72), blade.z).mul(step(0.001, share)).mul(step(NONE + 1, ground)).toVar();
    const alive = step(chance.mul(0.9), tone.w);
    // Under the car they lie flat
    const from = root.sub(lawn.car.xy), across = from.x.mul(lawn.car.w).sub(from.y.mul(lawn.car.z)).abs(), along = from.x.mul(lawn.car.z).add(from.y.mul(lawn.car.w)).abs();
    const under = smoothstep(lawn.size.x.add(0.12), lawn.size.x.sub(0.05), across).mul(smoothstep(lawn.size.y.add(0.12), lawn.size.y.sub(0.05), along)).mul(step(ground.sub(lawn.size.z).abs(), 0.6));
    const flat = max(pressed, under).toVar();

    const yaw = blade.y.add(q), way = vec2(sin(yaw), cos(yaw)), side = vec2(way.y, way.x.negate());
    const tall = mix(0.055, 0.125, other).mul(tableNoise(root.mul(0.6)).x.mul(0.75).add(0.65)).mul(mix(0.6, 1, tone.w)).mul(grown).mul(alive).mul(flat.mul(0.82).oneMinus()).toVar();
    const wide = float(0.0068).mul(share.max(0.02).pow(-0.55).min(4.2)).mul(mix(0.75, 1.25, chance)).mul(step(0.004, tall));
    const wind = sin(dot(root, vec2(0.75, 0.5)).sub(time.mul(1.9))).mul(0.5).add(sin(dot(root, vec2(-0.31, 1.13)).add(time.mul(1.13))).mul(0.3)).add(sin(time.mul(5.1).add(chance.mul(6.28))).mul(0.12)).mul(flat.oneMinus());
    const lean = mix(0.15, 0.75, fract(chance.mul(13.7))).add(flat.mul(3.5));
    const bent = way.mul(lean.mul(t).mul(t)).add(vec2(0.83, 0.55).mul(wind.mul(0.34)).mul(t).mul(t));
    const off = side.mul(blade.x).mul(wide).mul(t.mul(t).mul(0.8).oneMinus()).add(bent.mul(tall));
    const bladeAt = vec3(root.x.add(off.x), ground.add(tall.mul(t)).sub(0.006), root.y.add(off.y));

    // A fallen leaf lies on top of the grass: its corners are at (side ±2, up 0 or 1)
    const fallen = smoothstep(0.5, 0.75, tableNoise(root.mul(0.13).add(31)).x).mul(0.8).add(0.03), lying = step(other, fallen).mul(smoothstep(lawn.reach, lawn.reach.mul(0.6), d)).mul(step(NONE + 1, ground)).mul(step(0.01, lawn.many)).mul(mix(0.026, 0.05, chance));
    const leafOff = way.mul(t.sub(0.5).mul(2)).add(side.mul(blade.x.mul(t.mul(t.oneMinus())).mul(1.15))).mul(lying);
    const leafAt = vec3(root.x.add(leafOff.x), ground.add(mix(0.03, 0.075, chance).mul(flat.mul(0.7).oneMinus())).add(t.mul(t.oneMinus()).mul(4).mul(blade.x).mul(lying).mul(0.12)), root.y.add(leafOff.y));

    const light = mix(0.3, 1.32, t.pow(0.8)).mul(mix(0.78, 1.2, other)).mul(flat.mul(0.2).oneMinus());
    const hue = mix(vec3(0.84, 0.98, 0.78), vec3(1.24, 1.06, 0.95), fract(chance.mul(31.1)));
    tint.assign(mix(tone.xyz.mul(light).mul(hue), leafColour(fract(chance.mul(7.7))).mul(1.1), isLeaf));
    facing.assign(mix(vec3(way.x.mul(0.35).add(side.x.mul(blade.x).mul(0.3)), 1, way.y.mul(0.35).add(side.y.mul(blade.x).mul(0.3))), vec3(0, 1, 0), isLeaf));
    return mix(bladeAt, leafAt, isLeaf);
  })();
  material.colorNode = tint;
  material.normalNode = transformNormalToView(facing).normalize();
  return material;
}

export { lawn, heights, trodden, lawnTone, createLawnMaterial, createBladeMaterial, DENSE };
