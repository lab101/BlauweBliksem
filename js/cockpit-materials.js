import * as THREE from 'three/webgpu';
import {
  Fn, abs, array, attribute, clamp, float, int, log2, max, mix, normalGeometry, normalView, positionGeometry, positionView, positionViewDirection, select, smoothstep, step,
  texture, transformNormalToView, uniform, uv, vec2, vec3
} from 'three/tsl';
import { SIZE, TILE, skinTexture } from './cockpit-skins.js';
import { printTexture } from './cockpit-prints.js';
import { seenBehind } from './cockpit-mirror.js';

const PIXEL = 0.0012; // rad a pixel is wide, near enough
const FILL = vec3(0.115, 0.108, 0.1); // the light that comes in through all the windows and goes around

// Covers a part with its tile, seen straight on from the side it faces most
function covered(skin, gloss) {
  const map = skinTexture(), n = abs(normalGeometry), p = positionGeometry, layer = int(skin.mul(16).add(0.5));
  const onTop = step(max(n.x, n.z), n.y), onSide = step(n.z, n.x).mul(onTop.oneMinus());
  const place = mix(mix(p.xy, p.zy, onSide), p.xz, onTop), size = array(TILE.map((m) => float(m))).element(layer);
  const slant = max(abs(normalView.dot(positionViewDirection)), 0.22), level = log2(positionView.z.negate().mul(PIXEL * SIZE).div(size.mul(slant))).max(0);
  const found = texture(map, place.div(size)).depth(layer).level(level).toVar(), lean = found.xy.sub(0.5).mul(select(layer.equal(0), gloss.oneMinus().mul(1.5), 1.5)); // polished metal is smooth
  const along = mix(mix(vec3(1, 0, 0), vec3(0, 0, 1), onSide), vec3(1, 0, 0), onTop), up = mix(vec3(0, 1, 0), vec3(0, 0, 1), onTop);
  return { shade: found.z.mul(1.5), dull: found.w, normal: transformNormalToView(normalGeometry.add(along.mul(lean.x)).add(up.mul(lean.y)).normalize()) };
}

// night: 0..1 node. paint, reflection of what lies behind: see Cockpits
function createCockpitMaterials(night) {
  const lamps = mix(float(1), float(0.3), night); // the roof keeps the street lamps out
  const solid = new THREE.MeshStandardNodeMaterial(), tint = attribute('tint', 'vec4'), finish = attribute('finish', 'vec4');
  const cover = covered(finish.z, finish.x), own = tint.xyz.mul(tint.xyz), glow = finish.y.mul(4), shaded = own.mul(cover.shade).toVar();
  solid.colorNode = shaded.mul(lamps).mul(tint.w.mul(0.45).add(0.55));
  solid.normalNode = cover.normal;
  solid.roughnessNode = clamp(mix(float(0.95), float(0.12), finish.x).add(cover.dull.sub(0.5).mul(0.35)), 0.06, 1);
  solid.metalnessNode = finish.x.sub(0.6).mul(1.6).clamp(0, 0.7);
  solid.aoNode = tint.w;
  solid.emissiveNode = own.mul(glow).mul(night.mul(0.55).add(0.4)).add(shaded.mul(FILL).mul(tint.w));

  // Lettering, screens and dials from one sheet
  const print = new THREE.MeshStandardNodeMaterial(), seen = texture(printTexture(), uv()), lit = attribute('lit', 'float');
  print.colorNode = seen.rgb.mul(0.6);
  print.roughnessNode = float(0.32);
  print.emissiveNode = seen.rgb.mul(lit.mul(night.mul(0.5).add(0.5)).add(0.1));
  print.alphaTest = 0.5;
  print.opacityNode = seen.a;

  // What drives behind is not drawn, only the street
  const mirror = new THREE.MeshStandardNodeMaterial({ roughness: 0.2 }), paint = uniform(new THREE.Color());
  mirror.colorNode = vec3(0.004);
  mirror.emissiveNode = Fn(() => {
    const at = uv(), kind = attribute('lit', 'float'), out = abs(at), street = seenBehind().toVar();
    // Inside: the back window and the head rests before it. Outside: a strip of one's own car
    const window = smoothstep(0.03, 0, out.x.mul(0.95).add(at.y.mul(0.09)).sub(0.8)).mul(smoothstep(0.05, 0, out.y.sub(0.66)));
    const rests = smoothstep(0.03, 0, vec2(out.x.sub(0.42).div(0.17), at.y.add(0.62).div(0.42)).length().sub(1).mul(0.3));
    const cabin = mix(vec3(0.014), street.mul(0.9), window.mul(rests.oneMinus()));
    const flank = smoothstep(0.02, 0, at.x.sub(at.y.mul(0.08)).add(0.72));
    return select(kind.greaterThan(0.5), cabin, mix(street, paint.mul(0.32).add(0.01), flank)).mul(smoothstep(1, 0.93, max(out.x, out.y)).mul(0.7).add(0.3));
  })();

  const body = new THREE.MeshStandardNodeMaterial({ roughness: 0.3 });
  body.colorNode = paint;
  return { solid, print, mirror, body, paint };
}

export { createCockpitMaterials };
