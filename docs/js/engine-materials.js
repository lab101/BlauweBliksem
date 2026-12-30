import * as THREE from 'three/webgpu';
import {
  abs, cameraPosition, cameraWorldMatrix, clamp, clearcoat, clearcoatNormalView, diffuseColor, diffuseContribution, dot, exp, float, fract, length, materialEmissive, max,
  metalness, mix, mrt, normalWorld, normalize, output, positionWorld, pow, property, renderGroup, roughness, screenCoordinate, select, specularF90, uniform, vec2, vec3, vec4
} from 'three/tsl';

// What the materials of the scene draw for the engine, in place of their finished light:
// solid and decal fill the G-buffer, forward gives light with some simple shading, for what is see-through

const KIND = { sky: 0, unlit: 1 / 3, leaf: 2 / 3, lit: 1 };
const shared = (value) => uniform(value).setGroup(renderGroup);

// The light for see-through things
const air = {
  sunWay: shared(new THREE.Vector3(0, 1, 0)),
  sunColor: shared(new THREE.Color()),
  sky: shared(new THREE.Color()),
  ground: shared(new THREE.Color()),
  fogColor: shared(new THREE.Color()),
  fogDensity: shared(0.0002),
  fogHeight: shared(900),
  farTone: shared(new THREE.Color()),
  farAway: shared(new THREE.Vector4(90, 420, 0, 0))
};

const gColor = property('vec4', 'gColor'), gNormal = property('vec4', 'gNormal'), gMaterial = property('vec4', 'gMaterial');

function gBufferOutputs() {
  const outputs = mrt({ output, gColor, gNormal, gMaterial });
  for (const name of ['output', 'gColor', 'gNormal', 'gMaterial']) outputs.setBlendMode(name, new THREE.BlendMode(THREE.MaterialBlending));
  return outputs;
}

let mode = null;

// Runs `build` with the materials set to draw for `next`
function drawFor(next, build) {
  const before = mode;
  mode = next;
  try {
    return build();
  } finally {
    mode = before;
  }
}

const isLit = (material) => !!(material.isMeshStandardNodeMaterial || material.isMeshStandardMaterial || material.isMeshLambertNodeMaterial || material.isMeshPhongNodeMaterial);

function emission(material) {
  if (material.emissiveNode) return vec3(material.emissiveNode);
  return material.emissive?.isColor ? vec3(materialEmissive) : vec3(0);
}

// Holes thinner than a pixel: without multisampling a pattern keeps as many pixels as it covers
function keepCovered(material) {
  const pattern = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));
  diffuseColor.a.lessThan(material.alphaTest > 0 ? 0.5 : pattern.mul(0.7).add(0.15)).discard();
}

// Leaves let light through, the trunk they share a material with does not
const leafOrNot = (material) => select(dot(material.translucencyNode, vec3(1)).greaterThan(1e-5), KIND.leaf, KIND.lit);

function intoGBuffer(material, builder) {
  if (material.alphaToCoverage && mode === 'solid') keepCovered(material);
  const lit = isLit(material), alpha = mode === 'decal' ? diffuseColor.a : float(1);
  const glow = lit ? emission(material) : diffuseColor.rgb;
  const kind = mode === 'sky' ? KIND.sky : !lit ? KIND.unlit : material.translucencyNode ? leafOrNot(material) : KIND.lit;
  const shade = builder.context.ambientOcclusion ?? float(1);
  gColor.assign(vec4(lit ? clamp(diffuseColor.rgb, 0, 1) : vec3(0), mode === 'decal' ? alpha : shade));
  // Paint with flakes under a smooth coat takes the coat's normal, which is the one that mirrors
  const smooth = material.useClearcoat && material.clearcoatNormalNode, normal = smooth ? vec3(cameraWorldMatrix.transformDirection(clearcoatNormalView)) : normalWorld;
  gNormal.assign(vec4(normal.mul(0.5).add(0.5), mode === 'decal' ? alpha : float(kind)));
  const coat = material.useClearcoat ? clearcoat : float(0);
  gMaterial.assign(vec4(lit ? roughness : float(1), lit ? metalness : float(0), coat, mode === 'decal' ? alpha : lit ? specularF90 : float(1)));
  return glow;
}

const haze = () => {
  const to = positionWorld.sub(cameraPosition), far = length(to), H = air.fogHeight;
  const ya = max(positionWorld.y, 0), yb = max(cameraPosition.y, 0), dy = yb.sub(ya), ea = exp(ya.div(H).negate());
  const density = select(abs(dy).greaterThan(1), ea.sub(exp(yb.div(H).negate())).mul(H).div(dy), ea);
  const tau = air.fogDensity.mul(far).mul(density);
  return float(1).sub(exp(tau.mul(tau).negate()));
};

function forward(material) {
  let light = diffuseColor.rgb;
  if (isLit(material)) {
    const view = normalize(cameraPosition.sub(positionWorld)), n = normalWorld;
    const around = mix(air.ground, air.sky, n.y.mul(0.5).add(0.5)).div(Math.PI), sun = max(dot(n, air.sunWay), 0).mul(0.5 / Math.PI);
    const edge = pow(float(1).sub(clamp(abs(dot(n, view)), 0, 1)), 5).mul(0.96).add(0.04).mul(float(1).sub(roughness));
    light = diffuseContribution.mul(around.add(air.sunColor.mul(sun))).add(air.sky.mul(edge)).add(emission(material));
  }
  if (material.fog !== true || mode === 'skyCube') return vec3(light);
  // Pale in the distance like the solid things, see LightMaterial.ts
  const { farTone, farAway } = air, away = max(length(positionWorld.sub(cameraPosition)).sub(farAway.x), 0);
  const pale = float(1).sub(exp(away.div(farAway.y).negate())).mul(farAway.w);
  light = material.blending === THREE.AdditiveBlending ? light.mul(float(1).sub(pale)) : mix(light, farTone, pale);
  return material.blending === THREE.AdditiveBlending ? light.mul(float(1).sub(haze())) : mix(light, air.fogColor, haze());
}

let patched = false;
function patchMaterials() {
  if (patched) return;
  patched = true;
  const { setupLighting, setupFog } = THREE.NodeMaterial.prototype;
  THREE.NodeMaterial.prototype.setupLighting = function (builder) {
    if (!mode) return setupLighting.call(this, builder);
    if (mode === 'forward' || mode === 'skyCube') return forward(this);
    if (mode === 'shadow') return vec3(0);
    return intoGBuffer(this, builder);
  };
  THREE.NodeMaterial.prototype.setupFog = function (builder, node) {
    return mode ? node : setupFog.call(this, builder, node);
  };
}

const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
// Closes the shop windows once what stands behind them is drawn: only their depth
const windowCover = new THREE.MeshBasicNodeMaterial({ colorWrite: false });

const plainShadows = new Map(), shadowMaterials = new WeakMap();

// The material that casts the shadow of `source`. Those that neither move their corners nor have holes share one
function shadowMaterial(renderer, source) {
  let entry = shadowMaterials.get(source);
  if (entry?.version === source.version) return entry.material;
  const { colorNode, depthNode, positionNode } = renderer._getShadowNodes(source), side = source.shadowSide ?? SHADOW_SIDE[source.side];
  const plain = !colorNode && !positionNode && !depthNode;
  let material = plain ? plainShadows.get(side) : null;
  if (!material) {
    material = new THREE.NodeMaterial();
    material.name = plain ? 'Shadow' : `Shadow ${source.name || source.type}`;
    material.lights = false;
    material.fog = false;
    material.side = side;
    if (plain) {
      material.fragmentNode = vec4(0);
      plainShadows.set(side, material);
    } else {
      if (colorNode) {
        material.colorNode = colorNode;
        material.transparent = source.transparent;
        material.blending = THREE.NoBlending;
        material.alphaTest = source.alphaTest;
      } else material.fragmentNode = vec4(0);
      if (positionNode) material.positionNode = positionNode;
    }
  }
  entry = { material, version: source.version };
  shadowMaterials.set(source, entry);
  return material;
}

export { KIND, air, gBufferOutputs, drawFor, patchMaterials, shadowMaterial, windowCover };
