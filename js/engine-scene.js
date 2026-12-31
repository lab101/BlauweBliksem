import * as THREE from 'three/webgpu';
import { shadowMaterial, windowCover } from './engine-materials.js';
import { looseOf } from './draw-cells.js';
import { SceneRows, VIEW, outside } from './scene-rows.js';
import { Watch } from './engine-watch.js';

const VERTEX = 1, INDEX = 2, STORAGE = 3;
const _sphere = new THREE.Sphere(), _matrix = new THREE.Matrix4(), _place = new THREE.Vector3();

// How the engine draws a material
function kindOf(object, material) {
  if (object.isSky || material.userData.sky) return 'sky';
  if (material.transparent === true || material.blending !== THREE.NormalBlending) return material.userData.decal ? 'decal' : 'forward';
  return 'solid';
}

// One object in one pass, ready to draw
class Part {
  constructor(scene, kind, object, material, group) {
    Object.assign(this, { scene, kind, object, group, stamp: 0, stale: false, dead: false, watches: [] });
    const { compiler, watch } = scene, made = this.made = compiler.compile(kind, object, material, group);
    const input = compiler.inputs(made);
    this.always = input.always || object.isSprite === true;
    this.geometry = object.geometry;
    this.instanceMatrix = object.instanceMatrix;
    this.instanceColor = object.instanceColor;
    this.pipeline = null;
    this.attributes = [...made.getVertexBuffers().map((attribute) => ({ attribute, type: VERTEX, version: attribute.version })),
      ...input.buffers.map((attribute) => ({ attribute, type: STORAGE, version: attribute.version }))];
    const index = made.getIndex(), { backend } = compiler;
    if (index) this.attributes.push({ attribute: index, type: INDEX, version: index.version });
    this.draw = {
      pipeline: null, groups: compiler.bindGroups(kind, made),
      vertexBuffers: made.getVertexBuffers().map((attribute) => backend.get(attribute).buffer),
      indexBuffer: index ? backend.get(index).buffer : null, indexFormat: index?.array instanceof Uint16Array ? 'uint16' : 'uint32',
      count: 0, first: 0, instances: 0
    };
    watch.add(this, input);
    const gone = made.onDispose;
    made.onDispose = () => {
      this.dead = true;
      watch.remove(this);
      gone();
    };
  }

  // Whether what it was made from is still there
  get fits() {
    const { object } = this;
    return !this.dead && object.geometry === this.geometry && object.instanceMatrix === this.instanceMatrix && object.instanceColor === this.instanceColor;
  }

  // Up to date and with its pipeline there; false when there is nothing to draw. later: gets what goes to the GPU after
  // this, or null to do that at once
  prepare(stamp, later = null) {
    const { made, draw, scene: { compiler } } = this;
    if (!draw.pipeline) {
      const data = compiler.backend.get(made.pipeline);
      if (!data.pipeline || data.error) return false;
      draw.pipeline = data.pipeline;
    }
    const params = made.getDrawParameters();
    if (!params) return false;
    draw.count = params.vertexCount;
    draw.first = params.firstVertex;
    draw.instances = params.instanceCount;
    for (const entry of this.attributes) {
      if (entry.version === entry.attribute.version) continue;
      entry.version = entry.attribute.version;
      compiler.updateAttribute(entry.attribute, entry.type);
    }
    if (this.stale || this.always || this.stamp !== stamp) {
      this.stamp = stamp;
      if (later) later.add(this);
      else compiler.inside(this.kind, compiler.passes[this.kind].views[0], () => this.send());
    }
    return true;
  }

  // Its own values to the GPU
  send() {
    const { made, scene: { compiler } } = this;
    compiler.updateObject(made);
    if (this.stale) this.draw.groups = compiler.bindGroups(this.kind, made);
    this.stale = false;
  }
}

// What has to be sent, together for each kind of pass
class Later {
  constructor(compiler) {
    this.compiler = compiler;
    this.kinds = new Map();
  }

  add(part) {
    let list = this.kinds.get(part.kind);
    if (!list) this.kinds.set(part.kind, list = []);
    list.push(part);
  }

  flush() {
    const { compiler, kinds } = this;
    for (const [kind, list] of kinds) {
      if (!list.length) continue;
      compiler.inside(kind, compiler.passes[kind].views[0], () => { for (const part of list) part.send(); });
      list.length = 0;
    }
  }
}

// An object of the scene with one of its materials
class Item {
  constructor(object, material, group) {
    Object.assign(this, { object, material, group, version: material.version, kind: kindOf(object, material), part: null, shadow: null, cover: null });
    this.transparent = material.transparent;
  }

  get fits() {
    return this.version === this.material.version && this.transparent === this.material.transparent;
  }
}

// What the engine knows about an object
class Entry {
  constructor(object) {
    this.object = object;
    this.items = [];
    this.material = null;
    this.geometry = null;
    this.matrix = new Float64Array(16).fill(NaN);
    this.stamp = 0;
    this.changed = 0; // the frame in which it last moved or got another size
    this.x = this.y = this.z = this.r = 0;
    this.measured = -1;
    this.sx = this.sy = this.sz = this.sr = 0;
    // For the picture and for each shadow map
    this.cells = object.userData.cells ?? looseOf(object);
    this.stretches = this.cells && [0, 1, 2].map(() => stretchesOf(this.cells));
    this.shaded = this.cells && this.stretches.slice(1);
  }

  // A new stamp each time the object moved, turned or changed size
  follow(frame = 0) {
    const { matrix } = this, e = this.object.matrixWorld.elements;
    for (let i = 0; i < 16; i++) {
      if (matrix[i] === e[i]) continue;
      matrix.set(e);
      this.stamp++;
      this.changed = frame;
      return;
    }
  }

  // The ball around it in the world
  measure(frame) {
    const { object } = this, { geometry } = object;
    let sphere = object.boundingSphere;
    if (object.isSprite) {
      _place.setFromMatrixPosition(object.matrixWorld);
      this.x = _place.x;
      this.y = _place.y;
      this.z = _place.z;
      this.r = object.matrixWorld.getMaxScaleOnAxis();
      return;
    }
    if (sphere === undefined) {
      if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
      sphere = geometry.boundingSphere;
    } else if (sphere === null) {
      object.computeBoundingSphere();
      sphere = object.boundingSphere;
    }
    const { center, radius } = sphere;
    if (this.measured === this.stamp && this.sr === radius && this.sx === center.x && this.sy === center.y && this.sz === center.z) return;
    this.measured = this.stamp;
    this.changed = frame;
    this.sr = radius;
    this.sx = center.x;
    this.sy = center.y;
    this.sz = center.z;
    _sphere.copy(sphere).applyMatrix4(object.matrixWorld);
    this.x = _sphere.center.x;
    this.y = _sphere.center.y;
    this.z = _sphere.center.z;
    this.r = _sphere.radius;
  }

  get fits() {
    for (const item of this.items) if (!item.fits) return false;
    return true;
  }

  materials(feed) {
    const { object } = this, { material, geometry } = object;
    if (material === this.material && geometry === this.geometry && this.fits) return this.items;
    this.material = material;
    this.geometry = geometry;
    const old = this.items, add = (m, group) => {
      if (m) this.items.push(old.find((item) => item.material === m && item.group === group && item.fits) ?? new Item(object, m, group));
    };
    this.items = [];
    if (Array.isArray(material)) for (const group of geometry.groups) add(material[group.materialIndex], group);
    else add(material, null);
    for (const item of old) {
      if (this.items.includes(item)) continue;
      feed.forget(item.part);
      feed.forget(item.shadow);
      feed.forget(item.cover);
    }
    return this.items;
  }
}

const planesOf = (camera) => {
  const frustum = new THREE.Frustum();
  frustum.setFromProjectionMatrix(_matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
  const flat = new Float64Array(24);
  frustum.planes.forEach(({ normal, constant }, i) => flat.set([normal.x, normal.y, normal.z, constant], i * 4));
  return flat;
};

const inside = (planes, { x, y, z, r }) => !outside(planes, x, y, z, r);

// The parts of a mesh in cells that are in view (draw-cells.js), kept in arrays that are used again each frame
function stretchesOf(cells) {
  const most = cells.length;
  return { length: 0, instanced: cells.instanced, first: new Uint32Array(most), count: new Uint32Array(most) };
}

// Solid things grouped by pipeline, which spares the GPU most of its changes
class Buckets {
  constructor() {
    this.all = new Map();
  }

  add(part) {
    const { pipeline } = part.draw;
    let bucket = this.all.get(pipeline);
    if (!bucket) this.all.set(pipeline, bucket = { items: [], length: 0 });
    bucket.items[bucket.length++] = part.draw;
  }

  flush(list) {
    for (const bucket of this.all.values()) {
      for (let i = 0; i < bucket.length; i++) list.add(bucket.items[i]);
      bucket.length = 0;
    }
  }
}

const entries = new WeakMap();

// Goes through the scene of three.js every frame and fills the engine's draw lists
class SceneFeed {
  constructor(compiler, engine) {
    Object.assign(this, { compiler, engine });
    this.watch = new Watch();
    this.rows = new SceneRows();
    this.later = new Later(compiler);
    // Shop windows first, then what stands behind them, and their glass closed again before the rest
    this.shops = { window: new Buckets(), room: new Buckets(), cover: new Buckets() };
    this.solid = new Buckets();
    this.casters = [new Buckets(), new Buckets()];
    this.seeThrough = [];
    this.flat = [];
    this.sunMap = false; // whether the shadows from the file are there
    this.object = this.object.bind(this);
  }

  entry(object) {
    let entry = entries.get(object);
    if (!entry) entries.set(object, entry = new Entry(object));
    return entry;
  }

  // The part of an item for a pass, made when it is needed first
  part(item, shadow) {
    const now = shadow ? item.shadow : item.part;
    if (now?.fits) return now;
    const material = shadow ? shadowMaterial(this.compiler.renderer, item.material) : item.material;
    this.forget(now);
    const made = new Part(this, shadow ? 'shadow' : item.kind, item.object, material, item.group);
    if (shadow) item.shadow = made;
    else item.part = made;
    return made;
  }

  forget(part) {
    if (part) this.watch.remove(part);
  }

  update(scene, camera, shadowCameras) {
    this.watch.check();
    this.camera = camera;
    this.planes = planesOf(camera);
    this.eye = camera.matrixWorld.elements;
    this.shadowPlanes = shadowCameras.map(planesOf);
    this.shadowMask = shadowCameras[0]?.layers.mask ?? 0;
    this.seeThrough.length = this.flat.length = 0;
    this.engine.gBuffer.sky.clear();
    this.rows.each(scene, [this.planes, ...this.shadowPlanes.map((planes, i) => (this.engine.shadows[i].kept ? null : planes))], this.object);
    this.later.flush();

    const { gBuffer, transparent, shadows } = this.engine;
    gBuffer.solid.clear();
    for (const buckets of [this.shops.window, this.shops.room, this.shops.cover, this.solid]) buckets.flush(gBuffer.solid);
    this.casters.forEach((buckets, i) => {
      shadows[i].list.clear();
      buckets.flush(shadows[i].list);
    });
    const order = (list, target) => {
      list.sort((a, b) => a.order - b.order || b.far - a.far);
      target.clear();
      for (const { draw } of list) target.add(draw);
    };
    order(this.flat, gBuffer.decals);
    order(this.seeThrough, transparent.list);
  }

  object(object, row) {
    const { rows, sunMap } = this, { frame } = rows, { mask } = object.layers, inView = (mask & this.camera.layers.mask) !== 0, casts = object.castShadow && (mask & this.shadowMask) !== 0;
    const entry = this.entry(object);
    if (!inView && !casts) return rows.settle(row, entry, entry.changed, 0);
    const whole = !object.frustumCulled, mapped = sunMap && object.userData.inSunMap === true;
    entry.follow(frame);
    if (whole) rows.wake(row);
    else {
      entry.measure(frame);
      rows.settle(row, entry, entry.changed, (inView ? VIEW : 0) | (casts ? VIEW << 1 : 0) | (casts && !mapped ? VIEW << 2 : 0));
    }
    const { cells, stretches } = entry;
    const seen = inView && (whole || inside(this.planes, entry)) && (!cells || cells.cut(this.planes, this.eye, stretches[0]));
    let shaded = 0;
    if (casts) for (let i = 0; i < this.shadowPlanes.length; i++) {
      if (this.engine.shadows[i].kept) continue;
      // Its shadow further away comes from the file
      if (i && mapped) continue;
      if ((whole || inside(this.shadowPlanes[i], entry)) && (!cells || cells.cut(this.shadowPlanes[i], null, stretches[i + 1]))) shaded |= 1 << i;
    }
    if (!seen && !shaded) return;
    if (seen && object.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) object.onBeforeRender();
    for (const item of entry.materials(this)) {
      if (item.material.visible === false) continue;
      if (seen) this.show(object, entry, item);
      if (shaded) {
        const part = this.part(item, true);
        if (cells) part.draw.stretches = entry.shaded;
        if (part.prepare(entry.stamp, this.later)) for (let i = 0; i < 2; i++) if (shaded & (1 << i)) this.casters[i].add(part);
      }
    }
  }

  close(entry, item) {
    if (!item.cover?.fits) {
      this.forget(item.cover);
      item.cover = new Part(this, 'solid', item.object, windowCover, item.group);
    }
    if (entry.cells) item.cover.draw.stretches = entry.stretches;
    if (item.cover.prepare(entry.stamp, this.later)) this.shops.cover.add(item.cover);
  }

  show(object, entry, item) {
    const part = this.part(item, false), { kind } = item;
    if (!part.prepare(entry.stamp, this.later)) return;
    if (entry.cells) part.draw.stretches = entry.stretches;
    if (kind === 'solid') {
      const { shop } = item.material.userData;
      (shop ? this.shops[shop] : this.solid).add(part);
      if (shop === 'window') this.close(entry, item);
    }
    else if (kind === 'sky') this.engine.gBuffer.sky.add(part.draw);
    else {
      const e = object.matrixWorld.elements, w = this.eye, way = -(w[8] * (e[12] - w[12]) + w[9] * (e[13] - w[13]) + w[10] * (e[14] - w[14]));
      part.far = way;
      part.order = object.renderOrder;
      (kind === 'decal' ? this.flat : this.seeThrough).push(part);
    }
  }
}

export { SceneFeed, Part };
