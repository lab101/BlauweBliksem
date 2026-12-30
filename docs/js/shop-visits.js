// People on the pavement who go into a shop, stay a while and come out again.
const FRONT = 1.25, BEHIND = 0.65; // m: where they stand before the door, and how far in they are out of sight
const LEAD = 1.3; // m along the pavement between leaving it and the door
const REACH = 9, OPEN_AT = 1.7; // m from the pavement line to a door at most; from the door when it opens
const PACE = 1.15, HURRY = 3.2; // m/s
const between = (a, b) => a + Math.random() * (b - a);

function createShopVisits(doors, walkable) {
  const known = new WeakMap();

  const clear = (ax, az, bx, bz) => walkable(Math.min(ax, bx) - 0.3, Math.max(ax, bx) + 0.3, Math.min(az, bz) - 0.3, Math.max(az, bz) + 0.3);

  // Doors that open onto a stretch of pavement, by where they are along it
  function doorsOn(track) {
    let list = known.get(track);
    if (list) return list;
    const end = { x: track.ax + track.ux * track.len, z: track.az + track.uz * track.len };
    list = [];
    for (const door of doors.along({ x: track.ax, z: track.az }, end, REACH)) {
      const dx = door.x - track.ax, dz = door.z - track.az;
      const t = dx * track.ux + dz * track.uz, x = track.ax + track.ux * t, z = track.az + track.uz * t;
      const far = (x - door.x) * door.nx + (z - door.z) * door.nz;
      if (t < 3 || t > track.len - 3 || far < FRONT + 0.2 || far > REACH || Math.abs(track.ux * door.nx + track.uz * door.nz) > 0.2) continue;
      list.push({ t, door, ok: null });
    }
    list.sort((a, b) => a.t - b.t);
    known.set(track, list);
    return list;
  }

  function reachable(track, spot) {
    if (spot.ok === null) {
      const { door, t } = spot, fx = door.x + door.nx * FRONT, fz = door.z + door.nz * FRONT;
      const on = (s) => [track.ax + track.ux * s, track.az + track.uz * s];
      spot.ok = clear(...on(t - LEAD), fx, fz) && clear(...on(t + LEAD), fx, fz)
        && clear(fx, fz, door.x + door.nx * 0.5, door.z + door.nz * 0.5);
    }
    return spot.ok;
  }

  const atDoor = (p, door) => p.placed && p.visit?.door === door && p.visit.phase !== 'inside';
  const free = (door, p) => !door.user || door.user === p || !atDoor(door.user, door);

  // Sends p into a shop it is about to pass; true when it goes
  function consider(p) {
    for (const spot of doorsOn(p.route)) {
      const ahead = (spot.t - p.t) * p.dir;
      if (ahead < LEAD - 0.4 || ahead > LEAD + 0.6 || !free(spot.door, p) || !reachable(p.route, spot)) continue;
      const { door } = spot;
      door.user = p;
      p.visit = { door, t: spot.t, phase: 'in', leg: 0, v: p.v, stall: 0, wait: 0, heading: Math.atan2(p.ux * p.dir, p.uz * p.dir),
        way: [[door.x + door.nx * FRONT, door.z + door.nz * FRONT], [door.x - door.nx * BEHIND, door.z - door.nz * BEHIND]] };
      return true;
    }
    return false;
  }

  function comeOut(p) {
    const { visit } = p, { door } = visit;
    door.user = p;
    if (Math.random() < 0.3) p.dir = -p.dir;
    const t = visit.t + p.dir * LEAD;
    visit.phase = 'out';
    visit.leg = visit.v = visit.stall = 0;
    visit.t = t;
    visit.way = [[door.x + door.nx * FRONT, door.z + door.nz * FRONT], [p.ax + p.ux * t, p.az + p.uz * t]];
    visit.heading = Math.atan2(door.nx, door.nz);
    p.rig.placed = false; // stands afresh in the shop
  }

  // One step of p's visit. blocked(p, dx, dz): someone stands in the way; danger(x, z): a vehicle comes close
  function step(p, dt, blocked, danger) {
    const { visit } = p, { door } = visit;
    if (visit.phase === 'inside') {
      visit.wait -= dt;
      if (visit.wait > 0) return;
      const fx = door.x + door.nx * FRONT, fz = door.z + door.nz * FRONT;
      if (!free(door, p) || danger(fx, fz) || blocked(p, door.nx, door.nz, FRONT + BEHIND)) visit.wait = between(0.5, 1.2);
      else comeOut(p);
      return;
    }
    const [x, z] = visit.way[visit.leg], dx = x - p.x, dz = z - p.z, far = Math.hypot(dx, dz);
    const out = (p.x - door.x) * door.nx + (p.z - door.z) * door.nz;
    if (Math.hypot(p.x - door.x, p.z - door.z) < OPEN_AT && (visit.phase === 'in' || visit.leg === 0 || out < FRONT + 0.1)) doors.hold(door);
    const hurry = danger(p.x, p.z);
    // A moment's patience for whoever stands in the way, then round them
    const held = far > 0.05 && !hurry && out > 0.3 && blocked(p, dx / far, dz / far, 0.75);
    visit.stall = held ? visit.stall + dt : Math.max(0, visit.stall - dt * 0.3);
    // The door first has to be open
    const shut = out < FRONT + 0.15 && out > -BEHIND - 0.1 && door.open < 0.75 && (visit.phase === 'out' ? visit.leg === 0 : visit.leg === 1);
    const goal = shut || (held && visit.stall < 1.5) ? 0 : hurry ? HURRY : PACE;
    visit.v += Math.max(-4 * dt, Math.min((hurry ? 8 : 2) * dt, goal - visit.v));
    const go = Math.min(far, visit.v * dt);
    if (far > 1e-4) {
      p.x += dx / far * go;
      p.z += dz / far * go;
      if (far > 0.1) visit.heading = Math.atan2(dx, dz);
    }
    if (far - go > 0.08) return;
    if (++visit.leg < 2) return;
    if (visit.phase === 'in') {
      visit.phase = 'inside';
      visit.wait = between(5, 22);
      return;
    }
    p.t = visit.t;
    p.v = visit.v;
    p.shift = p.shiftTarget = 0;
    p.pause = p.blocked = 0;
    p.visit = null;
  }

  return { consider, step, update: doors.update };
}

export { createShopVisits };
