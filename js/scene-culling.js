import * as THREE from 'three/webgpu';
import { Cells, growTree } from './draw-cells.js';

// Spatial culling for the island-wide static geometry. Most of Manhattan's street furniture and building massing is
// built as a handful of instanced meshes spanning the whole island (bounding spheres ~7 km across), which three.js can
// never cull: every frame the GPU transformed every lamp post, signal and facade box of the island three times (the
// view and both sun shadow cascades). This module, run once after the city is built (main.js):
// 1. Splits the instanced meshes of small props into spatial chunks, each culled by the view frustum and hidden beyond
//    the distance where its props shrink below a pixel or two (updateSceneCulling, every frame).
// 2. Gives the big static shadow casters (facade boxes, piers, viaducts...) position-only stand-ins cut into cells, on
//    a layer only the shadow cascade cameras render (they cull the cells outside the ~300 m the cascades cover); the
//    originals stop casting. The stand-ins share one material per face side, so a cell costs one draw.
// 3. Splits the remaining large batches into cells for view-frustum culling, keeping their full draw distance.
// 4. Puts what is in all of those, and in the big meshes in one piece, in the order of a tree of small cells, so that
//    the engine draws only the parts in view (draw-cells.js).

const SHADOW_PROXY_LAYER = 3;
const SHADOWLESS_LAYER = 4; // only the view camera sees it: the shadow cascades don't even look at what casts nothing
// Distance at which an instance of typical size s (m) is culled: about s / d * 1100 px tall on a 1300 px viewport
const CULL_PER_METRE = 1100;
const CULL_MIN = 300; // never closer: the shadow cascades reach ~300 m at street level
const CULL_MAX = 2000; // beyond this the props are kept at any distance
const PROXY_CELL = 500; // the far cascade spans ~400 m at street level: a cascade sees a few cells
const STATIC_CELL = 1000;
const WORTH_A_DRAW = 8000; // triangles
const WORTH_A_FAR_DRAW = 20000;
const WORTH_CUTTING = 4000;

const _m = new THREE.Matrix4();
const _wm = new THREE.Matrix4();
const _still = new THREE.Matrix4();
const _size = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();

const triangleCount = (geo) => (geo.index ? geo.index.count : geo.attributes.position.count) / 3;

// Typical size of an instance: sqrt(middle x largest of its extents), so thin poles count by their length and flat
// decals by their area. The 90th percentile, so the larger instances of a mesh set its cull distance.
function instanceSize(mesh) {
  const geo = mesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  geo.boundingBox.getSize(_size);
  const e = mesh.instanceMatrix.array;
  const n = mesh.count;
  const step = Math.max(1, Math.floor(n / 1024));
  const sizes = [];
  for (let i = 0; i < n; i += step) {
    const o = i * 16;
    const d = [
      Math.hypot(e[o], e[o + 1], e[o + 2]) * _size.x,
      Math.hypot(e[o + 4], e[o + 5], e[o + 6]) * _size.y,
      Math.hypot(e[o + 8], e[o + 9], e[o + 10]) * _size.z
    ].sort((p, q) => p - q);
    sizes.push(Math.sqrt(d[1] * d[2]));
  }
  sizes.sort((p, q) => p - q);
  return sizes[Math.floor(sizes.length * 0.9)] || 0;
}

// Tells shapes with the same size and vertex count apart
const shapeHashes = new WeakMap();
function shapeHash(geo) {
  let hash = shapeHashes.get(geo);
  if (hash === undefined) {
    hash = 0;
    const mix = (v) => { hash = (Math.imul(hash, 31) + Math.round(v * 1000)) | 0; };
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      mix(pos.getX(i));
      mix(pos.getY(i));
      mix(pos.getZ(i));
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) mix(geo.index.getX(i));
    shapeHashes.set(geo, hash);
  }
  return hash;
}

function isStaticMesh(o) {
  return o.isMesh && !o.isSkinnedMesh && o.visible && o.frustumCulled !== false && !o.morphTargetInfluences;
}

// The instances of `ids` in the order of a tree of cells, and that tree. For a mesh that stands where its parent does
function cutInstances(matrices, ids, geometry, world, reach) {
  const triangles = triangleCount(geometry);
  if (ids.length < 2 || ids.length * triangles < WORTH_CUTTING) return { ids, cells: null };
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere, balls = new Float32Array(ids.length * 4), n = ids.length;
  const xs = new Float32Array(n), zs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    _wm.multiplyMatrices(world, _m.fromArray(matrices, ids[i] * 16));
    _a.copy(center).applyMatrix4(_wm);
    xs[i] = balls[i * 4] = _a.x;
    balls[i * 4 + 1] = _a.y;
    zs[i] = balls[i * 4 + 2] = _a.z;
    balls[i * 4 + 3] = radius * _wm.getMaxScaleOnAxis();
  }
  const tree = growTree(xs, zs, n, triangles);
  if (tree.first.length === 1) return { ids, cells: null };
  const cells = new Cells(tree, (i, out) => { for (let k = 0; k < 4; k++) out[k] = balls[i * 4 + k]; }, 0, reach);
  return { ids: Array.from(tree.order, (i) => ids[i]), cells };
}

// The same for the triangles of a mesh in one piece. Gives its indices in the new order
function cutTriangles(geometry, world) {
  const { index, attributes: { position } } = geometry, n = (index ? index.count : position.count) / 3;
  const corner = (i) => index ? index.array[i] : i, balls = new Float32Array(n * 4), xs = new Float32Array(n), zs = new Float32Array(n);
  for (let t = 0; t < n; t++) {
    _a.fromBufferAttribute(position, corner(t * 3)).applyMatrix4(world);
    _b.fromBufferAttribute(position, corner(t * 3 + 1)).applyMatrix4(world);
    _c.fromBufferAttribute(position, corner(t * 3 + 2)).applyMatrix4(world);
    const o = t * 4, x = xs[t] = balls[o] = (_a.x + _b.x + _c.x) / 3, y = balls[o + 1] = (_a.y + _b.y + _c.y) / 3, z = zs[t] = balls[o + 2] = (_a.z + _b.z + _c.z) / 3;
    balls[o + 3] = Math.max(Math.hypot(_a.x - x, _a.y - y, _a.z - z), Math.hypot(_b.x - x, _b.y - y, _b.z - z), Math.hypot(_c.x - x, _c.y - y, _c.z - z));
  }
  const tree = growTree(xs, zs, n, 1);
  if (tree.first.length === 1) return null;
  const order = new (position.count > 65535 ? Uint32Array : Uint16Array)(n * 3);
  tree.order.forEach((t, i) => { for (let k = 0; k < 3; k++) order[i * 3 + k] = corner(t * 3 + k); });
  return { order, cells: new Cells(tree, (t, out) => { for (let k = 0; k < 4; k++) out[k] = balls[t * 4 + k]; }, 3) };
}

function cutMesh(mesh) {
  const { geometry } = mesh, { drawRange, attributes } = geometry;
  // Vertices that the shader moves may land outside their cell
  if (mesh.material.positionNode || mesh.material.vertexNode) return;
  if (mesh.isInstancedMesh || geometry.isInstancedBufferGeometry || Array.isArray(mesh.material) || mesh.userData.cells) return;
  if (drawRange.start !== 0 || drawRange.count !== Infinity || triangleCount(geometry) < WORTH_CUTTING || attributes.position.isInterleavedBufferAttribute) return;
  const cut = cutTriangles(geometry, mesh.matrixWorld);
  if (!cut) return;
  const ordered = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(attributes)) ordered.setAttribute(name, attribute);
  ordered.setIndex(new THREE.BufferAttribute(cut.order, 1));
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  ordered.boundingSphere = geometry.boundingSphere;
  ordered.boundingBox = geometry.boundingBox;
  ordered.name = geometry.name;
  ordered.userData = geometry.userData;
  mesh.geometry = ordered;
  mesh.userData.cells = cut.cells;
}

function copyObjectState(dst, src) {
  dst.name = src.name;
  dst.castShadow = src.castShadow;
  dst.receiveShadow = src.receiveShadow;
  dst.renderOrder = src.renderOrder;
  dst.layers.mask = src.layers.mask;
  dst.visible = src.visible;
  dst.userData = { ...src.userData };
  dst.position.copy(src.position);
  dst.quaternion.copy(src.quaternion);
  dst.scale.copy(src.scale);
  dst.matrixAutoUpdate = src.matrixAutoUpdate;
  dst.matrix.copy(src.matrix);
  if (Object.prototype.hasOwnProperty.call(src, 'onBeforeRender')) dst.onBeforeRender = src.onBeforeRender;
  if (Object.prototype.hasOwnProperty.call(src, 'onAfterRender')) dst.onAfterRender = src.onAfterRender;
}

// One InstancedMesh per `cell` x `cell` m square of the instances' positions, sharing the source's vertex data and
// material (so the same shader pipeline) with its per-instance data split up
function chunkInstancedMesh(mesh, cell, reach) {
  const n = mesh.count;
  const src = mesh.instanceMatrix.array;
  const cells = new Map();
  for (let i = 0; i < n; i++) {
    const key = Math.floor(src[i * 16 + 12] / cell) + ',' + Math.floor(src[i * 16 + 14] / cell);
    let ids = cells.get(key);
    if (!ids) cells.set(key, (ids = []));
    ids.push(i);
  }
  const geo0 = mesh.geometry;
  if (!geo0.boundingSphere) geo0.computeBoundingSphere();
  if (!geo0.boundingBox) geo0.computeBoundingBox();
  const attrs = Object.entries(geo0.attributes);
  const chunks = [];
  for (const together of cells.values()) {
    const { ids, cells: parts } = cutInstances(src, together, geo0, mesh.matrixWorld, reach);
    const geo = new THREE.BufferGeometry();
    geo.setIndex(geo0.index);
    for (const [name, a] of attrs) {
      if (!a.isInstancedBufferAttribute) {
        geo.setAttribute(name, a);
        continue;
      }
      const s = a.itemSize;
      const arr = new a.array.constructor(ids.length * s);
      ids.forEach((id, j) => arr.set(a.array.subarray(id * s, id * s + s), j * s));
      geo.setAttribute(name, new THREE.InstancedBufferAttribute(arr, s, a.normalized, a.meshPerAttribute));
    }
    for (const g of geo0.groups) geo.addGroup(g.start, g.count, g.materialIndex);
    geo.setDrawRange(geo0.drawRange.start, geo0.drawRange.count);
    geo.boundingSphere = geo0.boundingSphere;
    geo.boundingBox = geo0.boundingBox;

    const chunk = new THREE.InstancedMesh(geo, mesh.material, ids.length);
    ids.forEach((id, j) => chunk.instanceMatrix.array.set(src.subarray(id * 16, id * 16 + 16), j * 16));
    if (mesh.instanceColor) {
      const c = mesh.instanceColor.array;
      const arr = new Float32Array(ids.length * 3);
      ids.forEach((id, j) => arr.set(c.subarray(id * 3, id * 3 + 3), j * 3));
      chunk.instanceColor = new THREE.InstancedBufferAttribute(arr, 3);
    }
    copyObjectState(chunk, mesh);
    if (parts) chunk.userData.cells = parts;
    chunk.computeBoundingSphere();
    chunks.push(chunk);
  }
  return chunks;
}

// Doubles the cells (up to `most`) until they hold enough triangles to be worth a draw of their own
function cellFor(mesh, cell, most, worth = WORTH_A_DRAW) {
  const e = mesh.instanceMatrix.array;
  const triangles = mesh.count * triangleCount(mesh.geometry);
  for (; cell * 2 <= most; cell *= 2) {
    const cells = new Set();
    for (let i = 0; i < mesh.count; i++) cells.add(Math.floor(e[i * 16 + 12] / cell) + ',' + Math.floor(e[i * 16 + 14] / cell));
    if (triangles / cells.size >= worth) break;
  }
  return cell;
}

// A caster can stand in as bare positions only if its material neither moves its vertices nor cuts holes in it
function proxyableMaterial(mat) {
  return !!mat && !Array.isArray(mat) && !mat.transparent && !(mat.alphaTest > 0) && !mat.alphaMap &&
    !mat.positionNode && !mat.castShadowPositionNode && !mat.castShadowNode && !mat.alphaTestNode &&
    !mat.maskNode && !mat.maskShadowNode && !mat.depthNode && !mat.displacementMap;
}

function replaceWithChunks(mesh, cell, reach) {
  const parent = mesh.parent;
  const chunks = chunkInstancedMesh(mesh, cell, reach);
  parent.remove(mesh);
  chunks.forEach((chunk, k) => {
    parent.add(chunk);
    // Shader precompile: every chunk shares the first chunk's pipeline (main.js).
    if (k > 0) chunk.userData.sharesPipelineWith = chunks[0];
    chunk.updateMatrixWorld(true);
  });
  return chunks;
}

/**
 * Sets up the culling of the static city under `roots` (Object3Ds). `shadow` is the SunLightShadow whose cascade
 * cameras render the shadow stand-ins (none are made without it). Per-frame culling runs in updateSceneCulling().
 */
function setupSceneCulling(scene, roots, shadow = null, view = null) {
  scene.updateMatrixWorld(true);
  const culled = [];

  // 1. Small props & pre-chunked decals: chunked & distance culled
  const chunkable = [];
  const largeMeshes = [];
  const chunkedProps = new Set();
  const pushCulled = (mesh, sphere, cullDist) => {
    const maxDist = cullDist + sphere.radius;
    culled.push({
      mesh,
      x: sphere.center.x,
      y: sphere.center.y,
      z: sphere.center.z,
      r: sphere.radius,
      d: cullDist,
      maxDistSq: maxDist * maxDist
    });
  };
  for (const root of roots) {
    root.traverse((o) => {
      if (!isStaticMesh(o)) return;
      // Already in pieces
      if (o.isInstancedMesh && o.userData.chunked) {
        o.computeBoundingSphere();
        pushCulled(o, o.boundingSphere.clone().applyMatrix4(o.matrixWorld), o.userData.cullDistance);
        return;
      }
      if (!o.isInstancedMesh) {
        if (o.userData.cullDistance > 0) {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const sphere = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
          pushCulled(o, sphere, o.userData.cullDistance);
        }
        return;
      }
      if (o.count < 32 || o.count !== o.instanceMatrix.count) return;
      if (o.count * triangleCount(o.geometry) < 8000) return;
      if (!o.boundingSphere) o.computeBoundingSphere();
      if (o.boundingSphere.radius < 800) return;
      chunkable.push(o);
    });
  }
  for (const mesh of chunkable) {
    // unlit (glowing) props, like signal lenses & lamp bulbs, read from much further away at night; a mesh may also
    // set its own (userData.cullDistance)
    const glow = mesh.material.isMeshBasicNodeMaterial || mesh.material.type === 'MeshBasicNodeMaterial' ? 3 : 1;
    const cullDist = mesh.userData.cullDistance ?? Math.max(CULL_MIN, instanceSize(mesh) * CULL_PER_METRE * glow);
    if (cullDist > CULL_MAX) {
      largeMeshes.push(mesh);
      continue;
    }
    const cell = cellFor(mesh, Math.min(600, Math.max(250, cullDist * 0.5)), 1200);
    for (const chunk of replaceWithChunks(mesh, cell, cullDist)) {
      const sphere = chunk.boundingSphere.clone().applyMatrix4(chunk.matrixWorld);
      pushCulled(chunk, sphere, cullDist);
      if (triangleCount(chunk.geometry) <= 250) chunkedProps.add(chunk);
    }
  }

  // 2. Shadow stand-ins for the big static casters
  const cams = [];
  if (shadow && typeof shadow.getCamera === 'function') {
    const count = typeof shadow.getViewportCount === 'function' ? shadow.getViewportCount() : 2;
    for (let i = 0; i < count; i++) {
      const cam = shadow.getCamera(i);
      if (cam && cam.layers) cams.push(cam);
    }
  }
  if (cams.length) {
    const instancedBySig = new Map(); // geometry signature + face side -> { geometry, material, cells: Map(key -> [matrices]) }
    const triCells = new Map(); // face side -> Map(key -> number[] world positions)
    const proxyMaterials = new Map();
    const proxyMaterial = (side) => {
      let m = proxyMaterials.get(side);
      if (!m) {
        m = new THREE.MeshBasicNodeMaterial({ side: side.side, color: 0x000000 });
        m.shadowSide = side.shadowSide;
        m.name = 'ShadowProxy';
        proxyMaterials.set(side, m);
      }
      return m;
    };
    const sideKeys = new Map();
    const sideOf = (mat) => {
      const k = mat.side + ',' + mat.shadowSide;
      let s = sideKeys.get(k);
      if (!s) sideKeys.set(k, (s = { side: mat.side, shadowSide: mat.shadowSide }));
      return s;
    };
    const cellKey = (x, z) => Math.floor(x / PROXY_CELL) + ',' + Math.floor(z / PROXY_CELL);

    const sources = [];
    for (const root of roots) {
      root.traverse((o) => {
        if (!o.castShadow || !isStaticMesh(o) || !proxyableMaterial(o.material)) return;
        if (o.isInstancedMesh && o.count !== o.instanceMatrix.count) return;
        // Opt-ins (userData.shadowStandIn: true, or a coarser BufferGeometry to cast with): pre-chunked casters
        // (building-footprints.js) are big together, but each chunk falls under the size limits; and thin props
        // (street-details.js) cast the same shadow with far fewer triangles
        if (o.userData.shadowStandIn) {
          sources.push(o);
          return;
        }
        // Chunks of small props add no draws of their own: they join the stand-ins of the same shape
        if (chunkedProps.has(o)) {
          sources.push(o);
          return;
        }
        const tris = triangleCount(o.geometry) * (o.isInstancedMesh ? o.count : 1);
        if (tris < (o.isInstancedMesh ? 200 : 8000)) return;
        let radius;
        if (o.isInstancedMesh) {
          if (!o.boundingSphere) o.computeBoundingSphere();
          radius = o.boundingSphere.radius;
        } else {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          radius = o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
        }
        if (radius > 350) sources.push(o);
      });
    }

    for (const o of sources) {
      const side = sideOf(o.material);
      const geo = o.userData.shadowStandIn?.isBufferGeometry ? o.userData.shadowStandIn : o.geometry;
      if (o.isInstancedMesh) {
        const pos = geo.attributes.position;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const bb = geo.boundingBox;
        const sig = [pos.count, geo.index ? geo.index.count : -1, bb.min.toArray().map((v) => v.toFixed(3)), bb.max.toArray().map((v) => v.toFixed(3)), shapeHash(geo), side.side, side.shadowSide].join('|');
        let entry = instancedBySig.get(sig);
        if (!entry) {
          const g = new THREE.BufferGeometry();
          g.setIndex(geo.index);
          g.setAttribute('position', pos);
          entry = { geometry: g, material: proxyMaterial(side), cells: new Map() };
          instancedBySig.set(sig, entry);
        }
        const e = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) {
          _wm.multiplyMatrices(o.matrixWorld, _m.fromArray(e, i * 16));
          const key = cellKey(_wm.elements[12], _wm.elements[14]);
          let list = entry.cells.get(key);
          if (!list) entry.cells.set(key, (list = []));
          list.push(..._wm.elements);
        }
      } else {
        let bySide = triCells.get(side);
        if (!bySide) triCells.set(side, (bySide = new Map()));
        const pos = geo.attributes.position;
        const idx = geo.index;
        const start = geo.drawRange.start;
        const end = Math.min(idx ? idx.count : pos.count, start + geo.drawRange.count);
        for (let t = start; t + 2 < end; t += 3) {
          const i0 = idx ? idx.getX(t) : t;
          const i1 = idx ? idx.getX(t + 1) : t + 1;
          const i2 = idx ? idx.getX(t + 2) : t + 2;
          _a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
          _b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
          _c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
          const key = cellKey((_a.x + _b.x + _c.x) / 3, (_a.z + _b.z + _c.z) / 3);
          let list = bySide.get(key);
          if (!list) bySide.set(key, (list = []));
          list.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, _c.x, _c.y, _c.z);
        }
      }
      o.castShadow = false;
    }

    const firstProxy = new Map(); // material + kind -> the stand-in that compiles their shared pipeline
    const addProxy = (mesh) => {
      mesh.name = 'ShadowProxy';
      mesh.layers.set(SHADOW_PROXY_LAYER);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.frustumCulled = true;
      mesh.userData.shadowProxy = true;
      const kind = mesh.material.uuid + (mesh.isInstancedMesh ? ':i' : ':m');
      if (firstProxy.has(kind)) mesh.userData.sharesPipelineWith = firstProxy.get(kind);
      else firstProxy.set(kind, mesh);
      scene.add(mesh);
    };
    for (const entry of instancedBySig.values()) {
      for (const list of entry.cells.values()) {
        const n = list.length / 16;
        const mesh = new THREE.InstancedMesh(entry.geometry, entry.material, n);
        const { ids, cells } = cutInstances(list, Array.from({ length: n }, (_, i) => i), entry.geometry, _still);
        ids.forEach((id, j) => { for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[j * 16 + k] = list[id * 16 + k]; });
        if (cells) mesh.userData.cells = cells;
        mesh.computeBoundingSphere();
        addProxy(mesh);
      }
    }
    for (const [side, bySide] of triCells) {
      for (const list of bySide.values()) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
        const mesh = new THREE.Mesh(g, proxyMaterial(side));
        cutMesh(mesh);
        mesh.geometry.computeBoundingSphere();
        addProxy(mesh);
      }
    }
    for (const cam of cams) cam.layers.enable(SHADOW_PROXY_LAYER);
  }

  // Preserve the shadow stand-ins above before splitting their visible geometry.
  // These large objects stay visible at any distance and need no per-frame distance checks.
  for (const mesh of largeMeshes) {
    if (!mesh.castShadow) replaceWithChunks(mesh, cellFor(mesh, STATIC_CELL, 8000, WORTH_A_FAR_DRAW));
  }

  for (const root of roots) root.traverse((o) => { if (isStaticMesh(o)) cutMesh(o); });

  if (view) {
    view.layers.enable(SHADOWLESS_LAYER);
    for (const root of roots) root.traverse((o) => { if (o.isMesh && !o.castShadow && o.layers.mask === 1) o.layers.set(SHADOWLESS_LAYER); });
  }

  state.culled = culled;
}

const state = { culled: [] };

// Per frame (after the warm-up frame, which must see everything): hide the chunks beyond their cull distance
function updateSceneCulling(cameraPosition) {
  const { x, y, z } = cameraPosition;
  for (const c of state.culled) {
    const dx = c.x - x;
    const dy = c.y - y;
    const dz = c.z - z;
    c.mesh.visible = dx * dx + dy * dy + dz * dz < c.maxDistSq;
  }
}

export { setupSceneCulling, updateSceneCulling, SHADOW_PROXY_LAYER };
