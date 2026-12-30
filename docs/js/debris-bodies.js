import * as THREE from 'three/webgpu';

const MAX_BODIES = 60;
const PIECES_PER_MESH = 64;
const GRAVITY = 9.8;
const STEP = 1 / 120;
const LIFETIME = 25;
const FADE = 0.7;
const REACH = 20; // m a piece may stick out from the middle of its body

const world = new THREE.Matrix4();
const shift = new THREE.Matrix4();
const spin = new THREE.Quaternion();
const unit = new THREE.Vector3(1, 1, 1);
const arm = new THREE.Vector3();
const turn = new THREE.Vector3();
const impulse = new THREE.Vector3();

// Broken-off pieces that topple, bounce and slide. Each one moves as a rod between its two ends.
function createDebrisBodies(scene, groundAt) {
  const pools = new Map(); // vertex positions -> material -> instanced mesh
  const bodies = [];

  function poolFor({ geometry, material, tree }) {
    const key = geometry.attributes.position;
    if (!pools.has(key)) pools.set(key, new Map());
    const byMaterial = pools.get(key);
    let mesh = byMaterial.get(material);
    if (!mesh) {
      const own = new THREE.BufferGeometry();
      own.setIndex(geometry.index);
      for (const [name, attr] of Object.entries(geometry.attributes)) if (name !== 'aTreeData') own.setAttribute(name, attr);
      if (tree) own.setAttribute('aTreeData', new THREE.InstancedBufferAttribute(new Float32Array(PIECES_PER_MESH * 4), 4));
      mesh = new THREE.InstancedMesh(own, material, PIECES_PER_MESH);
      mesh.instanceMatrix.array.fill(0);
      mesh.count = 1;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
      mesh.userData.warmup = 3;
      scene.add(mesh);
      byMaterial.set(material, mesh);
    }
    return mesh;
  }

  // pieces: [{ geometry, material, matrix, tree }]; a & b: the ends; ra & rb: how far each end stays off the ground
  function add({ pieces, a, b, ra = 0.12, rb = ra, velocity, spin: angular, bounce = 0.25, lifetime = LIFETIME, solid = false, onLand = null }) {
    if (!pieces.length) return null;
    if (bodies.length >= MAX_BODIES) bodies.shift();
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const centre = from.clone().add(to).multiplyScalar(0.5);
    const half = to.sub(from).multiplyScalar(0.5);
    const body = {
      lifetime, solid,
      pieces: pieces.map((p) => ({ ...p, mesh: poolFor(p), local: shift.makeTranslation(-centre.x, -centre.y, -centre.z).clone().multiply(p.matrix) })),
      position: centre, half, inertia: Math.max(0.08, half.lengthSq() / 3), rotation: new THREE.Quaternion(),
      velocity: velocity.clone(), angular: angular.clone(), radii: [ra, rb], bounce, onLand, age: 0, still: 0, time: 0
    };
    bodies.push(body);
    return body;
  }

  function touchGround(body, end) {
    arm.copy(body.half).applyQuaternion(body.rotation).multiplyScalar(end ? 1 : -1);
    const x = body.position.x + arm.x, z = body.position.z + arm.z;
    const depth = groundAt(x, z, body.position.y) + body.radii[end] - (body.position.y + arm.y);
    if (depth <= 0) return false;
    body.position.y += depth * 0.4;
    const { velocity, angular, inertia } = body;
    turn.crossVectors(angular, arm).add(velocity); // speed of this end
    const down = -turn.y;
    if (down <= 0) return true;
    const lever = 1 / (1 + (arm.x * arm.x + arm.z * arm.z) / inertia);
    const push = down * (1 + (down > 1.2 ? body.bounce : 0)) * lever;
    const slide = Math.hypot(turn.x, turn.z);
    const grip = slide > 0.001 ? Math.min(0.6 * push, slide * lever) / slide : 0;
    impulse.set(-turn.x * grip, push, -turn.z * grip);
    velocity.add(impulse);
    angular.addScaledVector(turn.crossVectors(arm, impulse), 1 / inertia);
    if (down > 2.5 && body.onLand) {
      const land = body.onLand;
      body.onLand = null;
      land(x, z, down);
    }
    return true;
  }

  function step(body) {
    body.velocity.y -= GRAVITY * STEP;
    body.position.addScaledVector(body.velocity, STEP);
    const rate = body.angular.length();
    if (rate > 0.0001) {
      body.rotation.premultiply(spin.setFromAxisAngle(turn.copy(body.angular).divideScalar(rate), rate * STEP)).normalize();
    }
    const low = touchGround(body, 0), high = touchGround(body, 1);
    if (low || high) {
      body.angular.multiplyScalar(low && high ? 0.95 : 0.995);
      if (low && high) {
        body.velocity.x *= 0.98;
        body.velocity.z *= 0.98;
      }
    }
    const calm = low && high && body.velocity.lengthSq() < 0.09 && rate < 0.25;
    body.still = calm ? body.still + STEP : 0;
  }

  function draw() {
    for (const byMaterial of pools.values()) {
      for (const mesh of byMaterial.values()) {
        mesh.userData.used = 0;
        mesh.boundingSphere.makeEmpty();
      }
    }
    for (const body of bodies) {
      const left = body.lifetime - body.age;
      world.compose(body.position, body.rotation, unit.setScalar(Math.max(0.001, Math.min(1, left / FADE))));
      for (const { mesh, local, tree } of body.pieces) {
        if (mesh.userData.used >= PIECES_PER_MESH) continue;
        const i = mesh.userData.used++;
        mesh.boundingSphere.expandByPoint(body.position);
        mesh.setMatrixAt(i, shift.multiplyMatrices(world, local));
        if (tree) mesh.geometry.attributes.aTreeData.array.set(tree, i * 4);
      }
    }
    for (const byMaterial of pools.values()) {
      for (const mesh of byMaterial.values()) {
        const { used } = mesh.userData;
        if (mesh.userData.warmup > 0) mesh.userData.warmup--;
        mesh.visible = used > 0 || mesh.userData.warmup > 0;
        if (!used) continue;
        mesh.boundingSphere.radius += REACH;
        mesh.count = used;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.geometry.attributes.aTreeData) mesh.geometry.attributes.aTreeData.needsUpdate = true;
      }
    }
  }

  function update(dt) {
    for (let i = bodies.length - 1; i >= 0; i--) {
      const body = bodies[i];
      body.age += dt;
      if (body.age >= body.lifetime) {
        bodies.splice(i, 1);
        continue;
      }
      body.time = Math.min(body.time + dt, 0.05);
      for (; body.time >= STEP; body.time -= STEP) if (body.still < 0.4) step(body);
    }
    draw();
  }

  // Knocks pieces lying within `reach` of (x, z) along
  function shove(x, z, reach, vx, vz) {
    for (const body of bodies) {
      if (body.age < 0.6 || body.solid || body.half.lengthSq() > 4) continue;
      if ((body.position.x - x) ** 2 + (body.position.z - z) ** 2 > reach * reach || body.position.y > 2) continue;
      body.still = 0;
      body.velocity.set(vx * 0.9, 1.5 + Math.hypot(vx, vz) * 0.08, vz * 0.9);
      body.angular.set(vz * 0.4, 0, -vx * 0.4);
    }
  }

  return { add, update, shove, prepare: poolFor, bodies };
}

export { createDebrisBodies };
