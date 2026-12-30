import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, cos, exp, float, floor, fract, fwidth, length, max, min, mix, mod, positionGeometry, positionWorld, sin, smoothstep, step, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import { KIND } from './sidewalk-finds.js';
import { tableNoise } from './tsl-materials.js';

const SEEN = 95, MOVED = 12, CELL = 48; // m
const ROOM = 2000; // pieces near the camera

// Drains, gratings, sewer covers and turf: flat, but one looks down between the bars. One draw for all
function ironMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ alphaTest: 0.5, side: THREE.DoubleSide });
  const place = attribute('place', 'vec4'), size = attribute('size', 'vec3'), g = positionGeometry;
  const kind = varying(size.z), upright = step(abs(size.z.sub(KIND.inlet)), 0.4), is = (k) => step(abs(kind.sub(k)), 0.4);
  const c = cos(place.w), s = sin(place.w);
  // Across (x) and along (z) the piece; an inlet stands up in the curb
  const flat = vec3(g.x.mul(size.x), 0, g.z.mul(size.y)), stands = vec3(g.z.mul(size.y), g.x.mul(size.x).negate(), 0), at = mix(flat, stands, upright);
  const near = step(length(place.xyz.sub(cameraPosition)), SEEN);
  material.positionNode = vec3(at.x.mul(c).add(at.z.mul(s)), at.y, at.z.mul(c).sub(at.x.mul(s))).mul(near).add(place.xyz);
  const p = varying(vec2(g.x.mul(size.x), g.z.mul(size.y))), half = varying(vec2(size.x, size.y).mul(0.5)), turn = varying(vec2(c, s)), grain = varying(place.x.add(place.z)), low = varying(place.y);
  const ray = positionWorld.sub(cameraPosition).normalize();
  const slope = vec2(ray.x.mul(turn.x).sub(ray.z.mul(turn.y)), ray.x.mul(turn.y).add(ray.z.mul(turn.x))).div(ray.y.negate().max(0.06));
  const wear = tableNoise(positionWorld.xz.mul(1.7)), fine = tableNoise(positionWorld.xz.mul(11));

  // Bars `pitch` apart: how much of one is here (x), and how light it is down the gap (y)
  const bars = (u, tilt, pitch, wide) => {
    const f = fract(u.div(pitch)).mul(pitch), pixel = fwidth(u), far = smoothstep(pitch * 0.25, pitch * 0.8, pixel);
    const bar = smoothstep(wide * 0.5 + 0.004, wide * 0.5 - 0.004, abs(f.sub(wide * 0.5)));
    const wall = mix(f.sub(wide), float(pitch).sub(f), step(0, tilt)).max(0), depth = wall.div(abs(tilt).max(0.02));
    return vec2(mix(bar, float(wide / pitch), far), exp(depth.mul(-11)));
  };

  const surface = Fn(() => {
    const steel = mix(vec3(0.05, 0.048, 0.046), vec3(0.115, 0.11, 0.104), fine.x);
    const rust = mix(vec3(0.075, 0.03, 0.013), vec3(0.17, 0.075, 0.03), fine.y);
    const iron = mix(steel, rust, smoothstep(0.42, 0.72, wear.x.mul(0.6).add(fine.z.mul(0.4)))).toVar();
    // Gratings: long bars with a cross bar now and then, in a frame
    const wideBars = bars(p.y.add(half.y), slope.y, 0.082, 0.03), slimBars = bars(p.x.add(half.x), slope.x, 0.046, 0.013), row = mix(slimBars, wideBars, is(KIND.drain));
    const cross = max(bars(p.x.add(half.x), slope.x, 0.28, 0.03).x.mul(is(KIND.drain)), bars(p.y.add(half.y), slope.y, 0.3, 0.012).x.mul(is(KIND.grating)));
    const rim = min(half.x.sub(abs(p.x)), half.y.sub(abs(p.y))), frame = step(rim, 0.032), seam = smoothstep(0.03, 0.036, rim).mul(smoothstep(0.044, 0.038, rim));
    const solid = max(max(row.x, cross), frame), litter = smoothstep(0.62, 0.7, wear.y.mul(0.5).add(fine.x.mul(0.5))).mul(0.03);
    const down = iron.mul(row.y.mul(0.5)).add(vec3(0.004, 0.0035, 0.003)).add(vec3(litter, litter.mul(0.85), litter.mul(0.5)));
    const grate = mix(down, iron.mul(1.15), solid).mul(seam.mul(0.6).oneMinus());
    // A round cover: a waffle of studs inside two rings, two holes for the hook
    const r = length(p), stud = smoothstep(0.013, 0.019, abs(fract(p.x.div(0.062)).sub(0.5).mul(0.062))).mul(smoothstep(0.013, 0.019, abs(fract(p.y.div(0.062)).sub(0.5).mul(0.062))));
    const ring = smoothstep(0.014, 0.008, abs(r.sub(0.215))), edge = smoothstep(0.283, 0.289, r), gap = smoothstep(0.007, 0.003, abs(r.sub(0.312)));
    const raised = max(max(stud.mul(step(r, 0.275)), ring), edge), hole = smoothstep(0.02, 0.016, length(vec2(abs(p.x).sub(0.16), p.y)));
    const cover = mix(iron.mul(0.42), iron.mul(1.2), raised).mul(gap.mul(0.85).oneMinus()).mul(hole.mul(0.9).oneMinus());
    // Turf: grass, thin and brown in places
    const turf = mix(mix(vec3(0.02, 0.05, 0.012), vec3(0.055, 0.105, 0.026), fine.x), mix(vec3(0.05, 0.034, 0.02), vec3(0.085, 0.06, 0.035), fine.y), smoothstep(0.5, 0.7, wear.y.mul(0.6).add(fine.z.mul(0.4))));
    // The mouth in the curb under an iron lintel
    const lintel = step(p.x, half.x.negate().add(0.035)), mouth = mix(vec3(0.003), iron, lintel);
    // A shallow hole: a broken rim, gravel and dirt at the bottom, dark where the near wall hides it
    const bowl = length(p.div(half)).add(wear.x.sub(0.5).mul(0.5)).add(fine.x.sub(0.5).mul(0.22)), deep = smoothstep(0.86, 0.5, bowl);
    const look = tableNoise(positionWorld.xz.add(vec2(slope.x.mul(turn.x).add(slope.y.mul(turn.y)), slope.y.mul(turn.x).sub(slope.x.mul(turn.y))).mul(deep.mul(0.05))).mul(7));
    const gravel = mix(vec3(0.012, 0.011, 0.01), vec3(0.13, 0.115, 0.095), smoothstep(0.4, 0.75, look.x.mul(0.5).add(look.y.mul(0.5))));
    const pothole = mix(vec3(0.075, 0.072, 0.068).mul(fine.z.mul(0.8).add(0.4)), gravel.mul(0.55), deep).mul(smoothstep(0.0, 0.12, abs(bowl.sub(0.8))).mul(0.75).add(0.25));
    // Newer asphalt, black or already greying, sealed with tar all round
    const age = fract(grain.mul(3.7)), fresh = mix(vec3(0.013, 0.013, 0.014), vec3(0.062, 0.06, 0.057), age.mul(age)).mul(fine.x.mul(0.7).add(0.65)).mul(wear.y.mul(0.5).add(0.75));
    const patch = mix(vec3(0.004), fresh, smoothstep(0.03, 0.05, rim.sub(fine.y.mul(0.025))));
    // Steel doors with a tread of small diamonds
    const tread = vec2(p.x.add(p.y), p.x.sub(p.y)).div(0.085), lozenge = smoothstep(0.36, 0.3, max(abs(fract(tread.x).sub(0.5)).mul(mix(1, 2.4, step(0.5, fract(floor(tread.x).add(floor(tread.y)).mul(0.5))))), abs(fract(tread.y).sub(0.5)).mul(mix(2.4, 1, step(0.5, fract(floor(tread.x).add(floor(tread.y)).mul(0.5)))))));
    const leaves = smoothstep(0.006, 0.011, abs(p.y)).mul(smoothstep(0.004, 0.008, abs(rim.sub(0.06)))), hatch = mix(iron.mul(1.1), vec3(0.2, 0.195, 0.185), lozenge.mul(0.6).mul(wear.x.add(0.3))).mul(leaves.mul(0.85).add(0.15));
    const road = pothole.mul(is(KIND.pothole)).add(patch.mul(is(KIND.patch))).add(hatch.mul(is(KIND.hatch)));
    return road.add(grate.mul(is(KIND.drain).add(is(KIND.grating))).add(cover.mul(is(KIND.cover)).mul(mix(1.7, 1, step(0.1, low)))).add(turf.mul(is(KIND.turf))).add(mouth.mul(is(KIND.inlet))));
  });
  material.colorNode = surface();
  const hole = length(p.div(half)).add(wear.x.sub(0.5).mul(0.5)).add(fine.x.sub(0.5).mul(0.22));
  const ragged = min(half.x.sub(abs(p.x)), half.y.sub(abs(p.y))).sub(fine.z.mul(0.16));
  material.opacityNode = mix(mix(float(1), step(length(p), 0.355), is(KIND.cover)), step(0, ragged), is(KIND.turf)).mul(mix(1, step(hole, 0.98), is(KIND.pothole)));
  const earth = is(KIND.turf).add(is(KIND.pothole)).add(is(KIND.patch));
  material.roughnessNode = mix(float(0.62), 0.95, earth).add(fine.y.sub(0.5).mul(0.3));
  material.metalnessNode = mix(float(0.35), 0, earth);
  // Studs catch the light on their sides
  const studs = vec2(sin(p.x.mul(6.2832 / 0.062)), sin(p.y.mul(6.2832 / 0.062))).mul(is(KIND.cover)).mul(step(length(p), 0.275)).mul(smoothstep(0.03, 0.008, fwidth(p.x))).mul(0.35);
  // The walls of a pothole lean inwards
  const wall = p.div(length(p).max(0.01)).mul(smoothstep(0.55, 0.75, hole)).mul(smoothstep(1, 0.8, hole)).mul(is(KIND.pothole)).mul(-0.8), waffle = studs.add(wall);
  const normal = vec3(waffle.x.mul(turn.x).add(waffle.y.mul(turn.y)), 1, waffle.y.mul(turn.x).sub(waffle.x.mul(turn.y)));
  material.normalNode = transformNormalToView(mix(normal, vec3(turn.y, 0, turn.x), is(KIND.inlet))).normalize();
  return material;
}

// Returns { mesh, update(eye) }
// pieces: [{ kind, x, y, z, yaw, wide, long }]; `seen` m away they are gone
function createSidewalkIron(pieces, material = ironMaterial(), seen = SEEN) {
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), geometry = new THREE.InstancedBufferGeometry(), cells = new Map();
  const key = (x, z) => x * 100003 + z;
  for (const piece of pieces) {
    const k = key(Math.floor(piece.x / CELL), Math.floor(piece.z / CELL));
    if (cells.has(k)) cells.get(k).push(piece); else cells.set(k, [piece]);
  }
  geometry.setIndex(plane.index);
  for (const name of ['position', 'normal']) geometry.setAttribute(name, plane.attributes[name]);
  const own = (name, size) => {
    const data = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, data);
    return data;
  };
  const place = own('place', 4), size = own('size', 3);
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'SidewalkIron';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  let lastX = Infinity, lastZ = Infinity;
  function update({ x, z }) {
    if (Math.hypot(x - lastX, z - lastZ) < MOVED) return;
    lastX = x;
    lastZ = z;
    let n = 0;
    const reach = seen + MOVED;
    for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
      for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
        for (const piece of cells.get(key(cx, cz)) || []) {
          if (n >= ROOM || Math.hypot(piece.x - x, piece.z - z) > reach) continue;
          place.setXYZW(n, piece.x, piece.y, piece.z, piece.yaw);
          size.setXYZ(n++, piece.wide, piece.long, piece.kind);
        }
      }
    }
    geometry.instanceCount = n;
    for (const data of [place, size]) {
      data.clearUpdateRanges();
      data.addUpdateRange(0, n * data.itemSize);
      data.needsUpdate = true;
    }
  }
  return { mesh, update };
}

export { createSidewalkIron };
