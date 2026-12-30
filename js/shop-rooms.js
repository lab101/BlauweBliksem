import * as THREE from 'three/webgpu';
import { Discard, Fn, abs, attribute, cameraPosition, cos, dot, float, fract, mat3, max, mix, positionLocal, positionWorld, screenCoordinate, sin, smoothstep, step, texture, transformNormalToView, uniform, varying, vec2, vec3 } from 'three/tsl';
import { DOOR_SPACE, SHOP_KINDS, kindOf, doorRight } from './shop-kinds.js';
import { goodsTexture } from './shop-textures.js';
import { shopDisplay, BAYS, BAY } from './shop-displays.js';
import { personShape, crowd, stroll, PER_SHOP } from './shop-people.js';
import { goodsLight } from './shop-pictures.js';
import { cityUniforms, shopGlass } from './tsl-materials.js';

const CELL = 32, SHOPS = 48; // m; how many shops at once show what is in them
const NEAR = 80, CLEAR = 0.65; // m: from where the models take over from the picture of the window (shop-pictures.js), and the part of that where they are there in full
const PEOPLE = 78, PEOPLE_CLEAR = 45;
const BEHIND = 70; // m that a shop behind the camera counts as further away
const RISE = 0.6; // s it takes at least to come up in sight
const GROUND = 0.22, FLOATS = 28;

/**
 * Makes `material` show what stands behind a shop window, lit by the shop and seen through its glass. It is drawn in
 * place of the glass, so it carries the reflection too. shop: x width, y lit, z kind, w how far it has come up (0..1);
 * glass: x, y the middle of the window (world x, z), z, w its way out to the street; look: its colour; way: its normal
 */
function behindGlass(material, { shop, glass, look, way }) {
  const out = vec3(glass.z, 0, glass.w);
  const seen = Fn(() => {
    const right = vec3(glass.w, 0, glass.z.negate()), middle = vec3(glass.x, 0, glass.y);
    const ray = positionWorld.sub(cameraPosition), start = cameraPosition.sub(middle);
    const before = dot(start, out), across = dot(start, right).add(dot(ray, right).mul(before.div(max(dot(ray, out).negate(), 0.001))));
    // Only through its own window, not through that of the shop round the corner, and at first only specks of it
    const speck = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));
    Discard(before.lessThan(0.02).or(abs(across).greaterThan(shop.x.mul(0.5))).or(speck.greaterThanEqual(shop.w.mul(2.2))));
    const { sheen, reflected } = shopGlass(ray.normalize(), out);
    const n = way.normalize(), into = dot(positionWorld.sub(middle), out).negate();
    const lit = look.mul(goodsLight(vec3(dot(n, right), n.y, dot(n, out)), into)).mul(mix(0.45, 1, shop.y)).mul(float(1).sub(sheen)).toVar();
    return mat3(lit, lit.mul(shop.y).mul(0.55).mul(max(cityUniforms.uInteriorGlow, 0.62)).add(reflected), vec3(0));
  })().toVar();
  material.colorNode = seen.element(0);
  material.emissiveNode = seen.element(1);
  material.normalNode = transformNormalToView(vec3(0, 0, 1));
  material.roughness = 0.08;
  material.userData.shop = 'room';
  material.metalness = 0;
  return material;
}

const picture = () => texture(goodsTexture(), attribute('goodsUv', 'vec2')).rgb;
const across = (n, turn) => vec3(n.x.mul(cos(turn)).add(n.z.mul(sin(turn))), n.y, n.z.mul(cos(turn)).sub(n.x.mul(sin(turn))));

function displayMaterial() {
  const own = (key) => uniform(new THREE.Vector4()).onObjectUpdate(({ object }, self) => self.value.copy(object.userData[key]));
  const shop = own('shop'), glass = own('glass'), rows = own('rows'); // rows: how many bays, how far apart, and their middle
  const material = new THREE.MeshStandardNodeMaterial();
  const paint = attribute('goodsColor', 'vec4'), bay = paint.w.mul(255 / 30).sub(1).round(), n = attribute('goodsNormal', 'vec4').xyz;
  const stretch = rows.y.div(BAY), x = mix(positionLocal.x.mul(stretch).add(bay.add(0.5).sub(rows.x.mul(0.5)).mul(rows.y)), positionLocal.x, step(bay, -0.5)).add(rows.z);
  material.positionNode = vec3(x, positionLocal.y.sub(step(rows.x.sub(0.5), bay).mul(5000)), positionLocal.z);
  const right = vec3(glass.w, 0, glass.z.negate()), out = vec3(glass.z, 0, glass.w);
  return behindGlass(material, { shop, glass, look: paint.rgb.mul(paint.rgb).mul(picture()), way: varying(right.mul(n.x).add(vec3(0, 1, 0).mul(n.y)).add(out.mul(n.z))) });
}

function peopleMaterial() {
  const material = new THREE.MeshStandardNodeMaterial();
  const [shop, glass, stand, top, legs, hair, skin] = ['shop', 'glass', 'stand', 'top', 'legs', 'hair', 'skin'].map((name) => attribute(name, 'vec4'));
  const tag = attribute('goodsColor', 'vec4'), part = tag.x.mul(255 / 60).round(), limb = tag.y.mul(255 / 50).round();
  const turn = stand.z, stride = top.w, size = legs.w;
  // Legs swing from the hip and arms from the shoulder, the other way round
  const isLeg = step(0.5, limb).mul(step(limb, 2.5)), isArm = step(2.5, limb), left = step(0.5, limb.mod(2));
  const joint = mix(0.92, 1.38, isArm);
  const swing = sin(stand.w).mul(mix(-1, 1, left)).mul(mix(1, -0.8, isArm)).mul(0.5).mul(stride).mul(max(isLeg, isArm)).sub(isArm.mul(0.12).mul(float(1).sub(stride)));
  const hung = (v, from) => vec3(v.x, v.y.sub(from).mul(cos(swing)).sub(v.z.mul(sin(swing))).add(from), v.y.sub(from).mul(sin(swing)).add(v.z.mul(cos(swing))));
  const body = across(hung(positionLocal, joint), turn).mul(size);
  const n = across(hung(attribute('goodsNormal', 'vec3'), float(0)), turn);
  const right = vec3(glass.w, 0, glass.z.negate()), out = vec3(glass.z, 0, glass.w);
  material.positionNode = vec3(glass.x, GROUND, glass.y).add(right.mul(stand.x.add(body.x))).add(vec3(0, 1, 0).mul(body.y)).add(out.mul(body.z.sub(stand.y)));
  const look = mix(mix(mix(top.xyz, legs.xyz, step(0.5, part)), hair.xyz, step(1.5, part)), skin.xyz, step(2.5, part));
  behindGlass(material, { shop: varying(shop), glass: varying(glass), look: varying(look).mul(picture()), way: varying(right.mul(n.x).add(vec3(0, 1, 0).mul(n.y)).add(out.mul(n.z))) });
  material.normalNode = transformNormalToView(varying(out));
  return material;
}

// What there is to see in the shops near the camera: the goods in their windows, and the people inside
function createShopRooms(scene, blocks) {
  const cells = new Map(), key = (cx, cz) => cx * 100003 + cz;
  for (const block of blocks) {
    for (const shop of block.shops || []) {
      if (shop.width < 2.4) continue;
      const k = key(Math.floor(shop.x / CELL), Math.floor(shop.z / CELL));
      if (cells.has(k)) cells.get(k).push(shop); else cells.set(k, [shop]);
    }
  }

  const material = displayMaterial(), bounds = new THREE.Sphere(new THREE.Vector3(0, 1.3, -1.2), 6.5);
  const display = (row) => { const shape = shopDisplay(row); shape.boundingSphere = bounds; return shape; };
  SHOP_KINDS.forEach((_, row) => display(row));
  const slots = Array.from({ length: SHOPS }, () => {
    const mesh = new THREE.Mesh(display(0), material);
    mesh.name = 'ShopDisplay';
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    mesh.userData = { shop: new THREE.Vector4(), glass: new THREE.Vector4(), rows: new THREE.Vector4() };
    scene.add(mesh);
    return { mesh, shop: null, people: null, wanted: false, shown: 0, peopleShown: 0 };
  });
  // One stays drawn out of sight, so that nothing has to be prepared in the middle of a ride
  const spare = new THREE.Mesh(display(0), material);
  spare.userData = { shop: new THREE.Vector4(5, 1, 0, 1), glass: new THREE.Vector4(0, 0, 0, 1), rows: new THREE.Vector4(1, BAY, 0, 0) };
  spare.position.y = -1000;
  spare.frustumCulled = false;
  spare.updateMatrixWorld();
  scene.add(spare);

  const shape = personShape(), data = new THREE.InstancedInterleavedBuffer(new Float32Array(SHOPS * PER_SHOP * FLOATS), FLOATS);
  data.setUsage(THREE.DynamicDrawUsage);
  ['shop', 'glass', 'stand', 'top', 'legs', 'hair', 'skin'].forEach((name, i) => shape.setAttribute(name, new THREE.InterleavedBufferAttribute(data, 4, i * 4)));
  const people = new THREE.Mesh(shape, peopleMaterial());
  people.name = 'ShopPeople';
  people.frustumCulled = false;
  scene.add(people);

  const side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), out = new THREE.Vector3();
  function open(slot, shop) {
    const { mesh } = slot, row = kindOf(shop.namePick);
    const from = doorRight(shop.seed) ? 0.18 : DOOR_SPACE, to = shop.width - (doorRight(shop.seed) ? DOOR_SPACE : 0.18), span = to - from;
    const bays = Math.min(BAYS, Math.max(1, Math.round(span / BAY)));
    slot.shop = shop;
    slot.shown = slot.peopleShown = 0;
    slot.people = shop.lit ? crowd(shop, (from + to) / 2 - shop.width / 2, span) : [];
    mesh.geometry = display(row);
    mesh.userData.shop.set(shop.width, shop.lit ? 1 : 0, row, 0);
    mesh.userData.glass.set(shop.x, shop.z, shop.nx, shop.nz);
    mesh.userData.rows.set(bays, span / bays, (from + to) / 2 - shop.width / 2, 0);
    mesh.matrix.makeBasis(side.set(shop.nz, 0, -shop.nx), up, out.set(shop.nx, 0, shop.nz)).setPosition(shop.x, GROUND, shop.z);
    mesh.updateMatrixWorld(true);
  }

  const near = [], away = (shop, eye) => Math.hypot(shop.x - eye.x, shop.z - eye.z, 1.5 - eye.y);
  const sight = new THREE.Vector3();
  let wait = 0, reach = NEAR, reached = NEAR;
  const ahead = (shop, eye) => (shop.x - eye.x) * sight.x + (shop.z - eye.z) * sight.z;
  function choose(eye) {
    near.length = 0;
    for (let cx = Math.floor((eye.x - NEAR) / CELL); cx <= Math.floor((eye.x + NEAR) / CELL); cx++) {
      for (let cz = Math.floor((eye.z - NEAR) / CELL); cz <= Math.floor((eye.z + NEAR) / CELL); cz++) {
        for (const shop of cells.get(key(cx, cz)) || []) {
          const far = away(shop, eye);
          if (far < NEAR && (eye.x - shop.x) * shop.nx + (eye.z - shop.z) * shop.nz > 0.2) near.push({ shop, far: far + (ahead(shop, eye) < -8 ? BEHIND : 0) });
        }
      }
    }
    near.sort((a, b) => a.far - b.far);
    // With more shops than can be shown, they start to come up closer by
    reached = near.length > SHOPS ? near[SHOPS].far : NEAR;
    near.length = Math.min(near.length, SHOPS);
    for (const slot of slots) slot.wanted = near.some((n) => n.shop === slot.shop);
    for (const { shop } of near) {
      if (slots.some((slot) => slot.shop === shop)) continue;
      const slot = slots.find((s) => !s.wanted);
      open(slot, shop);
      slot.wanted = true;
    }
  }

  const rise = (far, from, full) => { const t = Math.min(1, Math.max(0, (from - far) / (from - full))); return t * t * (3 - 2 * t); };
  function update(dt, camera) {
    const eye = camera.position;
    camera.getWorldDirection(sight).setY(0).normalize();
    wait -= dt;
    if (wait <= 0) { choose(eye); wait = 0.15; }
    reach = reached < reach ? reached : Math.min(reached, reach + dt * 20);
    let count = 0;
    for (const slot of slots) {
      const { mesh, shop, people: inside, wanted } = slot;
      const far = shop && wanted ? away(shop, eye) : Infinity;
      mesh.visible = far < NEAR;
      if (!mesh.visible) continue;
      const { shop: about, glass } = mesh.userData;
      // Nobody sees it come up when it is outside the picture
      const most = ahead(shop, eye) < far * 0.4 ? 1 : dt / RISE;
      about.w = slot.shown = Math.min(rise(far, reach, reach * CLEAR), slot.shown + most);
      slot.peopleShown = Math.min(rise(far, PEOPLE, PEOPLE_CLEAR), slot.shown, slot.peopleShown + most);
      if (!slot.peopleShown) continue;
      for (const p of inside) {
        stroll(p, dt);
        const o = count++ * FLOATS, a = data.array;
        about.toArray(a, o);
        a[o + 3] = slot.peopleShown;
        glass.toArray(a, o + 4);
        a[o + 8] = p.x; a[o + 9] = p.z; a[o + 10] = p.turn; a[o + 11] = p.step;
        p.top.toArray(a, o + 12); a[o + 15] = p.stride;
        p.legs.toArray(a, o + 16); a[o + 19] = p.size;
        p.hair.toArray(a, o + 20);
        p.skin.toArray(a, o + 24);
      }
    }
    if (!count) { data.array.fill(0, 0, FLOATS); data.array[5] = 1e5; count = 1; }
    shape.instanceCount = count;
    data.needsUpdate = true;
  }
  update(0, new THREE.PerspectiveCamera());

  return { update, slots };
}

export { createShopRooms };
