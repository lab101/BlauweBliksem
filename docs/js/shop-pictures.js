import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, clamp, float, floor, log2, max, mix, mod, normalize, positionLocal, round, sqrt, step, texture, vec2, vec3, vec4 } from 'three/tsl';
import { SHOP_KINDS, DOOR_SPACE } from './shop-kinds.js';
import { goodsTexture } from './shop-textures.js';
import { shopDisplay, BAYS, BAY } from './shop-displays.js';

// Every kind of shop window baked into one picture: what one sees of them from further away than the models show
const ACROSS = 4, WIDE = 512, HIGH = 176, SCALE = 62; // pixels, and pixels per metre
const UNDER = 0.13; // m below the shop's floor where a picture starts
const DEPTH = 0.75; // m behind the glass where it seems to stand
const FLOOR = 0.22, SOFTEST = 4;
const DOWN = Math.ceil(SHOP_KINDS.length / ACROSS);

let target;
function pictures() {
  target ??= new THREE.RenderTarget(ACROSS * WIDE, DOWN * HIGH, {
    samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4
  });
  return target;
}

// The light on the goods, by the way they face (n: along the window, up, out to the street) and how far in they stand
const goodsLight = (n, into) => max(n.y, 0).mul(0.5).add(max(n.z, 0).mul(0.42)).add(abs(n.x).mul(0.16)).add(0.55)
  .mul(mix(1, 0.7, into.sub(0.6).div(2.6).clamp(0, 1).smoothstep(0, 1)));

function bakeShopPictures(renderer) {
  const material = new THREE.MeshBasicNodeMaterial();
  const paint = attribute('goodsColor', 'vec4'), bay = round(paint.w.mul(255 / 30).sub(1));
  // Only the bays along the window: the counter in the middle depends on the shop's width
  material.positionNode = vec3(positionLocal.x.add(bay.add(0.5).sub(BAYS / 2).mul(BAY)), positionLocal.y.sub(step(bay, -0.5).mul(5000)), positionLocal.z);
  const look = paint.rgb.mul(paint.rgb).mul(texture(goodsTexture(), attribute('goodsUv', 'vec2')).rgb);
  const lit = look.mul(goodsLight(normalize(attribute('goodsNormal', 'vec4').xyz), positionLocal.z.negate()));
  material.outputNode = vec4(sqrt(clamp(lit, 0, 1)), 1);

  const scene = new THREE.Scene(), mesh = new THREE.Mesh(shopDisplay(0), material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const half = WIDE / SCALE / 2, camera = new THREE.OrthographicCamera(-half, half, HIGH / SCALE - UNDER, -UNDER, 0, 6);
  camera.position.z = 1;
  camera.updateMatrixWorld();

  const picture = pictures(), before = { target: renderer.getRenderTarget(), mrt: renderer.getMRT(), autoClear: renderer.autoClear, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
  renderer.setMRT(null);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  picture.scissorTest = true;
  SHOP_KINDS.forEach((_, row) => {
    const x = (row % ACROSS) * WIDE, y = Math.floor(row / ACROSS) * HIGH;
    picture.viewport.set(x, y, WIDE, HIGH);
    picture.scissor.set(x, y, WIDE, HIGH);
    mesh.geometry = shopDisplay(row);
    renderer.setRenderTarget(picture);
    if (!row) renderer.clear();
    renderer.render(scene, camera);
  });
  renderer.setRenderTarget(before.target);
  renderer.setMRT(before.mrt);
  renderer.setClearColor(before.color, before.alpha);
  renderer.autoClear = before.autoClear;
}

/**
 * What stands in the window of a shop of kind `row`, as a vec4: colour and how much of the room behind it covers.
 * x, y: place on the glass in metres; slope: how far the view moves sideways and up for each metre into the shop;
 * width: of the shop; right: 1 with its door on the right; footprint: metres per pixel
 */
const shopPicture = Fn(([row, x, y, slope, width, right, footprint]) => {
  const from = mix(DOOR_SPACE, 0.18, right), span = width.sub(DOOR_SPACE + 0.18);
  const bays = clamp(round(span.div(BAY)), 1, BAYS);
  const at = x.add(slope.x.mul(DEPTH)).sub(from).div(span), up = y.add(slope.y.mul(DEPTH)).sub(FLOOR - UNDER);
  const inside = step(0, at).mul(step(at, 1)).mul(step(0, up)).mul(step(up, HIGH / SCALE));
  const px = at.clamp(0, 1).mul(bays).sub(BAYS / 2).mul(BAY * SCALE).add(WIDE / 2), py = float(HIGH).sub(up.clamp(0, HIGH / SCALE).mul(SCALE));
  const cell = vec2(mod(row, ACROSS).mul(WIDE).add(px), floor(row.div(ACROSS)).mul(HIGH).add(py));
  const found = texture(pictures().texture, cell.div(vec2(ACROSS * WIDE, DOWN * HIGH))).level(log2(max(footprint.mul(SCALE), 1)).min(SOFTEST));
  const color = found.rgb.div(max(found.a, 0.02));
  return vec4(color.mul(color), found.a.mul(inside));
});

export { pictures, bakeShopPictures, shopPicture, goodsLight };
