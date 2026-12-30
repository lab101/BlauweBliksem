import * as THREE from 'three/webgpu';
import { float, instancedBufferAttribute, mix, positionGeometry, uv, vec3, vec4 } from 'three/tsl';
import { transparentEffectMRT } from './tsl-materials.js';
import { Customer } from './customer.js';
import { personOf } from './people-types.js';
import { isFamous } from './famous-places.js';

// Tourists at the famous places: they stroll about, look up, pose, and take pictures with a flash
const GROUPS = 42, NEAR = [16, 95], GONE = 130, AHEAD = 1.1; // of 2 or so at the usual crowd; m from the player; s
const STROLLS = 0.5; // share of them that walk about
const FLASH = 0.14, QUIET = 0.7; // s one lasts, and at least between two: never more than one or two in a second
const between = (a, b) => a + Math.random() * (b - a);
const KINDS = Array.from({ length: 400 }, (_, i) => i).filter((i) => personOf(i).kind === 'tourist');

// A small star of light that always faces the camera
function createFlashes(scene, room = 6) {
  const at = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage), material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const place = instancedBufferAttribute(at), p = uv().sub(0.5).mul(2), core = float(1).sub(p.length()).clamp(0, 1);
  const rays = float(1).sub(p.x.abs()).clamp(0, 1).mul(float(0.035).div(p.y.abs().add(0.035))).add(float(1).sub(p.y.abs()).clamp(0, 1).mul(float(0.035).div(p.x.abs().add(0.035)))).mul(core);
  material.positionNode = place.xyz;
  material.scaleNode = mix(0.35, 0.95, place.w);
  material.colorNode = vec4(vec3(1, 0.97, 0.9).mul(core.pow(3).mul(1.6).add(rays)).mul(place.w).mul(2.2), 1);
  material.mrtNode = transparentEffectMRT;
  const sprite = new THREE.Sprite(material);
  sprite.count = room;
  sprite.frustumCulled = false;
  sprite.name = 'CameraFlashes';
  scene.add(sprite);
  const live = Array.from({ length: room }, () => ({ x: 0, y: -100, z: 0, left: 0 }));
  let quiet = 0;
  return {
    live,
    // False while the last one was too short ago
    fire(x, y, z) {
      if (quiet > 0) return false;
      quiet = QUIET;
      Object.assign(live.reduce((a, b) => (a.left < b.left ? a : b)), { x, y, z, left: FLASH });
      return true;
    },
    update(dt) {
      quiet -= dt;
      live.forEach((one, i) => { one.left = Math.max(0, one.left - dt); at.setXYZW(i, one.x, one.left ? one.y : -100, one.z, Math.sin(Math.PI * Math.min(1, one.left / FLASH))); });
      at.needsUpdate = true;
    }
  };
}

// free(x, z, r): pavement where nothing stands. guests: people the street draws
function createTourists({ scene, guests, player, height, free }) {
  const flashes = createFlashes(scene), groups = [];
  const ground = (owner, x, z) => height(x, z);
  let share = 1, wait = 0, clock = 0, was = { x: Infinity, z: 0 };

  function add(group, x, z, facing, does) {
    const type = personOf(KINDS[Math.floor(Math.random() * KINDS.length)]), body = new Customer({ x, z, facing }, Math.random, { ...type, wear: type.wear.filter((w) => w !== 'cup' && (does === 'photo' || w !== 'phone')).concat(does === 'photo' && !type.wear.includes('phone') ? 'phone' : []) });
    group.people.push({ body, home: { x, z, facing }, does, rest: 0, next: between(1, 12), phase: Math.random() * 20 });
    guests.push(body);
  }
  function drop(group) {
    for (const { body } of group.people) { const i = guests.indexOf(body); if (i >= 0) guests.splice(i, 1); }
    groups.splice(groups.indexOf(group), 1);
  }
  function settle(jumped) {
    const a = Math.random() * Math.PI * 2, far = between(jumped ? 9 : NEAR[0], NEAR[1]), x = player.x + Math.cos(a) * far, z = player.z + Math.sin(a) * far, yaw = Math.random() * Math.PI * 2;
    if (!isFamous(x, z) || !free(x, z, 0.8) || groups.some((g) => Math.hypot(g.x - x, g.z - z) < 7)) return;
    const group = { x, z, people: [] }, sin = Math.sin(yaw), cos = Math.cos(yaw), luck = Math.random();
    const spot = (ahead, side) => [x + sin * ahead + cos * side, z + cos * ahead - sin * side];
    if (Math.random() < STROLLS) {
      const count = 1 + Math.floor(Math.random() * 3);
      Object.assign(group, { yaw, pace: between(0.85, 1.3), wait: 0 });
      for (let i = 0; i < count; i++) { const side = (i - (count - 1) / 2) * 0.62, [px, pz] = spot(0, side); add(group, px, pz, yaw, 'stroll'); group.people[i].side = side; group.people[i].pace = group.pace; }
      groups.push(group);
      return;
    }
    const seat = (ahead, side, facing, does) => { const [px, pz] = spot(ahead, side); if (free(px, pz, 0.35)) add(group, px, pz, facing, does); };
    if (luck < 0.45) {
      // One takes a picture of one to three others
      seat(0, 0, yaw, 'photo');
      const count = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) seat(2.7 + (i % 2) * 0.12, (i - (count - 1) / 2) * 0.58, yaw + Math.PI, 'pose');
    } else if (luck < 0.75) { seat(0, 0, yaw, 'photo'); if (Math.random() < 0.6) seat(0.1, 0.7, yaw + between(-0.4, 0.4), 'look'); } else {
      for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) seat(Math.sin(i * 2.1) * 0.65, Math.cos(i * 2.1) * 0.65, yaw + between(-0.9, 0.9), i ? 'look' : 'point');
    }
    if (group.people.length) groups.push(group);
  }

  // Somewhere else in a straight line over the pavement, rather on than back
  function stroll(group, dt) {
    if (group.people.some(({ body, home, rest }) => !body.fall && (rest > 0 || Math.hypot(body.x - home.x, body.z - home.z) > 0.3))) return;
    if ((group.wait -= dt) > 0) return;
    group.wait = Math.random() < 0.7 ? 0.3 : between(2, 6);
    for (let k = 0; k < 5; k++) {
      const yaw = group.yaw + (Math.random() - 0.5) * (k < 2 ? 0.9 : k < 4 ? 3 : 6.2), sin = Math.sin(yaw), cos = Math.cos(yaw), most = between(9, 26);
      let far = 0;
      while (far < most && free(group.x + sin * (far + 1.3), group.z + cos * (far + 1.3), 0.7)) far += 1.3;
      if (far < 3) continue;
      Object.assign(group, { yaw, x: group.x + sin * far, z: group.z + cos * far });
      for (const { home, side } of group.people) Object.assign(home, { x: group.x + cos * side, z: group.z - sin * side, facing: yaw });
      return;
    }
  }

  function act(one, dt) {
    const { body, home, does } = one;
    if (body.fall) return;
    const speed = Math.hypot(player.vx, player.vz), dx = body.x - player.x, dz = body.z - player.z, near = Math.hypot(dx, dz);
    if (player.active && speed > 2.5 && near < 40) {
      const ahead = (dx * player.vx + dz * player.vz) / speed, side = (dx * player.vz - dz * player.vx) / speed;
      if (ahead > -player.halfL && ahead < player.halfL + speed * AHEAD + 1.5 && Math.abs(side) < player.halfW + 1.1) {
        const way = side < 0 ? -1 : 1;
        body.walkTo(dt, body.x + player.vz / speed * way * 2, body.z - player.vx / speed * way * 2, 4.2);
        one.rest = 1.6;
      }
    }
    // A fast car that comes past is worth a picture
    const passes = does === 'photo' && player.active && speed > 9 && near < 24;
    if ((one.rest -= dt) <= 0 && body.walkTo(dt, home.x, home.z, one.pace ?? 1.2)) {
      const facing = passes ? Math.atan2(-dx, -dz) : home.facing;
      body.heading += Math.atan2(Math.sin(facing - body.heading), Math.cos(facing - body.heading)) * Math.min(1, dt * 5);
    }
    body.ax = body.x;
    body.az = body.z;
    body.update(dt, ground);
    if (one.rest > 0) return;
    const { rig } = body, t = clock + one.phase, h = rig.s;
    if (does === 'photo') {
      const up = Math.sin(t * 0.4) * 0.05;
      rig.reach(0, 0.05, (1.52 + up) * h, 0.34);
      rig.reach(1, -0.05, (1.52 + up) * h, 0.34);
      if ((one.next -= dt * (passes ? 5 : 1)) <= 0) {
        const sin = Math.sin(body.heading), cos = Math.cos(body.heading);
        one.next = flashes.fire(body.x + sin * 0.46, height(body.x, body.z) + (1.6 + up) * h, body.z + cos * 0.46) ? between(6, 18) : between(0.8, 3);
      }
    } else if (does === 'pose') {
      const mood = Math.floor(t / 7) % 3;
      if (mood === 0) { rig.reach(0, 0.42, 1.72 * h, 0.1); rig.reach(1, -0.42, 1.72 * h, 0.1); } else if (mood === 1) rig.reach(1, -0.24, 1.5 * h, 0.22);
      else { rig.reach(0, 0.2, 1.0 * h, 0.13); rig.reach(1, -0.2, 1.0 * h, 0.13); }
    } else if (does === 'point' && Math.sin(t * 0.7) > 0) rig.reach(1, -0.2, 1.95 * h, 0.5);
    if (does === 'look' || does === 'point') rig.lookUp(0.45 + Math.sin(t * 0.5) * 0.15, Math.sin(t * 0.31) * 0.5);
  }

  return {
    groups, flashes,
    setShare(to) { share = to; },
    update(dt) {
      clock += dt;
      const jumped = Math.hypot(was.x - player.x, was.z - player.z) > 60;
      was = { x: player.x, z: player.z };
      for (const group of [...groups]) if (Math.hypot(group.x - player.x, group.z - player.z) > GONE) drop(group);
      const most = Math.round(GROUPS * share);
      while (groups.length > most) drop(groups[groups.length - 1]);
      if (jumped) for (let i = 0; i < 420 && groups.length < most; i++) settle(true);
      else if ((wait -= dt) <= 0) { wait = 0.07; if (groups.length < most) settle(false); }
      for (const group of groups) {
        if (group.pace) stroll(group, dt);
        for (const one of group.people) act(one, dt);
      }
      flashes.update(dt);
    }
  };
}

export { createTourists };
