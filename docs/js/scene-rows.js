import { Object3D } from 'three/webgpu';

// The objects of a scene in a row, in the order of the tree. Going through it is a lot quicker than walking the tree,
// and what stands still out of view is left out without touching the object itself.

const CALM = 60; // frames without a change after which something stands still
const TURN = 8; // such things are looked at again one frame in so many (a power of two)
const VIEW = 1; // what an object can be seen by: the camera, and 2 << i for each shadow map

// Goes up when something is put in or taken out of any object
let changes = 0;
for (const name of ['add', 'remove', 'attach']) {
  const before = Object3D.prototype[name];
  Object3D.prototype[name] = function (...args) {
    changes++;
    return before.apply(this, args);
  };
}

// To be called for something that stands still when it gets another size or other instances, so that it is looked at in
// the very next frame
const stirred = new Set();
const stir = (object) => { stirred.add(object); };

const drawn = (o) => o.isMesh === true || o.isSprite === true || o.isLine === true || o.isPoints === true;

function outside(planes, x, y, z, r) {
  for (let i = 0; i < 24; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -r) return true;
  return false;
}

class SceneRows {
  constructor() {
    Object.assign(this, { scene: null, made: -1, length: 0, frame: 0, objects: [], places: new Map(), states: new WeakMap() });
  }

  // Everything again after something came or went; what is known about the rest stays
  build(scene) {
    const { objects, states } = this;
    for (let i = 0; i < this.length; i++) if (this.asleep[i]) states.set(objects[i], [this.wanted[i], this.seen[i], ...this.balls.subarray(i * 4, i * 4 + 4)]);
    objects.length = 0;
    const next = [], still = [];
    const walk = (object, fixed) => {
      const i = objects.length, stays = fixed || object.userData.still === true;
      objects.push(object);
      still.push(stays);
      next.push(0);
      for (const child of object.children) walk(child, stays);
      next[i] = objects.length;
    };
    walk(scene, false);
    const n = this.length = objects.length;
    this.places.clear(); // object -> row, of what may be left out
    for (let i = 0; i < n; i++) if (still[i]) this.places.set(objects[i], i);
    this.next = Uint32Array.from(next); // the row after all that hangs under this one
    this.still = Uint8Array.from(still); // may be left out when it did not change for a while
    this.draws = Uint8Array.from(objects, drawn);
    this.asleep = new Uint8Array(n);
    this.wanted = new Uint8Array(n);
    this.seen = new Uint32Array(n); // the last frame in which nothing above it was hidden
    this.balls = new Float64Array(n * 4);
    for (let i = 0; i < n; i++) {
      const state = this.still[i] && states.get(objects[i]);
      if (!state) continue;
      states.delete(objects[i]);
      this.asleep[i] = 1;
      this.wanted[i] = state[0];
      this.seen[i] = state[1];
      this.balls.set(state.slice(2), i * 4);
    }
    this.scene = scene;
    this.made = changes;
  }

  // Calls look(object, row) for all that may be in view. planes: for the camera and each shadow map, or null for one
  // that is not drawn this frame
  each(scene, planes, look) {
    if (this.made !== changes || this.scene !== scene) this.build(scene);
    if (stirred.size) {
      for (const object of stirred) {
        const row = this.places.get(object);
        if (row !== undefined) this.asleep[row] = 0;
      }
      stirred.clear();
    }
    const { objects, next, draws, asleep, wanted, seen, balls, length } = this, frame = ++this.frame;
    for (let i = 0; i < length;) {
      const object = objects[i];
      if (!object.visible) {
        i = next[i];
        continue;
      }
      if (draws[i]) {
        const before = seen[i];
        seen[i] = frame;
        if (!asleep[i] || before !== frame - 1 || ((frame + i) & (TURN - 1)) === 0 || this.near(planes, wanted[i], balls, i * 4)) look(object, i);
      }
      i++;
    }
  }

  near(planes, wanted, balls, b) {
    const x = balls[b], y = balls[b + 1], z = balls[b + 2], r = balls[b + 3];
    for (let k = 0; k < planes.length; k++) if (wanted & (VIEW << k) && planes[k] !== null && !outside(planes[k], x, y, z, r)) return true;
    return false;
  }

  // For what is always drawn
  wake(row) {
    this.asleep[row] = 0;
  }

  // After a look: the ball { x, y, z, r } around it, the frame in which it last changed, and which views want it
  settle(row, ball, changed, wanted) {
    if (!this.still[row]) return;
    this.asleep[row] = this.frame - changed > CALM ? 1 : 0;
    this.wanted[row] = wanted;
    const b = row * 4, { balls } = this;
    balls[b] = ball.x;
    balls[b + 1] = ball.y;
    balls[b + 2] = ball.z;
    balls[b + 3] = ball.r;
  }
}

export { SceneRows, stir, VIEW, CALM, TURN, outside };
