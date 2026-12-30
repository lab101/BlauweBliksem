import * as THREE from 'three/webgpu';
import {
  Fn, abs, attribute, diffuseColor, float, floor, fract, fwidth, max, mix, mod, normalWorldGeometry, positionView, positionWorld, sin, smoothstep, step, texture, uv, varying, vec2, vec3, vec4
} from 'three/tsl';
import { bumpNormal, tableNoise, tableNoiseFine } from './tsl-materials.js';

// The surfaces of the desert circuit. All of them take the light that was worked out ahead: how much sky a spot sees, and the
// sunlight that comes to it off everything around

const BOUNCE_MOST = 3.2; // what the largest stored value stands for, before dividing by pi

// `light`: rgb the root of the bounced light, a: open sky
function withBakedLight(material, light, shade = 1) {
  material.aoNode = light.a.mul(shade);
  const bounced = diffuseColor.rgb.mul(light.rgb.mul(light.rgb)).mul(BOUNCE_MOST / Math.PI);
  material.emissiveNode = material.emissiveNode ? bounced.add(material.emissiveNode) : bounced;
  return material;
}

// The baked light of things with corners close together comes with their corners
const cornerLight = () => varying(attribute('baked', 'vec4'));

// That of the ground is a picture seen from above
class GroundLight {
  constructor({ minX, maxX, minZ, maxZ }) {
    this.place = [minX, minZ, 1 / (maxX - minX), 1 / (maxZ - minZ)];
    const open = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.node = texture(this.prepare(open));
  }

  prepare(map) {
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  }

  set(texels, width, height) {
    this.node.value = this.prepare(new THREE.DataTexture(texels, width, height));
  }

  at(xz) {
    const [x, z, w, h] = this.place;
    return this.node.sample(xz.sub(vec2(x, z)).mul(vec2(w, h)));
  }
}

const SAND = vec3(0.5, 0.33, 0.185), PALE = vec3(0.62, 0.455, 0.29), RED = vec3(0.41, 0.185, 0.085), STRAW = vec3(0.45, 0.335, 0.14), STONE = vec3(0.36, 0.25, 0.17);
const near = (from, to) => smoothstep(to, from, positionView.z.negate());

// Sand with ripples, pebbles, cracked earth and dry grass. cover: grass, red earth, loose gravel, packed by wheels
const desertColor = Fn(([xz, cover, steep]) => {
  const wide = tableNoise(xz.mul(0.013)).toVar(), mid = tableNoise(xz.mul(0.11).add(wide.xy.mul(1.4))).toVar(), small = tableNoise(xz.mul(0.9)).toVar(), fine = tableNoise(xz.mul(5.3)).toVar();
  const earth = mix(SAND, PALE, smoothstep(0.35, 0.75, wide.y.mul(0.5).add(mid.x.mul(0.5)))).toVar();
  earth.assign(mix(earth, RED, smoothstep(0.25, 0.8, cover.y.mul(0.75).add(mid.y.mul(0.4)))));
  earth.assign(mix(earth, STONE, smoothstep(0.62, 0.8, mid.z.mul(0.6).add(small.z.mul(0.4))).mul(0.5)));
  // Dry stalks lying between the tufts
  const straw = smoothstep(0.35, 0.75, cover.x.mul(0.8).add(small.y.mul(0.45)).sub(0.1));
  earth.assign(mix(earth, STRAW.mul(small.w.mul(0.5).add(0.75)), straw.mul(0.75)));
  // Pebbles: pale and dark, thicker beside the road
  const stones = tableNoise(xz.mul(9).add(mid.zw.mul(3)));
  const pebble = smoothstep(0.66, 0.74, stones.x).mul(cover.z.mul(0.75).add(0.3)), dark = smoothstep(0.7, 0.78, stones.y).mul(0.6);
  earth.assign(mix(earth, mix(STONE.mul(1.25), vec3(0.6, 0.52, 0.43), stones.w), pebble.mul(0.75)));
  earth.mulAssign(float(1).sub(dark.mul(0.35)));
  earth.assign(mix(earth, vec3(0.43, 0.33, 0.235), cover.z.mul(0.55)));
  // Bare rock where it is steep
  earth.assign(mix(earth, vec3(0.42, 0.2, 0.105), smoothstep(0.12, 0.34, steep)));
  earth.mulAssign(mix(1, 0.72, cover.w.mul(smoothstep(0.3, 0.7, small.x))));
  return earth.mul(fine.x.mul(0.34).add(0.83)).mul(small.y.mul(0.16).add(0.92));
});

// How the sand lies, in m
const desertRelief = Fn(([xz, cover]) => {
  const mid = tableNoise(xz.mul(0.11)), lumps = tableNoiseFine(xz.mul(1.35).add(mid.xy)), pebbles = tableNoiseFine(xz.mul(14)), grains = tableNoiseFine(xz.mul(37));
  const ripples = sin(xz.x.mul(0.5).add(xz.y.mul(2.7)).add(mid.x.mul(16)).add(lumps.x.mul(2))).mul(0.5).add(0.5);
  return lumps.y.mul(mix(0.05, 0.018, cover.z)).add(ripples.mul(0.02).mul(smoothstep(0.5, 0.2, cover.x)).mul(cover.z.oneMinus()))
    .add(smoothstep(0.35, 0.95, pebbles.x).mul(cover.z.mul(0.011).add(0.006))).add(grains.x.mul(0.004));
});

function groundMaterial(light) {
  const material = new THREE.MeshStandardNodeMaterial(), { xz } = positionWorld, cover = varying(attribute('cover', 'vec4'));
  material.colorNode = desertColor(xz, cover, normalWorldGeometry.y.oneMinus());
  material.normalNode = bumpNormal(desertRelief(xz, cover).mul(near(12, 90)));
  material.roughnessNode = float(0.96);
  material.name = 'TrackGround';
  return withBakedLight(material, light.at(xz));
}

// The road with its kerbs and verge. road: m left of the middle, along the lap, past the edge, from the racing line
function roadMaterial(light, length) {
  const material = new THREE.MeshStandardNodeMaterial(), { xz } = positionWorld;
  const road = varying(attribute('road', 'vec4')), cover = varying(attribute('cover', 'vec4')), kerb = varying(attribute('kerb', 'float'));
  const over = road.z, along = road.y, fray = tableNoise(xz.mul(1.9)).x.sub(0.5).mul(0.34).add(tableNoise(xz.mul(9)).y.sub(0.5).mul(0.1));
  const isKerb = step(0.35, kerb).mul(step(0.02, over)).mul(step(over, 1.35)), edge = over.add(fray.mul(isKerb.oneMinus())).sub(isKerb.oneMinus().mul(0.22));
  const px = max(fwidth(xz.x), fwidth(xz.y)).toVar(), paved = smoothstep(px.max(0.02), px.max(0.02).negate(), edge).mul(isKerb.oneMinus());

  const asphalt = Fn(() => {
    const wide = tableNoise(xz.mul(0.045)).toVar(), mid = tableNoise(xz.mul(0.5)).toVar(), small = tableNoise(xz.mul(3.7)).toVar(), grit = tableNoise(xz.mul(38)).toVar();
    // Lanes of the paver, each load a little different
    const lane = floor(road.x.div(3.5)), load = tableNoise(vec2(lane.mul(7.3), floor(along.div(74)).mul(3.1))).x;
    const base = vec3(0.108, 0.104, 0.1).mul(load.mul(0.2).add(0.9)).mul(wide.x.mul(0.34).add(0.83)).toVar();
    base.mulAssign(mix(1, grit.x.mul(0.7).add(0.65), smoothstep(0.03, 0.006, px)));
    base.addAssign(vec3(0.12, 0.112, 0.1).mul(smoothstep(0.72, 0.8, grit.y)).mul(smoothstep(0.02, 0.005, px)));
    // Rubber on the line everyone takes
    const line = smoothstep(2.6, 0.5, abs(road.w)).mul(mid.y.mul(0.35).add(0.75)), wheel = smoothstep(0.42, 0.12, abs(abs(road.w).sub(0.82)));
    base.mulAssign(line.mul(0.3).add(wheel.mul(line).mul(0.22)).oneMinus());
    // Joints and old repairs
    const joint = smoothstep(0.02, 0.0, abs(fract(road.x.div(3.5)).sub(0.5).abs().sub(0.5)).mul(3.5).sub(px.mul(0.5))).mul(smoothstep(0.05, 0.015, px));
    base.mulAssign(joint.mul(0.45).oneMinus());
    const crack = abs(tableNoiseFine(xz.mul(0.42)).z.sub(0.5)).mul(2.4), lined = smoothstep(0.022, 0.006, crack).mul(smoothstep(0.52, 0.66, wide.z)).mul(smoothstep(0.05, 0.012, px));
    base.mulAssign(lined.mul(0.3).oneMinus());
    // Sand that blew in from the sides
    const blown = smoothstep(-2.6, 0.1, over.add(wide.w.mul(2.4)).sub(1.2)).mul(mid.x.mul(0.7).add(small.x.mul(0.5))).add(smoothstep(0.62, 0.84, wide.y.mul(0.6).add(mid.z.mul(0.4))).mul(0.3));
    base.assign(mix(base, vec3(0.42, 0.29, 0.175), blown.mul(0.62).mul(line.mul(0.7).oneMinus()).clamp(0, 0.8)));
    // White lines at both edges and the line of the finish
    const worn = small.y.mul(0.5).add(tableNoise(xz.mul(15)).z.mul(0.5)), aa = px.max(0.012);
    const border = smoothstep(aa, aa.negate(), abs(over.add(0.24)).sub(0.075)).mul(smoothstep(0.24, 0.42, worn.add(0.12)));
    const s = mod(along.add(length / 2), length).sub(length / 2), check = mod(floor(s.div(0.5)).add(floor(road.x.div(0.5))), 2);
    const finish = step(abs(s.sub(0.75)), 0.75).mul(step(over, -0.35)).mul(step(abs(road.x), 7));
    base.assign(mix(base, vec3(0.66, 0.64, 0.6).mul(worn.mul(0.25).add(0.8)), border.mul(0.9)));
    return mix(base, mix(vec3(0.03), vec3(0.72, 0.7, 0.66), check).mul(worn.mul(0.2).add(0.85)), finish.mul(0.94));
  })();
  const painted = Fn(() => {
    const worn = tableNoise(xz.mul(2.2)).x.mul(0.5).add(tableNoise(xz.mul(11)).y.mul(0.5)), stripe = step(0.5, fract(along.div(4)));
    const paint = mix(vec3(0.56, 0.045, 0.03), vec3(0.72, 0.69, 0.63), stripe), scuffed = smoothstep(0.58, 0.74, worn);
    const tyres = smoothstep(0.9, 0.2, over).mul(tableNoise(vec2(along.mul(0.12), over.mul(6))).x).mul(0.55);
    return mix(mix(paint, vec3(0.38, 0.35, 0.31), scuffed.mul(0.7)), vec3(0.05), tyres).mul(worn.mul(0.25).add(0.82));
  })();
  const sand = desertColor(xz, cover, float(0));
  material.colorNode = mix(mix(sand, asphalt, paved), painted, isKerb);

  const ridges = sin(along.mul(Math.PI * 2 / 0.4)).mul(0.5).add(0.5).mul(0.012), stone = tableNoiseFine(xz.mul(42)).x.mul(0.0035).add(tableNoiseFine(xz.mul(11)).y.mul(0.002));
  material.normalNode = bumpNormal(mix(mix(desertRelief(xz, cover), stone.sub(0.02), paved), ridges, isKerb).mul(near(10, 60)));
  material.roughnessNode = mix(0.96, 0.88, max(paved, isKerb));
  material.name = 'TrackRoad';
  return withBakedLight(material, light.at(xz));
}

// Layered sandstone: bands that run level through the whole country, streaks that ran down, and fallen dust on the ledges
function rockMaterial() {
  const material = new THREE.MeshStandardNodeMaterial(), p = positionWorld, size = varying(attribute('size', 'float'));
  const n = normalWorldGeometry, side = select3(n);
  const face = side.div(size);
  const relief = Fn(() => {
    const broad = tableNoiseFine(face.mul(0.16)), mid = tableNoiseFine(face.mul(vec2(0.7, 1.6)).add(broad.xy)), small = tableNoiseFine(face.mul(vec2(2.7, 5.1)));
    const crack = abs(tableNoiseFine(face.mul(vec2(0.55, 0.2)).add(7)).x.sub(0.5));
    return broad.x.mul(0.7).add(mid.y.mul(0.32)).add(small.z.mul(0.09)).sub(smoothstep(0.05, 0, crack).mul(0.35)).mul(size);
  });
  material.colorNode = Fn(() => {
    const wave = tableNoise(p.xz.mul(0.004)).x.mul(9), y = p.y.add(wave).add(tableNoise(face.mul(0.3)).x.mul(1.4).mul(size));
    const broad = tableNoise(vec2(y.mul(0.045), 3.5)).toVar(), thin = tableNoise(vec2(y.mul(0.31), 8.5)).toVar(), hair = tableNoise(vec2(y.mul(1.6), 1.5)).toVar();
    const stone = mix(vec3(0.43, 0.17, 0.075), vec3(0.6, 0.31, 0.15), smoothstep(0.25, 0.75, broad.x)).toVar();
    stone.assign(mix(stone, vec3(0.66, 0.47, 0.3), smoothstep(0.6, 0.78, broad.y.mul(0.65).add(thin.x.mul(0.35)))));
    stone.assign(mix(stone, vec3(0.28, 0.095, 0.05), smoothstep(0.6, 0.76, thin.y).mul(0.6)));
    stone.mulAssign(hair.x.mul(0.3).add(0.85));
    // Dark varnish that water left on the walls
    const wall = smoothstep(0.72, 0.4, abs(n.y)), streak = tableNoise(vec2(face.x.mul(0.9), face.y.mul(0.05))).x.mul(0.6).add(tableNoise(vec2(face.x.mul(3.1), face.y.mul(0.11))).y.mul(0.4));
    stone.mulAssign(smoothstep(0.54, 0.72, streak).mul(wall).mul(0.5).oneMinus());
    const dust = smoothstep(0.55, 0.9, n.y.add(tableNoise(p.xz.mul(0.4)).x.mul(0.2)));
    stone.assign(mix(stone, vec3(0.53, 0.33, 0.185), dust.mul(0.85)));
    return stone.mul(tableNoise(face.mul(2.3)).x.mul(0.3).add(0.85)).mul(tableNoise(face.mul(0.37)).z.mul(0.24).add(0.88));
  })();
  material.normalNode = bumpNormal(relief().mul(smoothstep(900, 60, positionView.z.negate().div(size))));
  material.roughnessNode = float(0.95);
  material.name = 'TrackRock';
  // Its corners lie metres apart: the deepest cracks would get wide dark edges
  const light = cornerLight();
  return withBakedLight(material, vec4(light.rgb, mix(0.32, 1, light.a)));
}

// Along a wall and up; on flat parts from above
const select3 = (n) => {
  const p = positionWorld, flat = step(0.8, abs(n.y)), alongX = step(abs(n.x), abs(n.z));
  return mix(vec2(mix(p.z, p.x, alongX), p.y), p.xz, flat);
};

const PATTERN = { plain: 0, concrete: 1, corrugated: 2, planks: 3, plaster: 4, plant: 5, cactus: 6, pad: 7, bark: 8 };

// Everything people built, and the plants. tint: the root of its colour; finish: roughness, metal, wear, pattern / 8. uv in m
function buildMaterial() {
  const material = new THREE.MeshStandardNodeMaterial(), ink = varying(attribute('tint', 'vec4')).rgb, tint = ink.mul(ink), finish = varying(attribute('finish', 'vec4')), at = uv();
  const kind = finish.w.mul(8), is = (n) => step(abs(kind.sub(n)), 0.5), p = positionWorld, n = normalWorldGeometry;
  const face = select3(n), px = max(fwidth(at.x), fwidth(at.y));
  const grown = step(4.5, kind);
  const grime = Fn(() => {
    const wide = tableNoise(face.mul(0.5)), small = tableNoise(face.mul(4.1)), runs = tableNoise(vec2(face.x.mul(3.3), face.y.mul(0.22)));
    return smoothstep(0.5, 1.02, wide.x.mul(0.4).add(small.x.mul(0.25)).add(runs.y.mul(0.35)).add(finish.z.mul(0.3))).mul(finish.z);
  })().toVar();
  const chips = smoothstep(0.94, 0.99, tableNoise(face.mul(2.9)).y.mul(0.5).add(tableNoise(face.mul(13)).z.mul(0.42)).add(finish.z.mul(0.2))).mul(step(0.3, finish.z)).mul(grown.oneMinus());
  material.colorNode = Fn(() => {
    const c = vec3(tint).toVar();
    const board = floor(at.x.div(0.16)), grain = tableNoise(vec2(at.x.mul(22), at.y.mul(0.9).add(board.mul(3.7)))).x, gap = smoothstep(0.006, 0.016, abs(fract(at.x.div(0.16)).sub(0.5)).sub(0.5).abs().mul(0.16).add(px.mul(0.4)));
    c.mulAssign(mix(1, grain.mul(0.5).add(0.68).mul(tableNoise(vec2(board.mul(5.1), 2.5)).x.mul(0.4).add(0.75)).mul(gap.mul(0.6).add(0.4)), is(PATTERN.planks)));
    const pores = tableNoise(face.mul(9)).x.mul(0.22).add(tableNoise(face.mul(1.1)).y.mul(0.28)).add(0.75);
    c.mulAssign(mix(1, pores, max(is(PATTERN.concrete), is(PATTERN.plaster))));
    c.mulAssign(mix(1, tableNoise(at.mul(vec2(9, 2.4))).x.mul(0.4).add(0.8), is(PATTERN.plant)));
    // Cactus: pale cushions of thorns along each rib or in a grid on a pad, on skin with scars
    const skin = max(is(PATTERN.cactus), is(PATTERN.pad)), rib = vec2(fract(at.x.add(0.5)).sub(0.5).mul(0.11), fract(at.y.div(0.05)).sub(0.5).mul(0.05));
    const row = at.y.div(0.045), grid = vec2(fract(at.x.div(0.045).add(floor(row).mul(0.5))).sub(0.5), fract(row).sub(0.5)).mul(0.045), spot = mix(rib, grid, is(PATTERN.pad)).length(), away = px.mul(mix(0.11, 1, is(PATTERN.pad)));
    c.mulAssign(mix(1, tableNoise(face.mul(2.7)).x.mul(0.45).add(tableNoise(face.mul(11)).y.mul(0.3)).add(0.62), skin));
    c.assign(mix(c, vec3(0.5, 0.42, 0.26), smoothstep(away.mul(0.7).add(0.009), 0.004, spot).mul(smoothstep(0.03, 0.008, away)).mul(0.85).mul(skin)));
    c.mulAssign(mix(1, tableNoise(at.mul(vec2(26, 2.6))).x.mul(0.75).add(tableNoise(at.mul(vec2(70, 9))).y.mul(0.35)).add(0.42), is(PATTERN.bark)));
    // Rust where paint came off metal, dirt that ran down, and dust from below
    const metal = max(is(PATTERN.corrugated), step(0.3, finish.y));
    c.assign(mix(c, mix(vec3(0.33, 0.27, 0.2), vec3(0.24, 0.085, 0.03), metal), chips.mul(0.8)));
    c.assign(mix(c, vec3(0.3, 0.2, 0.125), grime.mul(0.55)));
    return mix(c, vec3(0.5, 0.335, 0.2), smoothstep(0.35, 1, n.y).mul(finish.z).mul(0.5).mul(grown.oneMinus()));
  })();
  const wave = sin(at.x.mul(Math.PI * 2 / 0.13)).mul(0.013), boards = smoothstep(0.02, 0, abs(fract(at.x.div(0.16)).sub(0.5)).sub(0.5).abs().mul(0.16)).mul(-0.006);
  const rough = tableNoiseFine(face.mul(14)).x.mul(0.004).add(tableNoiseFine(face.mul(2.3)).y.mul(0.008));
  const relief = wave.mul(is(PATTERN.corrugated)).add(boards.mul(is(PATTERN.planks))).add(rough.mul(max(is(PATTERN.concrete), is(PATTERN.plaster)))).sub(chips.mul(0.0015)).add(tableNoiseFine(at.mul(vec2(30, 3))).x.mul(0.012).mul(is(PATTERN.bark)));
  material.normalNode = bumpNormal(relief.mul(smoothstep(0.045, 0.012, px)));
  material.roughnessNode = max(finish.x, max(grime, chips).mul(0.9));
  material.metalnessNode = finish.y.mul(max(chips, grime.mul(0.7)).oneMinus());
  material.name = 'TrackBuild';
  return withBakedLight(material, cornerLight());
}

// Boards, banners and other things with a picture on them
function pictureMaterial(map, { rough = 0.6, wear = 0.3 } = {}) {
  const material = new THREE.MeshStandardNodeMaterial(), face = select3(normalWorldGeometry), dirt = tableNoise(face.mul(0.8)).x.mul(0.5).add(tableNoise(vec2(face.x.mul(3), face.y.mul(0.3))).y.mul(0.5));
  material.colorNode = mix(texture(map, uv()).rgb, vec3(0.45, 0.31, 0.19), smoothstep(0.55, 1.1, dirt).mul(wear));
  material.roughnessNode = float(rough);
  material.name = 'TrackPicture';
  return withBakedLight(material, cornerLight());
}

// Dry blades of grass and leaves: thin, so that the sun shines through. tuft: how far up, and a number of its own
function bladeMaterial(light) {
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), tuft = varying(attribute('tuft', 'vec2')), own = tableNoise(positionWorld.xz.mul(0.09)).x;
  const dry = mix(vec3(0.56, 0.42, 0.17), vec3(0.7, 0.58, 0.31), tuft.y), green = vec3(0.3, 0.3, 0.12);
  material.colorNode = mix(vec3(0.3, 0.2, 0.09), mix(dry, green, smoothstep(0.6, 0.85, own).mul(0.45)), smoothstep(0, 0.6, tuft.x));
  material.translucencyNode = vec3(0.4, 0.3, 0.1).mul(tuft.x);
  material.roughnessNode = float(0.9);
  material.name = 'TrackGrass';
  return withBakedLight(material, light.at(positionWorld.xz), tuft.x.mul(0.55).add(0.45));
}

export { BOUNCE_MOST, GroundLight, PATTERN, bladeMaterial, buildMaterial, groundMaterial, pictureMaterial, roadMaterial, rockMaterial, withBakedLight };
