import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, float, floor, fract, mix, positionWorld, smoothstep, step, varying, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, paint } from './motorcycle-model.js';
import { GATE, HALF_X, LOW_ROWS, STANDS, X, Z, around, seatRows } from './stadium-layout.js';
import { tableNoise } from './tsl-materials.js';

const CONCRETE = 0xa7a49c, DARK = 0x4b4d52, BLUE = 0x1650c8, WHITE = 0xe9ecef, STEEL = 0x8f979e, NIGHT = 0x171a20;
const ROOF = [17.4, 19.6], AISLE = 11.5, SEAT = 0.55; // m: inner and outer edge of the roof, between the stairs, a seat
const shade = new THREE.Color();

// Pulls a profile of [out, y, colour, seats] along the points of `side`: a wall from each point of it to the next
function sweep(side, profile, seats = 0) {
  const position = [], normal = [], color = [], place = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (let j = 0; j + 1 < profile.length; j++) {
    const [d0, y0] = profile[j], [d1, y1, hex, kind = 0] = profile[j + 1];
    if (hex === null) continue;
    shade.set(hex);
    for (let i = 0; i + 1 < side.length; i++) {
      const p = side[i], q = side[i + 1];
      const at = (o, d, y) => [o.x + o.nx * d, y, o.z + o.nz * d];
      const c = [at(p, d0, y0), at(q, d0, y0), at(q, d1, y1), at(p, d1, y1)];
      if (Math.hypot(c[0][0] - c[1][0], c[0][2] - c[1][2]) < 0.01) continue;
      a.fromArray(c[1]).sub(b.fromArray(c[0]));
      n.fromArray(c[3]).sub(b).cross(a).normalize();
      for (const k of [0, 2, 1, 0, 3, 2]) {
        position.push(...c[k]);
        normal.push(n.x, n.y, n.z);
        shade.toArray(color, color.length);
        place.push(k === 0 || k === 3 ? p.s : q.s, k < 2 ? 0 : 1, kind * (seats || 1));
      }
    }
  }
  const g = new THREE.BufferGeometry(), set = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  set('position', position, 3);
  set('normal', normal, 3);
  set('color', color, 3);
  set('place', place, 3);
  set('glow', new Float32Array(position.length / 3), 1);
  return g;
}

// The end of the stands beside a gate
function cap(p, profile, flip) {
  const outline = profile.map(([d, y]) => new THREE.Vector2(d, y)), faces = THREE.ShapeUtils.triangulateShape(outline, []), position = [];
  for (const f of faces) for (const i of flip ? [...f].reverse() : f) position.push(p.x + p.nx * outline[i].x, outline[i].y, p.z + p.nz * outline[i].x);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return paint(g, CONCRETE);
}

function withPlace(geometry) {
  geometry.setAttribute('place', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3));
  return geometry;
}

const FRONT = seatRows[0].y + 0, UPPER = seatRows[LOW_ROWS].y;
function standProfile() {
  const list = [[0, 0.2], [0, 1.7, NIGHT], [0.3, 1.7, WHITE], [0.3, 1.5, DARK], [seatRows[0].out - 0.42, 1.5, DARK]];
  seatRows.forEach(({ out, y }, i) => {
    const back = out - 0.42;
    if (i === LOW_ROWS) list.push([back, seatRows[i - 1].y, DARK], [back, y - 0.35, WHITE]);
    list.push([back, y, CONCRETE, 1], [out + 0.42, y, CONCRETE, 2]);
  });
  const top = seatRows.at(-1), edge = top.out + 0.42;
  list.push([edge, top.y + 1.3, CONCRETE], [edge + 0.35, top.y + 1.3, WHITE]);
  return list;
}

function facadeProfile() {
  const { out, y } = seatRows.at(-1), top = y + 1.3;
  return [[out + 0.77, top], [STANDS - 0.5, top - 0.6, BLUE], [STANDS - 0.5, top - 1.9, BLUE], [STANDS - 0.9, top - 1.9, DARK], [STANDS - 0.9, 5.2, CONCRETE, 3], [STANDS, 5.2, WHITE], [STANDS, 4.5, WHITE], [STANDS - 0.7, 4.5, DARK], [STANDS - 0.7, 0.2, DARK, 4]];
}

function standMaterial(night) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85 });
  const place = varying(attribute('place', 'vec3')), kind = place.z, s = place.x;
  const is = (n) => step(abs(kind.sub(n)), 0.4);
  const stairs = step(abs(fract(s.div(AISLE)).sub(0.5)).mul(AISLE), 0.62);
  const seat = smoothstep(0.46, 0.4, abs(fract(s.div(SEAT)).sub(0.5))), block = floor(s.div(AISLE).add(0.5));
  // The windows of the walk behind the stands
  const bay = s.div(3.1), window = step(abs(fract(bay).sub(0.5)), 0.36).mul(step(abs(place.y.sub(0.52)), 0.3)).mul(is(3));
  const door = step(abs(fract(s.div(6.2)).sub(0.5)), 0.4).mul(step(place.y, 0.98)).mul(step(0.12, place.y)).mul(is(4));
  material.colorNode = Fn(() => {
    const dirt = tableNoise(positionWorld.xz.mul(0.4).add(positionWorld.y.mul(0.23)));
    const base = vertexColor().rgb.mul(mix(0.78, 1.06, dirt.x)).toVar();
    const seats = mix(vec3(0.012, 0.07, 0.42), vec3(0.62, 0.65, 0.7), step(0.74, fract(block.mul(0.381)))).mul(mix(0.45, 1, seat));
    base.assign(mix(base, seats, is(1).mul(stairs.oneMinus())));
    base.assign(mix(base, vec3(0.78, 0.6, 0.05), is(2).mul(stairs).mul(step(place.y, 0.12))));
    base.assign(mix(base, vec3(0.03, 0.045, 0.06), window));
    return mix(base, vec3(0.05, 0.055, 0.065), door);
  })();
  material.roughnessNode = mix(float(0.85), float(0.12), window);
  const lit = step(0.3, fract(floor(bay).mul(0.618)));
  material.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float')).mul(night.mul(2.4).add(0.35))
    .add(vec3(1, 0.72, 0.38).mul(window.mul(lit).mul(0.9).add(door.mul(0.7))).mul(night));
  return material;
}

const box = (w, h, d, x, y, z, hex, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, glow);

// Roof over the back of the stands, on masts, with a row of floodlights along its edge
function roofParts(sides) {
  const back = STANDS - 0.6, front = 9.5, parts = [], posts = [], lamps = [];
  const profile = [[front, ROOF[0]], [front, ROOF[0] + 0.55, BLUE], [back + 1.2, ROOF[1] + 0.3, WHITE], [back + 1.2, ROOF[1] - 0.1, BLUE], [front, ROOF[0], 0xc9cdd2]];
  for (const side of sides) {
    parts.push(sweep(side, profile));
    let last = -99;
    side.forEach((p, i) => {
      if (p.s - last < 7.5 && i !== side.length - 1) return;
      last = p.s;
      const at = (d, y) => [p.x + p.nx * d, y, p.z + p.nz * d];
      posts.push(bar(at(back, seatRows.at(-1).y + 1), at(back, ROOF[1]), 0.2, WHITE), bar(at(back, ROOF[1] - 0.2), at(front + 0.6, ROOF[0] + 0.05), 0.13, STEEL),
        bar(at(back, seatRows.at(-1).y + 1.6), at(front + 5.5, ROOF[0] + 0.45), 0.09, STEEL));
      const lamp = mergeGeometries([box(3.4, 0.75, 0.3, 0, 0, 0, NIGHT), ...[-1.25, -0.42, 0.42, 1.25].map((x) => box(0.66, 0.55, 0.06, x, 0, 0.17, 0xfff4dc, 2.2))]);
      lamps.push(lamp.rotateX(0.62).rotateY(Math.atan2(-p.nx, -p.nz)).translate(...at(front - 0.1, ROOF[0] - 0.28)));
    });
  }
  return [parts, posts, lamps];
}

function gateParts() {
  const parts = [], long = STANDS + 1;
  for (const end of [-1, 1]) {
    const x = (d) => X + end * (HALF_X + d);
    for (const side of [-1, 1]) {
      parts.push(box(3.2, 17, 3.2, x(STANDS + 0.2), 8.7, Z + side * (GATE + 1.6), BLUE), box(3.5, 0.5, 3.5, x(STANDS + 0.2), 17.3, Z + side * (GATE + 1.6), WHITE), box(0.12, 13, 0.35, x(STANDS + 1.86), 9.4, Z + side * (GATE + 1.6), 0x9fd0ff, 1.5));
      parts.push(box(1.4, 9, 1.4, x(1), 4.7, Z + side * (GATE + 0.75), BLUE));
    }
    parts.push(box(2.6, 5.4, GATE * 2 + 0.4, x(STANDS + 0.2), 11, Z, NIGHT), box(1.4, 6.4, GATE * 2 + 3, x(1), 10.8, Z, NIGHT));
    parts.push(box(long - 3, 0.4, GATE * 2 + 0.4, x(long / 2), 8.1, Z, DARK));
    for (const d of [5, 10, 15, 20]) parts.push(box(0.4, 0.12, 6, x(d), 7.85, Z, 0xfff0d0, 1.4));
    // Walls of the way in, so that nobody looks under the seats
    for (const side of [-1, 1]) parts.push(box(long, 8.6, 0.3, x(long / 2), 4.2, Z + side * (GATE + 0.1), NIGHT));
  }
  return parts;
}

// Flags along the roof
function flags(sides) {
  const posts = [], cloths = [];
  for (const side of sides) for (let i = 2; i < side.length - 1; i += 4) {
    const p = side[i], x = p.x + p.nx * STANDS, z = p.z + p.nz * STANDS;
    posts.push(bar([x, ROOF[1], z], [x, ROOF[1] + 5.4, z], 0.06, WHITE));
    cloths.push([x, ROOF[1] + 4.5, z, cloths.length % 2]);
  }
  return [posts, cloths];
}

function createStands(night) {
  const group = new THREE.Group(), sides = around(), profile = standProfile(), outer = facadeProfile(), material = standMaterial(night);
  const [roof, posts, lamps] = roofParts(sides), [poles, cloths] = flags(sides), solid = [...profile, ...outer.slice(1), [0, 0.2]];
  const add = (geometries, cast = true) => {
    const mesh = new THREE.Mesh(mergeGeometries(geometries.map((g) => (g.attributes.place ? g : withPlace(g)))), material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  for (const side of sides) add([sweep(side, profile), sweep(side, outer), cap(side[0], solid, false), cap(side.at(-1), solid, true)]);
  add([...roof, ...posts, ...poles]);
  add([...lamps, ...gateParts()]);
  return { group, cloths };
}

export { ROOF, createStands, sweep };
