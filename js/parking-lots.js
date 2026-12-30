import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, cos, float, floor, fract, fwidth, length, max, min, mix, positionGeometry, positionWorld, sin, smoothstep, step, uv, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addBreakable } from './breakable-sites.js';
import { BAY, GAP, SPACE, WALK, placeOf } from './parking-layout.js';
import { createSidewalkIron } from './sidewalk-iron.js';
import { tableNoise } from './tsl-materials.js';

const SEEN = 320, TOP = 0.22; // m
const PANEL = 2.5, TALL = 1.75; // m: a piece of fence

// Asphalt with painted spaces, or the way in over the sidewalk. Pieces: see createSidewalkIron; `kind` is the first
// space of the way in, or -1 for the way in itself
function groundMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 });
  const place = attribute('place', 'vec4'), size = attribute('size', 'vec3'), g = positionGeometry, c = cos(place.w), s = sin(place.w);
  const flat = vec2(g.x.mul(size.x), g.z.mul(size.y)), near = step(length(place.xyz.sub(cameraPosition)), SEEN);
  material.positionNode = vec3(flat.x.mul(c).add(flat.y.mul(s)), 0, flat.y.mul(c).sub(flat.x.mul(s))).mul(near).add(place.xyz);
  const p = varying(flat), half = varying(size.xy.mul(0.5)), kind = varying(size.z), road = step(-0.5, kind);
  const wide = tableNoise(positionWorld.xz.mul(0.35)), wear = tableNoise(positionWorld.xz.mul(1.6)), fine = tableNoise(positionWorld.xz.mul(12));
  const pixel = max(fwidth(p.x), fwidth(p.y)).max(0.002);
  material.colorNode = Fn(() => {
    const asphalt = mix(vec3(0.028, 0.028, 0.03), vec3(0.082, 0.08, 0.077), wide.x.mul(0.5).add(fine.x.mul(0.35)).add(wear.z.mul(0.15))).toVar();
    // The spaces on both sides, with a drop of oil in the middle of most
    const bays = floor(half.x.mul(2).sub(1.2).div(SPACE).add(0.01)), u = p.x.div(SPACE).add(bays.mul(0.5)), number = floor(u), inside = step(0, u).mul(step(u, bays));
    const back = half.y.sub(0.4).sub(abs(p.y)), row = step(0, back).mul(step(back, BAY)), line = abs(fract(u.add(0.5)).sub(0.5)).mul(SPACE);
    const front = step(p.y, 0), door = front.mul(step(kind.sub(0.5), number)).mul(step(number, kind.add(GAP - 0.5)));
    const doorLine = front.mul(step(kind.add(0.5), u)).mul(step(u, kind.add(GAP - 0.5)));
    const ends = step(-0.05, u).mul(step(u, bays.add(0.05)));
    const paint = smoothstep(pixel.add(0.05), 0.05, line).mul(row).mul(ends).mul(doorLine.oneMinus());
    const spot = vec2(fract(u).sub(0.5).mul(SPACE), back.sub(BAY * 0.55)), blot = length(spot.mul(vec2(1.2, 0.8))).add(wear.x.sub(0.5).mul(0.9)).add(fine.y.sub(0.5).mul(0.2));
    asphalt.assign(asphalt.mul(mix(1, 0.4, smoothstep(0.55, 0.1, blot).mul(row).mul(inside).mul(door.oneMinus()).mul(step(0.3, fract(number.mul(0.618).add(front.mul(0.37)).add(kind.mul(0.23))))))));
    const worn = smoothstep(0.25, 0.55, wear.y.mul(0.6).add(fine.z.mul(0.5)));
    const lot = mix(asphalt, vec3(0.5, 0.49, 0.45), paint.mul(worn.mul(0.75).add(0.08)));
    // The way in: scored concrete, blackened by tyres
    const score = smoothstep(0.012, pixel.add(0.012), abs(fract(p.y.div(1.33).add(0.5)).sub(0.5)).mul(1.33)), tyres = smoothstep(0.55, 0.1, abs(abs(p.x).sub(1.0)));
    const edge = min(half.x.sub(abs(p.x)), half.y.sub(abs(p.y))), slab = mix(vec3(0.24, 0.235, 0.22), vec3(0.36, 0.35, 0.33), wide.y.mul(0.4).add(fine.x.mul(0.6)));
    const drive = slab.mul(score.mul(0.45).add(0.55)).mul(mix(1, 0.6, tyres.mul(wear.x))).mul(smoothstep(0, 0.02, edge).mul(0.5).add(0.5));
    return mix(drive, lot, road);
  })();
  return material;
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const painted = (geometry, hex) => {
  const colour = new THREE.Color(hex), { count } = geometry.attributes.position;
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => colour.getComponent?.(i % 3) ?? [colour.r, colour.g, colour.b][i % 3]), 3));
  return geometry;
};

// Wire woven in diamonds: solid up close, a grey veil from afar
function wireMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ color: 0x8b9298, roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide, alphaToCoverage: true });
  const at = uv().mul(vec2(PANEL, TALL)).div(0.075), wires = [at.x.add(at.y), at.x.sub(at.y)].map((q) => {
    const pixel = fwidth(q);
    return mix(smoothstep(pixel.mul(0.7).add(0.045), 0.045, abs(fract(q).sub(0.5))), 0.16, smoothstep(0.35, 0.9, pixel));
  });
  material.opacityNode = max(wires[0], wires[1]);
  return material;
}

function fenceFrame() {
  const pipe = (r, long) => new THREE.CylinderGeometry(r, r, long, 8);
  return mergeGeometries([
    pipe(0.032, TALL + 0.08).translate(-PANEL / 2, (TALL + 0.08) / 2, 0), pipe(0.024, PANEL).rotateZ(Math.PI / 2).translate(0, TALL, 0), pipe(0.016, PANEL).rotateZ(Math.PI / 2).translate(0, 0.07, 0),
    new THREE.SphereGeometry(0.045, 8, 6).translate(-PANEL / 2, TALL + 0.1, 0)
  ]);
}

// The attendant's hut, its window towards -z (the street) and the way in
function boothShape() {
  const yellow = 0xe3a514, dark = 0x23272c, glass = 0x101a20;
  return mergeGeometries([
    painted(box(1.5, 0.95, 1.7, 0, 0.475, 0), yellow), painted(box(1.52, 0.12, 1.72, 0, 0.2, 0), dark), painted(box(1.42, 0.95, 1.62, 0, 1.4, 0), glass),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => painted(box(0.09, 1, 0.09, x * 0.7, 1.42, z * 0.8), yellow))),
    painted(box(1.85, 0.12, 2.05, 0, 1.96, 0), dark), painted(box(1.7, 0.05, 1.9, 0, 2.045, 0), yellow), painted(box(1.3, 0.05, 0.3, 0, 0.98, -0.95), 0xc8ccd0)
  ]);
}

function boardTexture() {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  canvas.width = 512;
  canvas.height = 704;
  ctx.fillStyle = '#0d3f94';
  ctx.fillRect(0, 0, 512, 704);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.strokeRect(20, 20, 472, 664);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = (words, size, y, colour = '#ffffff', wide = 430) => {
    ctx.fillStyle = colour;
    ctx.font = `900 ${size}px "Arial Narrow", Arial, sans-serif`;
    ctx.fillText(words, 256, y, wide);
  };
  text('P', 300, 180);
  text('PARK', 128, 382);
  ctx.fillStyle = '#ffc814';
  ctx.fillRect(48, 460, 416, 104);
  text('$8 / HOUR', 82, 516, '#0a0f1c', 390);
  text('OPEN 24 HOURS', 54, 626);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  return map;
}

// Everything that does not move: ground, fences that break, signs, huts and wheel stops.
// add(geometry, material, matrices): draws them instanced. Returns { mesh, update(eye) } of the ground
function createParkingLots(lots, add) {
  const pieces = [], fences = [], poles = [], boards = [], booths = [], stops = [], at = new THREE.Object3D();
  const put = (list, lot, u, v, y, turn = 0) => {
    const { x, z } = placeOf(lot, u, v);
    at.position.set(x, y, z);
    at.rotation.set(0, lot.yaw + turn, 0);
    at.updateMatrix();
    list.push(at.matrix.clone());
    return { x, z, matrix: list.at(-1) };
  };
  for (const lot of lots) {
    const { long, deep, door, yaw } = lot, edge = deep / 2;
    pieces.push({ kind: lot.entry, x: lot.x, y: TOP + 0.007, z: lot.z, yaw, wide: long, long: deep });
    pieces.push({ kind: -1, ...placeOf(lot, door, -edge - WALK / 2 + 0.12), y: TOP + 0.008, yaw, wide: SPACE * GAP + 0.3, long: WALK - 0.3 });
    const fence = (u, v, turn, wide) => {
      const { x, z, matrix } = put(fences, lot, u, v, TOP, turn), way = yaw + turn, ux = Math.cos(way), uz = -Math.sin(way);
      addBreakable({ kind: 'fence', x, y: 0.2, z, r: 0.06, span: wide / 2, ux, uz, height: TALL, bodies: [{ matrices: [matrix], a: [x - ux, 0.9, z - uz], b: [x + ux, 0.9, z + uz], r: 0.1 }] });
    };
    // Along the four sides, with room for the way in
    const run = (from, to, spot, turn) => {
      const n = Math.floor((to - from) / PANEL + 0.05), start = (from + to - n * PANEL) / 2;
      for (let k = 0; k < n; k++) fence(...spot(start + (k + 0.5) * PANEL), turn, PANEL);
    };
    run(-long / 2, long / 2, (s) => [s, edge], 0);
    run(-long / 2, door - SPACE * GAP / 2, (s) => [s, -edge], 0);
    run(door + SPACE * GAP / 2, long / 2, (s) => [s, -edge], 0);
    run(-edge, edge, (s) => [-long / 2, s], Math.PI / 2);
    run(-edge, edge, (s) => [long / 2, s], Math.PI / 2);

    const side = lot.boothAt > door ? -1 : 1, sign = put(poles, lot, door + side * (SPACE * GAP / 2 + 0.55), -edge + 0.4, TOP);
    boards.push(sign.matrix);
    addBreakable({ kind: 'parkingSign', x: sign.x, y: 0.2, z: sign.z, r: 0.1, height: 4.4, bodies: [{ matrices: [sign.matrix], a: [sign.x, 0.3, sign.z], b: [sign.x, 4.3, sign.z], r: 0.12 }] });
    const hut = put(booths, lot, lot.boothAt, -edge + 1.7, TOP);
    addBreakable({ kind: 'booth', x: hut.x, y: 0.2, z: hut.z, hx: 0.8, hz: 0.8, height: 2.1, bodies: [{ matrices: [hut.matrix], a: [hut.x, 0.7, hut.z], b: [hut.x, 1.8, hut.z], r: 0.6 }] });
    for (const space of lot.spaces) {
      at.position.set(space.x + Math.sin(space.yaw) * (BAY / 2 - 0.45), TOP + 0.06, space.z + Math.cos(space.yaw) * (BAY / 2 - 0.45));
      at.rotation.set(0, space.yaw, 0);
      at.updateMatrix();
      stops.push(at.matrix.clone());
    }
  }

  const steel = new THREE.MeshStandardNodeMaterial({ color: 0x858c92, roughness: 0.42, metalness: 0.7 });
  const board = new THREE.MeshStandardNodeMaterial({ map: boardTexture(), roughness: 0.5 });
  const hut = boothShape();
  const meshes = [
    add(fenceFrame(), steel, fences), add(new THREE.PlaneGeometry(PANEL, TALL - 0.07).translate(0, TALL / 2 + 0.035, 0), wireMaterial(), fences, false),
    add(mergeGeometries([new THREE.CylinderGeometry(0.055, 0.055, 4.35, 10).translate(0, 2.175, 0), new THREE.BoxGeometry(1.3, 1.76, 0.05).translate(0, 3.5, -0.085)]), steel, poles),
    add(new THREE.PlaneGeometry(1.24, 1.7).rotateY(Math.PI).translate(0, 3.5, -0.113), board, boards, false),
    add(hut, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45 }), booths),
    add(new THREE.BoxGeometry(1.75, 0.12, 0.16), new THREE.MeshStandardNodeMaterial({ color: 0x9b978c, roughness: 0.9 }), stops)
  ];
  for (const mesh of meshes) if (mesh) {
    mesh.userData.cullDistance = 260;
    mesh.castShadow = mesh.geometry === hut; // (the rest is too thin to show)
  }
  const ground = createSidewalkIron(pieces, groundMaterial(), SEEN);
  ground.mesh.name = 'ParkingLots';
  return ground;
}

export { createParkingLots };
