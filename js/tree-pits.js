import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, clamp, cos, float, floor, fract, fwidth, length, max, min, mix, positionGeometry, positionWorld, select, sin, smoothstep, step, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import { tableNoise } from './tsl-materials.js';

const RIM = 0.17, DEEP = 0.085; // m: width of the paving stones round a pit, and how far its soil lies below them

const hash = (a, b, c) => fract(sin(a.mul(127.1).add(b.mul(311.7)).add(c.mul(74.7))).mul(43758.55));

// A flat piece that looks down into a hole with soil, edged with setts, bricks or slabs. Some have an iron grate.
// Pieces: see createSidewalkIron; `kind` is how it looks (0-1), plus 1 with a grate.
function treePitMaterial(seen) {
  const material = new THREE.MeshStandardNodeMaterial();
  const place = attribute('place', 'vec4'), size = attribute('size', 'vec3'), g = positionGeometry, c = cos(place.w), s = sin(place.w);
  const flat = vec2(g.x.mul(size.x), g.z.mul(size.y)), near = step(length(place.xyz.sub(cameraPosition)), seen);
  material.positionNode = vec3(flat.x.mul(c).add(flat.y.mul(s)), 0, flat.y.mul(c).sub(flat.x.mul(s))).mul(near).add(place.xyz);
  const p = varying(flat), half = varying(size.xy.mul(0.5)), turn = varying(vec2(c, s)), kind = varying(size.z);
  const look = fract(kind), grated = step(1, kind);
  const ray = positionWorld.sub(cameraPosition).normalize();
  const slope = vec2(ray.x.mul(turn.x).sub(ray.z.mul(turn.y)), ray.x.mul(turn.y).add(ray.z.mul(turn.x))).div(ray.y.negate().max(0.12));
  const wear = tableNoise(positionWorld.xz.mul(1.3)), fine = tableNoise(positionWorld.xz.mul(9));
  const pixel = max(fwidth(p.x), fwidth(p.y));

  // The stones: `u` along the edge, `v` from the outside in; those on the long sides run through at the corners
  const inX = half.x.sub(abs(p.x)), inZ = half.y.sub(abs(p.y)), side = step(inX, RIM), v = mix(inZ, inX, side), u = mix(p.x, p.y, side);
  const setts = step(look, 0.45), slabs = step(0.8, look), long = mix(mix(float(0.105), 0.44, slabs), 0.17, setts);
  const number = floor(u.div(long)), which = hash(number, side.add(step(0, mix(p.y, p.x, side)).mul(2)), floor(look.mul(977)));
  const along = fract(u.div(long)).sub(0.5).mul(long), out = vec2(abs(along).sub(long.mul(0.5)), abs(v.sub(RIM / 2)).sub(RIM / 2)).add(0.03);
  const edge = float(0.03).sub(length(max(out, 0)).add(min(max(out.x, out.y), 0))).sub(which.mul(0.006)).sub(fine.x.sub(0.5).mul(0.008));
  const far = smoothstep(0.02, 0.07, pixel), stone = mix(smoothstep(0.003, max(pixel, 0.004).add(0.004), edge), 0.85, far), bevel = smoothstep(0.024, 0.004, edge).mul(far.oneMinus());
  const inner = min(inX, inZ).sub(RIM), within = smoothstep(-0.004, 0.004, inner);

  // Down into the hole: a mound at the trunk, lowest along the stones; what lies past the stones is their wall
  const room = half.sub(RIM);
  const depthAt = (q) => smoothstep(0.16, 0.5, length(q)).mul(DEEP).add(0.012);
  const first = p.add(slope.mul(depthAt(p))), q = p.add(slope.mul(depthAt(clamp(first, room.negate(), room))));
  const past = max(abs(q.x).sub(room.x), abs(q.y).sub(room.y)), wall = smoothstep(0, 0.006, past), wallNear = min(room.x.sub(abs(q.x)), room.y.sub(abs(q.y))).max(0);

  const surface = Fn(() => {
    const granite = mix(vec3(0.125, 0.123, 0.12), vec3(0.3, 0.29, 0.275), which), brick = mix(vec3(0.16, 0.05, 0.03), vec3(0.33, 0.125, 0.075), which), blue = mix(vec3(0.085, 0.1, 0.115), vec3(0.16, 0.175, 0.185), which);
    const block = mix(mix(brick, blue, slabs), granite, setts).mul(fine.y.mul(0.5).add(0.72)).mul(wear.x.mul(0.4).add(0.8));
    const moss = smoothstep(0.5, 0.75, wear.y.add(fine.z.mul(0.25))), seam = mix(vec3(0.02, 0.017, 0.013), vec3(0.03, 0.055, 0.018), moss);
    const rim = mix(seam, block.mul(bevel.mul(0.35).oneMinus()), stone);
    // Soil with crumbs, chips of bark and a few fallen leaves
    const crumbs = tableNoise(q.add(look.mul(31)).mul(5.5)), small = tableNoise(q.add(look.mul(17)).mul(19));
    const soil = mix(vec3(0.016, 0.0105, 0.007), vec3(0.075, 0.05, 0.032), crumbs.x.mul(0.45).add(small.x.mul(0.55))).toVar();
    soil.assign(mix(soil, vec3(0.13, 0.082, 0.046).mul(small.z.add(0.35)), smoothstep(0.62, 0.72, small.y).mul(step(0.45, look))));
    soil.assign(mix(soil, mix(vec3(0.022, 0.05, 0.012), vec3(0.06, 0.1, 0.028), small.x), smoothstep(0.52, 0.72, crumbs.y.add(small.z.sub(0.5).mul(0.3))).mul(0.85)));
    const cell = q.div(0.21), id = floor(cell), dice = hash(id.x, id.y, floor(look.mul(613))), lean = dice.mul(40), at = fract(cell).sub(0.5).sub(vec2(hash(id.y, id.x, look), dice).sub(0.5).mul(0.5));
    const leaf = vec2(at.x.mul(cos(lean)).add(at.y.mul(sin(lean))).div(0.17), at.y.mul(cos(lean)).sub(at.x.mul(sin(lean))).div(0.09));
    soil.assign(mix(soil, mix(vec3(0.24, 0.12, 0.022), vec3(0.32, 0.24, 0.05), fract(dice.mul(7))), smoothstep(1, 0.75, length(leaf)).mul(step(0.8, dice)).mul(far.oneMinus())));
    const shade = smoothstep(-0.02, 0.13, wallNear).mul(0.7).add(0.3);
    const floorColor = mix(soil.mul(shade), block.mul(0.3).add(0.004), wall);
    // The grate: rings of slots around the trunk, in a square frame
    const r = length(p), rings = smoothstep(0.32, 0.42, abs(fract(r.div(0.062)).sub(0.5)).mul(2)), spokes = smoothstep(0.985, 0.992, abs(cos(p.y.atan(p.x).mul(4))));
    const bars = max(max(rings, spokes), step(inner, 0.05)).mul(step(0.27, r)), iron = mix(vec3(0.045, 0.04, 0.037), vec3(0.13, 0.07, 0.04), smoothstep(0.45, 0.8, wear.z.mul(0.6).add(fine.x.mul(0.4))));
    return mix(rim, mix(floorColor, iron, mix(bars, 0.6, far).mul(grated)), within);
  });
  material.colorNode = surface();
  material.roughnessNode = mix(float(0.8), 0.97, within);
  material.metalnessNode = float(0);
  // Rounded stones, and soil that is not flat
  const sideways = select(abs(along).sub(long.mul(0.5)).greaterThan(abs(v.sub(RIM / 2)).sub(RIM / 2)), vec2(0, 1), vec2(1, 0)); // x: across the edge, y: along it
  const lift = vec2(sideways.x.mul(step(v, RIM / 2).mul(2).sub(1)).negate(), sideways.y.mul(along.sign())).mul(bevel.mul(0.75));
  const outward = mix(p.y, p.x, side).sign(), tip = mix(vec2(lift.y, lift.x.mul(outward).negate()), vec2(lift.x.mul(outward).negate(), lift.y), side);
  const lumps = tableNoise(q.mul(11)).xy.sub(0.5).mul(1.1).mul(far.oneMinus()).add(q.mul(0.35)), bend = mix(tip, lumps, within);
  material.normalNode = transformNormalToView(vec3(bend.x.mul(turn.x).add(bend.y.mul(turn.y)), 1, bend.y.mul(turn.x).sub(bend.x.mul(turn.y)))).normalize();
  return material;
}

export { treePitMaterial };
