import * as THREE from 'three/webgpu';
import { Fn, If, abs, attribute, color, float, mix, normalGeometry, positionGeometry, positionView, smoothstep, step, texture, uv, varying, vec2, vec3 } from 'three/tsl';
import { objectViewRay, viewRayDerivatives } from './cars.js';
import { tableNoise } from './tsl-materials.js';

// Building blocks of the working vehicles: every part has its colour, its kind of lamp or its place on a sheet of
// lettering, so that a whole vehicle takes one draw. Nose to +z, left is +x.
const LAMP = { none: 0, brake: 1, left: 2, right: 3, head: 4, glass: 5, marker: 6, chrome: 7, matt: 8, gloss: 9, strip: 10 };

const PAINT = -1; // instead of a colour: the paint of each vehicle

const tinted = new THREE.Color();
// sheet: [u, v, width, height] on the lettering. All other parts lie beside it, by their kind of lamp
function part(shape, tint, lamp = LAMP.none, sheet = null) {
  const flat = shape.index ? shape.toNonIndexed() : shape, clean = new THREE.BufferGeometry(), { position, normal, uv: at } = flat.attributes, n = position.count;
  if (tint === PAINT) tinted.setRGB(-1, -1, -1);
  else tinted.set(tint);
  const colors = new Float32Array(n * 3), place = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    tinted.toArray(colors, i * 3);
    if (sheet) place.set([sheet[0] + at.getX(i) * sheet[2], sheet[1] + at.getY(i) * sheet[3]], i * 2);
    else place.set([-1 - lamp, 0], i * 2);
  }
  clean.setAttribute('position', position);
  clean.setAttribute('normal', normal);
  clean.setAttribute('tint', new THREE.BufferAttribute(colors, 3));
  clean.setAttribute('uv', new THREE.BufferAttribute(place, 2));
  return clean;
}
const box = (x, y, z, w, h, d, tint, lamp) => part(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tint, lamp);
const disc = (x, y, z, r, d, tint, lamp) => part(new THREE.CylinderGeometry(r, r, d, 18).rotateX(Math.PI / 2).translate(x, y, z), tint, lamp);
// A printed panel that faces +z turned by `turn`
const label = (w, h, x, y, z, turn, sheet, tint = 0xffffff) => part(new THREE.PlaneGeometry(w, h).rotateY(turn).translate(x, y, z), tint, LAMP.none, sheet);
// An outline of [z, y] seen from the side, `half` to both sides with round edges
function slab(outline, half, r, segments = 14) {
  return new THREE.ExtrudeGeometry(outline, { depth: (half - r) * 2, bevelSize: r, bevelThickness: r, bevelOffset: -r * 0.4, bevelSegments: 4, curveSegments: segments }).rotateY(-Math.PI / 2).translate(half - r, 0, 0);
}

// carState per vehicle: brake, left and right indicator (see traffic.js). dirty: height (m) up to which the road shows.
// cabin(o, d, hash): what the glass shows. looks: the sheet holds this many liveries, the first on top; carState.w says
// which one, as its remainder. painted: vehicles have a paintColor
function createFleetMaterial(sheet, dirty = 1.1, cabin = null, { looks = 1, painted = false } = {}) {
  const material = new THREE.MeshPhysicalNodeMaterial({ clearcoat: 0.6, clearcoatRoughness: 0.15 });
  const at = uv(), state = varying(attribute('carState', 'vec4')), code = at.x.negate().sub(1);
  const is = (k) => step(abs(code.sub(k)), 0.25), printed = step(-0.5, at.x);
  const look = varying(attribute('carState', 'vec4').w.mod(looks)).add(0.5).floor();
  const seen = texture(sheet, looks > 1 ? vec2(at.x, at.y.add(looks - 1).sub(look).div(looks)) : at);
  const p = positionGeometry, flat = vec2(p.x.add(p.z), p.y), blot = tableNoise(flat.mul(0.9)), fine = tableNoise(flat.mul(5.5)), runs = tableNoise(vec2(p.x.add(p.z).mul(3.2), p.y.mul(0.22)));
  const bright = is(LAMP.chrome), dull = is(LAMP.matt), clean = is(LAMP.glass).add(is(LAMP.head)).add(is(LAMP.strip)).min(1).oneMinus();
  // Road dirt from below, rain streaks down the sides, stone chips on the nose
  const splash = smoothstep(dirty * 1.25, dirty * 0.3, p.y.add(blot.x.sub(0.5).mul(0.7))).mul(fine.x.mul(0.35).add(0.32));
  const streaks = smoothstep(0.56, 0.8, runs.y).mul(0.16).mul(step(abs(normalGeometry.y), 0.5)), dirt = splash.max(streaks).mul(clean).mul(bright.mul(0.5).oneMinus());
  const chips = smoothstep(0.73, 0.77, fine.z).mul(smoothstep(1.7, 0.6, p.y)).mul(step(0.5, normalGeometry.z)).mul(printed.oneMinus()).mul(0.45);
  const own = varying(attribute('tint', 'vec3')), tint = painted ? mix(own, varying(attribute('paintColor', 'vec3')), step(own.x, -0.5)) : own;
  const base = mix(tint, color(0x4c4844), chips);
  // Lettering without cover shows the panel under it in the colour of its tint
  const paint = mix(mix(base, seen.rgb.div(seen.a.max(0.01)), printed.mul(seen.a)), color(0x3a3630), dirt);
  material.colorNode = cabin ? Fn(() => {
    const ray = viewRayDerivatives(p), shown = vec3(paint).toVar(), away = positionView.z.negate();
    If(is(LAMP.glass).greaterThan(0.5).and(away.lessThan(45)), () => { shown.assign(mix(cabin(p, objectViewRay(ray), varying(attribute('carState', 'vec4').w.mul(0.0137).fract())), paint, smoothstep(35, 45, away))); });
    return shown;
  })() : paint;
  material.roughnessNode = mix(mix(mix(mix(float(0.42), 0.06, is(LAMP.glass).max(is(LAMP.gloss))), 0.16, bright), 0.82, dull), 0.75, dirt);
  material.metalnessNode = bright.mul(0.85).mul(dirt.oneMinus());
  material.clearcoatNode = float(0.6).mul(dull.max(bright).oneMinus()).mul(dirt.mul(0.8).oneMinus());
  material.emissiveNode = Fn(() => {
    const amber = is(LAMP.left).mul(state.y).add(is(LAMP.right).mul(state.z));
    return vec3(1, 0.42, 0.03).mul(amber.mul(7).add(is(LAMP.marker).mul(0.5)))
      .add(vec3(1, 0.02, 0.01).mul(is(LAMP.brake).mul(state.x.mul(2.6).add(0.25))))
      .add(vec3(0.9, 0.93, 1).mul(is(LAMP.head).mul(0.8).add(is(LAMP.strip).mul(1.5))));
  })();
  return material;
}

function lettering(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  return map;
}

export { LAMP, PAINT, part, box, disc, label, slab, createFleetMaterial, lettering };
