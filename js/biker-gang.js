import * as THREE from 'three/webgpu';
import { attribute, frontFacing, normalLocal, positionGeometry, positionLocal, select, sin, texture, time, uv, vec2, vertexColor } from 'three/tsl';
import { GangPath } from './gang-path.js';
import { GangRider, HALF_LENGTH, HALF_WIDTH } from './gang-rider.js';
import { gangEmblem, NAME } from './gang-emblem.js';
import { bikerGeometry, patchGeometry } from './biker-model.js';
import { GangConvoy } from './gang-convoy.js';
import { LOOKS } from './gang-looks.js';
import { motorcycleGeometry, motorcycleWheelGeometry, BIKES, REAR, WHEEL } from './motorcycle-model.js';

const SIZE = 9;
const FIRST = 75, PAUSE = [150, 240]; // s of play before the first ride and between rides
const APPEAR = [170, 300], GONE = 280; // m from the player
const LEADING = 0.65; // share of the rides that start ahead of the player and go the same way
const GREET = 75; // m: close enough to be announced
const LONGEST = 150; // s a ride takes at most
const NOTICE = 60; // m around the gang where vehicles matter
const MASS = 330, KNOCK = 1.8; // kg, m/s
const LIE_TIME = 9;

const random = (min, max) => min + Math.random() * (max - min);
const contact = {};
const frontOf = (rider) => BIKES[LOOKS[rider.kind].bike.bike].front;

// A motorcycle gang that rides through the city in formation every few minutes. Its riders can be run over and shot down.
function createBikerGang({ scene, particles, bodies, trafficSystem, explosions, groundAt, onArrive, onCrash, onShot, revenge }) {
  const { edges, isRoadClear } = trafficSystem.network;
  const starts = edges.filter((e) => e.len > 45 && (e.wide ?? e.lanes.length > 1) && e.moves.length);
  const vehicles = [...trafficSystem.cars, ...trafficSystem.buses];

  const paintwork = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide });
  paintwork.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float'));
  const cloth = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75 });
  const emblem = gangEmblem();
  const patchMaterial = new THREE.MeshStandardNodeMaterial({ map: emblem, roughness: 0.8, alphaTest: 0.5 });
  const flagMaterial = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, alphaTest: 0.5, side: THREE.DoubleSide });
  // Reads the right way round on both sides
  flagMaterial.colorNode = texture(emblem, vec2(select(frontFacing, uv().x, uv().x.oneMinus()), uv().y));
  const wave = sin(time.mul(11).add(positionGeometry.z.mul(9))).mul(positionGeometry.z.negate().sub(0.9).max(0)).mul(0.14);
  flagMaterial.positionNode = positionLocal.add(normalLocal.mul(wave));

  const bikeShapes = LOOKS.map((look) => motorcycleGeometry(look.bike)), wheelShape = motorcycleWheelGeometry(), riderShapes = LOOKS.map(bikerGeometry), patchShape = patchGeometry();
  const flagShape = new THREE.PlaneGeometry(0.75, 0.6, 12, 1).rotateY(Math.PI / 2).translate(0, 1.95, -1.28);
  const poleShape = new THREE.CylinderGeometry(0.014, 0.018, 1.75, 6).translate(0, 1.42, -0.9);
  const chrome = new THREE.MeshStandardNodeMaterial({ color: 0xd5dade, roughness: 0.2, metalness: 0.8 });
  const meshes = [];
  const around = new THREE.Sphere(new THREE.Vector3(), 12);
  const instanced = (geometry, material, capacity) => {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.array.fill(0);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.boundingSphere = around;
    scene.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  const bikes = bikeShapes.map((shape) => instanced(shape, paintwork, 1));
  const wheels = instanced(wheelShape, paintwork, SIZE * 2);
  const people = riderShapes.map((shape) => instanced(shape, cloth, 1));
  const patches = instanced(patchShape, patchMaterial, SIZE);
  patches.castShadow = false;
  const flags = instanced(flagShape, flagMaterial, 2);
  const poles = instanced(poleShape, chrome, 2);
  for (const [geometry, material] of [...bikeShapes.map((shape) => [shape, paintwork]), [wheelShape, paintwork], [patchShape, patchMaterial], ...riderShapes.map((shape) => [shape, cloth])]) bodies.prepare({ geometry, material });

  const convoy = new GangConvoy();
  trafficSystem.convoy = convoy;
  const riders = [];
  const marks = []; // what traffic brakes for, one per rider
  const pose = new THREE.Object3D(), part = new THREE.Matrix4(), full = new THREE.Matrix4();
  const velocity = new THREE.Vector3(), spin = new THREE.Vector3();
  pose.rotation.order = 'YXZ';
  let path = null, front = 0, age = 0, met = false, onward = false, wait = FIRST, warmup = 3;

  function place(rider) {
    pose.position.set(rider.x, rider.y, rider.z);
    pose.rotation.set(0, rider.heading, -rider.lean);
    pose.updateMatrix();
    return pose.matrix;
  }

  function wheelMatrix(rider, z) {
    part.makeRotationX(rider.roll / WHEEL).setPosition(0, WHEEL, z);
    return full.multiplyMatrices(pose.matrix, part);
  }

  function leave(pause = random(...PAUSE)) {
    revenge.reset();
    for (const mark of marks) drop(mark);
    marks.length = riders.length = 0;
    path = null;
    wait = pause;
  }

  function drop(mark) {
    const i = trafficSystem.wrecks.indexOf(mark);
    if (i >= 0) trafficSystem.wrecks.splice(i, 1);
  }

  // Sets off far ahead of the player and going the same way, or from a road out of sight that leads towards the player
  function ride(player, leads = Math.random() < LEADING) {
    const { x, z } = player.position;
    const facing = Math.sin(player.heading), ahead = Math.cos(player.heading);
    let best = null, most = -Infinity;
    for (const e of starts) {
      const dx = x - e.sx, dz = z - e.sz, far = Math.hypot(dx, dz);
      if (far < APPEAR[0] || far > APPEAR[1]) continue;
      const seen = -(dx * facing + dz * ahead) / far; // coming from the front is nicest
      const towards = leads ? e.dx * facing + e.dz * ahead : (e.dx * dx + e.dz * dz) / far;
      if (towards < 0.6 || (leads && seen < 0.9)) continue;
      const score = towards + seen * 0.5 + e.lanes.length * 0.15 + Math.random() * 0.5;
      if (score > most) [best, most] = [e, score];
    }
    if (!best) return leads && ride(player, false);
    if (path) leave();
    path = new GangPath(best);
    front = Math.min(best.len - 5, 32);
    age = 0;
    met = false;
    onward = leads;
    // The leader is always there, the others take turns
    const others = LOOKS.map((_, i) => i).slice(1).sort(() => Math.random() - 0.5);
    for (let i = 0; i < SIZE; i++) {
      const rider = new GangRider(i);
      rider.s = Math.max(1, front - rider.back);
      rider.kind = i ? others[i - 1] : 0;
      rider.y = 0;
      rider.flag = i === 0 || i === 3;
      rider.ride(0, front, path, 12);
      rider.engine = i % 3 === 0; // a few engines make the sound of all
      riders.push(rider);
      marks.push({ x: 0, z: 0, r: 0.7, rider });
    }
    return true;
  }

  function remove(rider) {
    riders.splice(riders.indexOf(rider), 1);
    const i = marks.findIndex((mark) => mark.rider === rider);
    drop(marks[i]);
    marks.splice(i, 1);
    // The next one leads
    if (rider.index === 0 && riders.length) {
      riders.forEach((r, k) => r.join(k));
      front = riders[0].s;
    }
  }

  // Bike and rider come apart and tumble along with (vx, vz)
  function crash(rider, vx, vz, lift) {
    const matrix = place(rider).clone();
    const sin = Math.sin(rider.heading), cos = Math.cos(rider.heading);
    const point = (along, height) => [rider.x + sin * along, rider.y + height, rider.z + cos * along];
    const side = Math.random() < 0.5 ? -1 : 1;
    const wheelsOn = [frontOf(rider), REAR].map((z) => ({ geometry: wheelShape, material: paintwork, matrix: wheelMatrix(rider, z).clone() }));
    bodies.add({
      pieces: [{ geometry: bikeShapes[rider.kind], material: paintwork, matrix }, ...wheelsOn],
      a: point(-0.8, 0.42), b: point(0.9, 0.42), ra: 0.24, bounce: 0.25, lifetime: LIE_TIME,
      velocity: velocity.set(vx, lift * 0.55, vz), spin: spin.set(sin * side * 5 + cos * random(-1, 1), random(-4, 4), cos * side * 5 - sin * random(-1, 1))
    });
    bodies.add({
      pieces: [{ geometry: riderShapes[rider.kind], material: cloth, matrix }, { geometry: patchShape, material: patchMaterial, matrix }],
      a: point(0.15, 0.5), b: point(-0.15, 1.65), ra: 0.24, bounce: 0.15, lifetime: LIE_TIME,
      velocity: velocity.set(vx * 1.1 + cos * side, lift, vz * 1.1 - sin * side), spin: spin.set(cos * random(1, 4), random(-2, 2), -sin * random(1, 4))
    });
    const at = { x: rider.x, y: rider.y + 0.6, z: rider.z, ground: rider.y, vx: vx * 0.5, vz: vz * 0.5 };
    particles.sparks(50, { ...at, burst: 7, up: 5 });
    particles.chunks(18, { ...at, burst: 5, up: 5, size: [0.05, 0.16], shape: [1, 0.3, 1.2], colors: [LOOKS[rider.kind].bike.paint, LOOKS[rider.kind].bike.stripe, 0xd5dade, 0x17181b] });
    particles.dust(6, { ...at, y: rider.y + 0.3, burst: 2, size: [0.6, 1.1], color: 0x8d877e, alpha: 0.35 });
    remove(rider);
  }

  // Hit by a donut or candy, or stepped on by a giant
  function shoot(rider, vx, vz) {
    if (!riders.includes(rider)) return;
    const { x, y, z, heading, speed } = rider;
    particles.flames(18, { x, y: y + 0.6, z, spread: 0.6, burst: 5, vy: 2.5, size: [0.8, 1.7], grow: 1, alpha: 0.7, drag: 2.2, life: [0.3, 0.7], color: 0xffa640, end: 0xd42000 });
    particles.dust(8, { x, y: y + 0.9, z, spread: 0.6, burst: 2, vy: 2.4, size: [0.8, 1.5], alpha: 0.5, life: [1, 2], color: 0x1b1918, end: 0x3a3735 });
    crash(rider, Math.sin(heading) * speed * 0.6 + vx * 0.12, Math.cos(heading) * speed * 0.6 + vz * 0.12, random(5, 7));
    onShot(x, y + 0.7, z);
  }

  // Whether the player's vehicle runs into a rider, looking at its whole way since the last frame
  function touches(player, rider, halfW, halfL) {
    const fromX = player.prevX ?? player.position.x, fromZ = player.prevZ ?? player.position.z;
    const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
    const turn = rider.heading - player.heading;
    const wide = Math.abs(Math.cos(turn)) * HALF_WIDTH + Math.abs(Math.sin(turn)) * HALF_LENGTH;
    const long = Math.abs(Math.cos(turn)) * HALF_LENGTH + Math.abs(Math.sin(turn)) * HALF_WIDTH;
    for (const t of [1, 0.5]) {
      const dx = rider.x - fromX - (player.position.x - fromX) * t, dz = rider.z - fromZ - (player.position.z - fromZ) * t;
      const across = dx * cos - dz * sin, along = dx * sin + dz * cos;
      if (Math.abs(across) > halfW + wide || Math.abs(along) > halfL + long) continue;
      contact.across = across;
      return true;
    }
    return false;
  }

  function meet(player) {
    if (player.type !== 'car') return;
    const halfW = player.halfWidth ?? 0.86, halfL = player.halfLength ?? 2.18;
    const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
    const vx = sin * player.speed + (player.vx || 0), vz = cos * player.speed + (player.vz || 0);
    for (const rider of [...riders]) {
      if (Math.abs(rider.x - player.position.x) > 9 || Math.abs(rider.z - player.position.z) > 9 || Math.abs(rider.y - player.position.y) > 1.6) continue;
      if (!touches(player, rider, halfW, halfL)) continue;
      const rx = Math.sin(rider.heading) * rider.speed, rz = Math.cos(rider.heading) * rider.speed;
      const speed = Math.hypot(vx - rx, vz - rz);
      if (speed < KNOCK) {
        rider.speed = Math.min(rider.speed, Math.max(0, vx * Math.sin(rider.heading) + vz * Math.cos(rider.heading)));
        continue;
      }
      const share = MASS / (MASS + (player.mass ?? 1700) * 2.4);
      const away = Math.sign(contact.across || 1) * Math.min(4, speed * 0.25);
      player.speed -= ((vx - rx) * sin + (vz - rz) * cos) * share;
      player.heaveVel += Math.min(0.5, speed * 0.03);
      player.rollVel += Math.sign(contact.across || 1) * Math.min(0.5, speed * 0.02);
      const { x, y, z } = rider;
      crash(rider, vx * 0.85 + rx * 0.15 + cos * away, vz * 0.85 + rz * 0.15 - sin * away, Math.min(6.5, 1.5 + speed * 0.2));
      onCrash(rider, x, y + 0.6, z, speed);
      revenge.start(riders, player);
    }
  }

  function draw() {
    around.makeEmpty();
    for (const rider of riders) around.expandByPoint(pose.position.set(rider.x, rider.y, rider.z));
    around.radius = Math.max(0, around.radius) + 4;
    let flagged = 0, seated = 0;
    riders.forEach((rider, i) => {
      const matrix = place(rider);
      bikes[rider.kind].setMatrixAt(0, matrix);
      if (!rider.off) patches.setMatrixAt(seated++, matrix);
      people[rider.kind].setMatrixAt(0, matrix);
      if (rider.flag) {
        flags.setMatrixAt(flagged, matrix);
        poles.setMatrixAt(flagged++, matrix);
      }
      wheels.setMatrixAt(i * 2, wheelMatrix(rider, frontOf(rider)));
      wheels.setMatrixAt(i * 2 + 1, wheelMatrix(rider, REAR));
    });
    const counts = new Map([[patches, seated], [wheels, riders.length * 2], [flags, flagged], [poles, flagged], ...[...bikes, ...people].map((mesh, i) => [mesh, riders.some((rider) => rider.kind === i % LOOKS.length && !(rider.off && i >= LOOKS.length)) ? 1 : 0])]);
    for (const [mesh, count] of counts) {
      mesh.visible = count > 0 || warmup > 0;
      if (!count) continue;
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // After the player, who ran over one of them
  function pursue(dt, player) {
    revenge.update(dt, riders, player);
    revenge.dents.update();
    if (!revenge.active) leave();
    for (const mark of marks) Object.assign(mark, { x: mark.rider.x, z: mark.rider.z });
    convoy.update(dt, null);
    draw();
  }

  function update(dt, player, playing) {
    if (!path && playing) {
      wait -= dt;
      if (wait <= 0 && !ride(player)) wait = 5;
    }
    if (path && revenge.active) return pursue(dt, player);
    if (path) {
      age += dt;
      const px = player.position.x, pz = player.position.z;
      const lead = riders[0];
      const far = lead ? Math.hypot(lead.x - px, lead.z - pz) : Infinity;
      if (!met && far < GREET) {
        met = true;
        onArrive(NAME);
      }
      // Ahead of the player or past them they ride straight on
      const last = path.points[path.points.length - 1];
      const target = met || onward ? { x: last.x + (last.x - px), z: last.z + (last.z - pz) } : { x: px, z: pz };
      const goes = lead && path.reach(front + 60, target.x, target.z);
      if (!goes || (far > GONE && (met || far > GONE * 1.7)) || (age > LONGEST && far > 150)) leave();
    }
    if (path) {
      path.forget(front);
      const [lead] = riders;
      const near = vehicles.filter((v) => v.edge && Math.abs(v.x - lead.x) < NOTICE && Math.abs(v.z - lead.z) < NOTICE)
        .map((v) => ({ x: v.x, z: v.z, yaw: v.yaw + v.yawOffset, half: v.half, halfWidth: v.halfWidth, speed: v.speed }));
      if (player.type !== 'helicopter') near.push({ x: player.position.x, z: player.position.z, yaw: player.heading, half: player.halfLength ?? 1, halfWidth: player.halfWidth ?? 0.5, speed: player.speed || 0 });
      for (const rider of riders) rider.ride(dt, front, path, rider.look(path, near, riders, isRoadClear));
      front = lead.s;
      for (const mark of marks) {
        const { rider } = mark;
        rider.y = groundAt(rider.x, rider.z, rider.y);
        mark.x = rider.x;
        mark.z = rider.z;
        const listed = trafficSystem.wrecks.includes(mark);
        if (rider.waits && listed) drop(mark);
        else if (!rider.waits && !listed) trafficSystem.wrecks.push(mark);
      }
      meet(player);
    }
    convoy.update(dt, riders[0], riders.length ? riders[0].s - riders[riders.length - 1].s : 0);
    revenge.dents.update();
    if (warmup > 0) warmup--;
    draw();
  }

  // Riders as targets for whatever blows up vehicles
  explosions.join((near, x, z, range) => {
    for (const rider of riders) {
      if (Math.abs(rider.x - x) > range || Math.abs(rider.z - z) > range) continue;
      near.push({ source: rider, x: rider.x, y: rider.y, z: rider.z, yaw: rider.heading, halfWidth: HALF_WIDTH, halfLength: HALF_LENGTH, height: 1.75, blowUp: (vx, vz) => shoot(rider, vx, vz) });
    }
  });

  return { update, ride, riders, reset: () => leave(FIRST), get riding() { return !!path; } };
}

export { createBikerGang };
