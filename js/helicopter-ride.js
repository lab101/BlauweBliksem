const CRUISE = 12, LOWEST = 8, HIGHEST = 30; // m above the street
const FASTEST = 30, BACKWARDS = 9, POWER = 11, DRAG = 0.55;
const TURN = 1.5; // rad/s
const CLIMB = 9, SINK = 7; // m/s
const SCALE = 0.8, RADIUS = 3.4;
const OFFSHORE = 150; // m it may leave the shore
const POP = 0.35; // s to change shape
const SEARCH = 260; // m around for a landing spot
const PATIENCE = 2.5, LONGEST = 20; // s without getting closer, and in all, before it is set down there
const GLIDE = 42; // m/s at most on the way down
const PARKED = -200; // where the vehicle waits meanwhile

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// Spots in the right-hand lanes where a vehicle can be set down
function landingSpots(edges, groundAt) {
  const spots = [];
  for (const e of edges) {
    const lane = e.lanes[e.lanes.length - 1], heading = Math.atan2(e.dx, e.dz);
    for (let s = 10; s < e.len - 8; s += 10) {
      const x = e.sx + e.dx * s + e.rx * lane, z = e.sz + e.dz * s + e.rz * lane;
      if (groundAt(x, z, HIGHEST) < 1) spots.push({ x, z, heading });
    }
  }
  return spots;
}

// The best spot: close, facing the way it flies, free of traffic and in a clear line
function pickSpot(spots, { x, z, heading }, busy, isClear, reach = SEARCH) {
  const found = [];
  for (const spot of spots) {
    const far = Math.hypot(spot.x - x, spot.z - z);
    if (far > reach) continue;
    const crowded = busy.some((b) => Math.hypot(b.x - spot.x, b.z - spot.z) < 8);
    found.push({ spot, cost: far + Math.abs(angleTo(heading, spot.heading)) * 12 + (crowded ? 60 : 0) });
  }
  found.sort((a, b) => a.cost - b.cost);
  const near = found.slice(0, 60).find(({ spot }) => isClear(spot));
  if (near) return near.spot;
  if (found.length) return found[0].spot;
  return reach < 1e5 ? pickSpot(spots, { x, z, heading }, busy, isClear, reach * 4) : null;
}

// Turns the player's vehicle into a helicopter for a while, and back into the same vehicle on a clear road
function createHelicopterRide({ controllers, edges, world, particles, shoreAt, busy, giants, selectMode, onChange, onJump }) {
  const heli = controllers.entities.helicopter;
  const spots = landingSpots(edges, world.ground);
  const contact = { nx: 0, nz: 0, depth: 0 };
  const view = { chaseDistance: 13, chaseHeight: 6.5, target: -2.6 };
  let state = 'none', mode = 'car', parked = null, height = CRUISE, age = 0, yaw = 0, spot = null, closest = Infinity, waiting = 0;

  const touches = (c, x, y, z, r) => world.contact(c, x, y, z, r, contact);

  function isClear(to) {
    const { x, y, z } = heli.position;
    const steps = Math.ceil(Math.hypot(to.x - x, to.z - z) / 3);
    for (let i = 1; i <= steps; i++) {
      const px = x + (to.x - x) * i / steps, pz = z + (to.z - z) * i / steps;
      if (world.colliders(px, pz, 4).some((c) => touches(c, px, y + 1, pz, RADIUS * 0.8))) return false;
    }
    return true;
  }

  // The street, or the roof below
  function floorBelow() {
    const { x, y, z } = heli.position;
    let floor = world.ground(x, z, y);
    for (const c of world.colliders(x, z, 4)) {
      if (c.maxY > floor && c.maxY <= y + 0.5 && touches(c, x, c.maxY - 0.1, z, state === 'land' ? 1.4 : RADIUS)) floor = c.maxY;
    }
    return floor;
  }

  function burst() {
    const { x, y, z } = heli.position;
    const ground = world.ground(x, z, y), at = { x, y: y + 1, z, ground };
    particles.sparks(110, { ...at, spread: 1.4, burst: 8, up: 6, size: [0.03, 0.06], colors: [0x25a8ff, 0xaee3ff, 0xffd21f, 0xffffff] });
    particles.dust(16, { ...at, spread: 1.6, burst: 5, size: [1, 2.2], alpha: 0.4, drag: 2.5, life: [0.5, 1.1], color: 0xd5e6f5 });
  }

  function start() {
    if (state !== 'none' || controllers.activeMode === 'helicopter') return false;
    const from = controllers.getActiveEntity();
    mode = controllers.activeMode;
    parked = {
      position: heli.position.clone(), heading: heli.heading,
      chaseDistance: heli.chaseDistance, chaseHeight: heli.chaseHeight, target: heli.cameraTargetOffset.y
    };
    heli.position.copy(from.position);
    heli.position.y += 0.3;
    heli.heading = from.heading;
    heli.speed = Math.min(FASTEST, from.speed || 0);
    heli.verticalSpeed = heli.pitchAngle = heli.rollAngle = 0;
    heli.chaseDistance = view.chaseDistance;
    heli.chaseHeight = view.chaseHeight;
    heli.cameraTargetOffset.y = view.target;
    heli.fly = fly;
    if (mode !== 'person') from.position.y = PARKED;
    state = 'fly';
    height = CRUISE;
    age = yaw = 0;
    spot = null;
    selectMode('helicopter');
    burst();
    onChange(true);
    return true;
  }

  // The helicopter back to where it stood
  function release() {
    heli.fly = null;
    heli.position.copy(parked.position);
    heli.heading = parked.heading;
    heli.chaseDistance = parked.chaseDistance;
    heli.chaseHeight = parked.chaseHeight;
    heli.cameraTargetOffset.y = parked.target;
    heli.speed = heli.verticalSpeed = 0;
    heli.tiltPivot.rotation.set(0, 0, 0);
    heli.tiltPivot.scale.setScalar(1);
    state = 'none';
  }

  function touchDown() {
    const { x, y, z } = heli.position, { heading } = heli;
    burst();
    release();
    selectMode(mode);
    const vehicle = controllers.getActiveEntity();
    vehicle.speed = 0;
    if (vehicle.vx !== undefined) vehicle.vx = vehicle.vz = vehicle.angularVel = 0;
    controllers.passTo({ x, z, heading, y });
    if (mode === 'car') vehicle.heaveVel = -1.2;
    onChange(false);
  }

  // Steered by the player
  function steer(dt) {
    const { keys } = controllers;
    const throttle = keys.forward - keys.backward;
    height = clamp(height + (keys.up - keys.down) * 9 * dt, LOWEST, HIGHEST);
    heli.speed += throttle * POWER * dt;
    if (!throttle) heli.speed *= Math.max(0, 1 - DRAG * dt);
    heli.speed = clamp(heli.speed, -BACKWARDS, FASTEST);
    yaw += ((keys.left - keys.right) * TURN - yaw) * (1 - Math.exp(-dt * 7));
    return height;
  }

  // Finds its own way down
  function descend(dt) {
    age += dt;
    spot ??= pickSpot(spots, { x: heli.position.x, z: heli.position.z, heading: heli.heading }, busy(), isClear);
    const dx = spot.x - heli.position.x, dz = spot.z - heli.position.z, far = Math.hypot(dx, dz);
    waiting = far < closest - 2 * dt ? 0 : waiting + dt;
    closest = Math.min(closest, far);
    if ((waiting > PATIENCE || age > LONGEST) && far > 2) {
      heli.position.set(spot.x, CRUISE, spot.z);
      heli.heading = spot.heading;
      heli.speed = age = waiting = 0;
      onJump();
      return CRUISE;
    }
    const pace = Math.min(GLIDE, far * 1.6);
    const step = Math.min(1, pace * dt / (far || 1));
    heli.position.x += dx * step;
    heli.position.z += dz * step;
    heli.speed = 0;
    yaw = clamp(angleTo(heli.heading, far > 14 ? Math.atan2(dx, dz) : spot.heading) * 4, -3, 3);
    heli.pitchAngle += (Math.min(0.2, far * 0.01) - heli.pitchAngle) * Math.min(1, dt * 5);
    return far < 5 ? 0 : CRUISE;
  }

  function fly(dt, elapsed) {
    const p = heli.position, fromX = p.x, fromZ = p.z;
    const target = state === 'land' ? descend(dt) : steer(dt);
    heli.heading += yaw * dt;
    const sin = Math.sin(heli.heading), cos = Math.cos(heli.heading);
    p.x += sin * heli.speed * dt;
    p.z += cos * heli.speed * dt;

    const shore = shoreAt(p.z);
    p.x = clamp(p.x, shore.westX - OFFSHORE, shore.eastX + OFFSHORE);
    for (const g of giants()) {
      const dx = p.x - g.x, dz = p.z - g.z, far = Math.hypot(dx, dz) || 1;
      if (far >= g.r + RADIUS || p.y > g.top) continue;
      p.x = g.x + dx / far * (g.r + RADIUS);
      p.z = g.z + dz / far * (g.r + RADIUS);
    }
    if (state !== 'land' || target) controllers.resolveHorizontalCollision(p, RADIUS, null, heli);
    // Along a wall it keeps only the speed it really has, and turns with the wall
    if (state === 'fly' && dt > 0) {
      const mx = p.x - fromX, mz = p.z - fromZ, along = (mx * sin + mz * cos) / dt;
      if (Math.abs(heli.speed) - Math.abs(along) > 0.4) {
        const across = (mx * cos - mz * sin) / dt;
        if (heli.speed > 3) heli.heading += clamp(Math.atan2(across, Math.max(1, along)), -1, 1) * dt * 3;
        heli.speed = Math.sign(heli.speed) * Math.max(0, along * Math.sign(heli.speed));
      }
    }

    const floor = floorBelow();
    const rise = clamp((floor + target - p.y) * 1.8, -SINK, CLIMB);
    heli.verticalSpeed += (rise - heli.verticalSpeed) * (1 - Math.exp(-dt * 5));
    p.y = Math.max(floor + (target ? 0.25 : 0), p.y + heli.verticalSpeed * dt);
    if (p.y - floor < 7 && Math.random() < dt * 30) {
      particles.dust(1, { x: p.x, y: floor + 0.3, z: p.z, spread: 3, burst: 5, size: [0.8, 1.8], alpha: 0.22, drag: 1.6, life: [0.5, 1.2], color: 0xb9b2a6 });
    }

    if (state === 'fly') heli.pitchAngle += (heli.speed / FASTEST * 0.26 - heli.pitchAngle) * Math.min(1, dt * 5);
    heli.rollAngle += (-yaw * 0.2 - heli.rollAngle) * Math.min(1, dt * 5);
    heli.tiltPivot.rotation.set(heli.pitchAngle, 0, heli.rollAngle);
    heli.tiltPivot.position.y = Math.sin(elapsed * 2.6) * 0.12 * Math.min(1, (p.y - floor) / 5);
    const grown = state === 'land' ? 1 : Math.min(1, (age += dt) / POP);
    heli.tiltPivot.scale.setScalar(SCALE * (0.35 + grown * (1 - 0.35) + Math.sin(grown * Math.PI) * 0.18));
    if (state === 'land' && !target && p.y - floor < 0.12 && Math.hypot(spot.x - p.x, spot.z - p.z) < 0.6 && Math.abs(angleTo(heli.heading, spot.heading)) < 0.1) touchDown();
  }

  return {
    start,
    get active() { return state !== 'none'; },
    get flying() { return state === 'fly'; },
    // Time is up
    land() {
      if (state !== 'fly') return;
      state = 'land';
      closest = Infinity;
      age = waiting = 0;
      spot = null;
    },
    cancel() {
      if (state !== 'none') release();
    },
    get spot() { return state === 'land' ? spot : null; }
  };
}

export { createHelicopterRide, landingSpots, pickSpot };
