// Cuts a big mesh that stands still into a tree of cells, with its instances or triangles in the order of that tree.
// The engine then draws only the stretches that are in view, in one go with the same buffers (engine-scene.js).

const SMALL = 1500; // triangles that are not worth cutting further
const NARROW = 24; // m
const MARGIN = 1.5; // m, for what waves in the wind
const DEEPEST = 24;

// The order in which `count` points come together, and the tree over it: for each node its first item, how many, and
// the node that follows when it is out of view
function growTree(xs, zs, count, trianglesEach) {
  const order = new Uint32Array(count).map((_, i) => i), first = [], size = [], next = [];
  const grow = (from, to, depth) => {
    const node = first.length;
    first.push(from);
    size.push(to - from);
    next.push(0);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = from; i < to; i++) {
      const x = xs[order[i]], z = zs[order[i]];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    const wide = x1 - x0, deep = z1 - z0;
    if ((to - from) * trianglesEach > SMALL && Math.max(wide, deep) > NARROW && depth < DEEPEST) {
      const along = wide > deep ? xs : zs, middle = wide > deep ? (x0 + x1) / 2 : (z0 + z1) / 2;
      let a = from, b = to - 1;
      while (a <= b) {
        if (along[order[a]] <= middle) a++;
        else {
          const swap = order[a];
          order[a] = order[b];
          order[b--] = swap;
        }
      }
      if (a > from && a < to) {
        grow(from, a, depth + 1);
        grow(a, to, depth + 1);
      }
    }
    next[node] = first.length;
  };
  grow(0, count, 0);
  return { order, first, size, next };
}

class Cells {
  // ball(i, out): puts the middle and the radius of item i in the world in `out`. unit: how many indices or vertices
  // an item takes, 0 when the items are instances
  constructor({ order, first, size, next }, ball, unit, reach = Infinity) {
    const n = first.length, scale = unit || 1, one = [0, 0, 0, 0];
    this.instanced = unit === 0;
    this.length = n;
    this.reach = reach; // m, beyond which it is too small to see
    this.next = Uint32Array.from(next);
    this.first = Uint32Array.from(first, (v) => v * scale);
    this.size = Uint32Array.from(size, (v) => v * scale);
    // For each node the middle of its box and half its sizes, from the leaves up
    this.boxes = new Float32Array(n * 6);
    const box = new Float32Array(n * 6);
    for (let node = n - 1; node >= 0; node--) {
      const b = node * 6;
      box.fill(Infinity, b, b + 3);
      box.fill(-Infinity, b + 3, b + 6);
      if (next[node] === node + 1) {
        for (let i = first[node], end = i + size[node]; i < end; i++) {
          ball(order[i], one);
          for (let k = 0; k < 3; k++) {
            box[b + k] = Math.min(box[b + k], one[k] - one[3]);
            box[b + 3 + k] = Math.max(box[b + 3 + k], one[k] + one[3]);
          }
        }
      } else for (let child = node + 1; child < next[node]; child = next[child]) for (let k = 0; k < 3; k++) {
        box[b + k] = Math.min(box[b + k], box[child * 6 + k]);
        box[b + 3 + k] = Math.max(box[b + 3 + k], box[child * 6 + 3 + k]);
      }
      for (let k = 0; k < 3; k++) {
        this.boxes[b + k] = (box[b + k] + box[b + 3 + k]) / 2;
        this.boxes[b + 3 + k] = (box[b + 3 + k] - box[b + k]) / 2 + MARGIN;
      }
    }
  }

  // Fills `out` with the stretches inside `planes` and near enough to `eye` (a matrix, or null for any distance);
  // false when there are none
  cut(planes, eye, out) {
    const { boxes, next, first, size, length, reach } = this, far = eye && reach < Infinity;
    let n = 0, end = -1;
    for (let node = 0; node < length;) {
      const b = node * 6, x = boxes[b], y = boxes[b + 1], z = boxes[b + 2], w = boxes[b + 3], h = boxes[b + 4], d = boxes[b + 5];
      let gone = false, whole = true;
      for (let i = 0; i < 24; i += 4) {
        const nx = planes[i], ny = planes[i + 1], nz = planes[i + 2];
        const away = nx * x + ny * y + nz * z + planes[i + 3], r = Math.abs(nx) * w + Math.abs(ny) * h + Math.abs(nz) * d;
        if (away < -r) {
          gone = true;
          break;
        }
        if (away < r) whole = false;
      }
      if (!gone && far) {
        const dx = Math.abs(x - eye[12]), dy = Math.abs(y - eye[13]), dz = Math.abs(z - eye[14]), most = reach * reach;
        if (Math.max(dx - w, 0) ** 2 + Math.max(dy - h, 0) ** 2 + Math.max(dz - d, 0) ** 2 > most) gone = true;
        else if ((dx + w) ** 2 + (dy + h) ** 2 + (dz + d) ** 2 > most) whole = false;
      }
      if (gone) {
        node = next[node];
        continue;
      }
      if (!whole && next[node] !== node + 1) {
        node++;
        continue;
      }
      if (first[node] === end) out.count[n - 1] += size[node];
      else {
        out.first[n] = first[node];
        out.count[n++] = size[node];
      }
      end = first[node] + size[node];
      node = next[node];
    }
    out.length = n;
    return n > 0;
  }
}

const WORTH_A_LOOK = 100; // triangles of one
const GAP = 400; // triangles that are cheaper to draw than a new stretch
const _spot = [0, 0, 0, 0];

// The same for things that move: every one is looked at each frame. spot(i, out): where it is, and the radius around it
class Loose {
  constructor(object, spot, most) {
    Object.assign(this, { object, spot, length: most, instanced: true });
  }

  get count() {
    const { object, object: { geometry } } = this;
    return geometry.isInstancedBufferGeometry ? geometry.instanceCount : object.count;
  }

  cut(planes, eye, out) {
    const { spot, count, object: { geometry } } = this, each = (geometry.index ?? geometry.attributes.position).count / 3, gap = Math.floor(GAP / each);
    let n = 0, end = -1;
    for (let i = 0; i < count; i++) {
      spot(i, _spot);
      const x = _spot[0], y = _spot[1], z = _spot[2], r = -_spot[3];
      let gone = false;
      for (let k = 0; k < 24 && !gone; k += 4) gone = planes[k] * x + planes[k + 1] * y + planes[k + 2] * z + planes[k + 3] < r;
      if (gone) continue;
      if (n && i - end <= gap) out.count[n - 1] += i + 1 - end;
      else {
        out.first[n] = i;
        out.count[n++] = 1;
      }
      end = i + 1;
    }
    out.length = n;
    return n > 0;
  }
}

// For objects of which many are drawn at once and that are big enough to be worth it; null for the rest.
// userData.spots: { most, at(i, out) } for what the shader puts in its place
function looseOf(object) {
  const { geometry, material, userData, instanceMatrix } = object;
  if (!object.isMesh || !geometry.attributes.position || (geometry.index ?? geometry.attributes.position).count / 3 < WORTH_A_LOOK) return null;
  if (userData.spots) return new Loose(object, userData.spots.at, userData.spots.most);
  if (!object.isInstancedMesh || instanceMatrix.count < 2 || instanceMatrix.count > 2000 || [material].flat().some((m) => m.positionNode || m.vertexNode)) return null;
  const world = object.matrixWorld.elements;
  return new Loose(object, (i, out) => {
    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
    const { center: { x, y, z }, radius } = object.geometry.boundingSphere, m = object.instanceMatrix.array, o = i * 16;
    const a = m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12], b = m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13], c = m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14];
    out[0] = world[0] * a + world[4] * b + world[8] * c + world[12];
    out[1] = world[1] * a + world[5] * b + world[9] * c + world[13];
    out[2] = world[2] * a + world[6] * b + world[10] * c + world[14];
    const wide = m[o] ** 2 + m[o + 1] ** 2 + m[o + 2] ** 2, high = m[o + 4] ** 2 + m[o + 5] ** 2 + m[o + 6] ** 2, deep = m[o + 8] ** 2 + m[o + 9] ** 2 + m[o + 10] ** 2;
    const size = Math.max(world[0] ** 2 + world[1] ** 2 + world[2] ** 2, world[4] ** 2 + world[5] ** 2 + world[6] ** 2, world[8] ** 2 + world[9] ** 2 + world[10] ** 2);
    out[3] = radius * Math.sqrt(Math.max(wide, high, deep) * size) + 0.05;
  }, instanceMatrix.count);
}

export { growTree, Cells, looseOf };
