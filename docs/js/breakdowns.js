import * as THREE from 'three/webgpu';
import { BODY_SPECS } from './cars.js';
import { Customer } from './customer.js';
import { besideKerb, beside } from './pull-over.js';
import { createSceneProps } from './scene-props.js';
import { engineBay, hoodLid, triangle } from './street-scene-models.js';

const FIRST = 25, PAUSE = [50, 110]; // s until a car breaks down, and between two of them
const FAR = [70, 210], GONE = 170; // m from the player
const AHEAD = [22, 70], ROOM = 20, QUEUE = 45; // m to where it comes to a stop; from there to the end of its street, and to its start
const LONG = 45; // s it stands at least
const TRIANGLE = 5.5; // m behind the car
const KINDS = ['sedan', 'suv', 'taxi', 'minivan', 'pickup'];
const OPEN = 0.95; // rad
const between = ([a, b]) => a + Math.random() * (b - a);

function heightAt(line, z) {
  for (let i = 1; i < line.length; i++) {
    const [za, a] = line[i - 1], [zb, b] = line[i];
    if (z <= za && z >= zb) return a + (b - a) * (za - z) / (za - zb);
  }
  return z > line[0][0] ? line[0][1] : line[line.length - 1][1];
}

// Now and then a car of the traffic breaks down: it pulls over with its hazard lights on, its driver gets out and puts a
// warning triangle behind it. Sometimes its hood is open and it smokes. Traffic passes it like any parked van.
function createBreakdowns({ scene, cars, network, guests, player, height, bodies, particles, onKnock = () => {} }) {
  const props = createSceneProps(scene, { triangle, engineBay }), lid = new THREE.InstancedMesh(hoodLid(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 }), 1);
  lid.setColorAt(0, new THREE.Color(1, 1, 1));
  lid.frustumCulled = false;
  lid.castShadow = lid.receiveShadow = true;
  scene.add(lid);
  bodies.prepare({ geometry: props.geometry('triangle'), material: props.material });
  const usable = cars.filter((v) => KINDS.includes(v.bodyType) && !v.isPolice && BODY_SPECS[v.bodyType]);
  const pose = new THREE.Object3D(), paint = new THREE.Color(), ground = (owner, x, z) => height(x, z);
  let now = null, wait = FIRST, warmup = 3, clock = 0;
  pose.rotation.order = 'YXZ';

  function choose() {
    let best = null, most = -Infinity;
    for (const v of usable) {
      const e = v.edge;
      if (!e || v.conn || v.panic || v.delivery || e.lanes.length < 2 || v.lane !== e.lanes.length - 1 || Math.abs(v.dl) > 0.4) continue;
      const dx = v.x - player.x, dz = v.z - player.z, far = Math.hypot(dx, dz);
      if (far < FAR[0] || far > FAR[1]) continue;
      const s = v.s + between(AHEAD);
      if (s < QUEUE || s > e.len - ROOM) continue;
      if (network.curbTaken?.(e.sx + e.dx * s + e.rx * (e.half - 0.9), e.sz + e.dz * s + e.rz * (e.half - 0.9), 6)) continue;
      const aside = besideKerb(network, v, s), score = (dx * player.fx + dz * player.fz) / far + Math.random() * 0.5;
      if (aside > 1.9 && score > most) [best, most] = [{ v, s, aside, edge: e }, score];
    }
    return best;
  }

  function start({ v, s, aside, edge }) {
    v.delivery = { edge, s, aside };
    now = { v, stop: v.delivery, phase: 'drive', age: 0, driver: null, smokes: Math.random() < 0.65, way: null, leg: 0, triangle: null, puff: 0, hood: 0 };
  }

  function getOut() {
    const { v } = now, door = beside(v, v.yaw, 0.2, v.halfWidth + 0.5), back = beside(v, v.yaw, -v.half - TRIANGLE + 0.7, v.halfWidth + 0.35);
    now.driver = new Customer({ x: door[0], z: door[1], facing: v.yaw + Math.PI });
    guests.push(now.driver);
    now.stop.out = true;
    const post = now.smokes ? beside(v, v.yaw, v.half + 0.55, 0.35) : beside(v, v.yaw, -v.half * 0.4, v.halfWidth + 0.6);
    now.way = [back, beside(v, v.yaw, v.half + 0.3, v.halfWidth + 0.45), post];
    if (!now.smokes) now.way.splice(1, 1);
    now.phase = 'stand';
  }

  function finish() {
    const i = guests.indexOf(now.driver);
    if (i >= 0) guests.splice(i, 1);
    if (now.v.delivery === now.stop) now.v.delivery = null;
    now = null;
    wait = between(PAUSE);
  }

  function walk(dt) {
    const { driver, way, v } = now;
    if (driver.fall) return;
    if (now.leg < way.length) {
      if (driver.walkTo(dt, ...way[now.leg], 1.5)) {
        if (now.leg++ === 0) {
          const [x, z] = beside(v, v.yaw, -v.half - TRIANGLE, 0.1);
          now.triangle = { kind: 'triangle', x, y: height(x, z), z, yaw: v.yaw };
        }
      }
    } else {
      const facing = now.smokes ? v.yaw + Math.PI : v.yaw - Math.PI / 2 - 0.8;
      driver.heading += Math.atan2(Math.sin(facing - driver.heading), Math.cos(facing - driver.heading)) * Math.min(1, dt * 5);
    }
    driver.ax = driver.x;
    driver.az = driver.z;
    const idle = now.leg >= way.length, calls = clock % 14 > 9;
    driver.update(dt, ground, { wave: idle && calls && !now.smokes });
    if (idle && now.smokes) {
      const { rig } = driver;
      if (calls) rig.reach(1, -0.08, 1.56, 0.14); // scratches their head
      else rig.reach(1, -0.14 + Math.sin(clock * 2) * 0.05, 1.02, 0.42);
      rig.reach(0, 0.26, 1.0, 0.36);
    }
  }

  function knock() {
    const { triangle: t } = now, speed = Math.hypot(player.vx, player.vz);
    if (!t || !player.active || speed < 1.5) return;
    const dx = t.x - player.x, dz = t.z - player.z;
    if (Math.abs(dx * player.fx + dz * player.fz) > player.halfL + 0.2 || Math.abs(dx * player.fz - dz * player.fx) > player.halfW + 0.25 || Math.abs((player.y ?? t.y) - t.y) > 1.5) return;
    pose.position.set(t.x, t.y, t.z);
    pose.rotation.set(0, t.yaw, 0);
    pose.scale.set(1, 1, 1);
    pose.updateMatrix();
    bodies.add({
      pieces: [{ geometry: props.geometry('triangle'), material: props.material, matrix: pose.matrix.clone() }], a: [t.x, t.y + 0.05, t.z], b: [t.x, t.y + 0.45, t.z], ra: 0.06, bounce: 0.45, lifetime: 12,
      velocity: new THREE.Vector3(player.vx * 0.9, 2.5 + speed * 0.13, player.vz * 0.9), spin: new THREE.Vector3(between([-9, 9]), between([-9, 9]), between([-9, 9]))
    });
    now.triangle = null;
    onKnock(t.x, t.y + 0.3, t.z, speed);
  }

  function smoke(dt, spec) {
    const { v } = now, [x, z] = beside(v, v.yaw, spec.cabin.cowl + 0.75, 0);
    now.puff -= dt;
    if (now.puff > 0 || Math.hypot(x - player.x, z - player.z) > 150) return;
    now.puff = 0.11;
    particles.dust(1, { x, y: (v.y || 0) + 1.05, z, spread: 0.28, burst: 0.25, vx: 0.25, vz: 0.1, vy: 0.9, size: [0.35, 0.7], grow: 1.1, alpha: 0.3, life: [1.6, 3], color: 0xc9ccce, end: 0xe6e8ea });
  }

  function drawCar(things) {
    const { v, hood } = now, spec = BODY_SPECS[v.bodyType], back = spec.cabin.cowl + 0.06, front = Math.min(spec.zFront - 0.16, spec.edge[0][0]), long = front - back, wide = 2 * heightAt(spec.halfWidth, (front + back) / 2) - 0.36;
    const high = heightAt(spec.edge, back) + 0.03, low = heightAt(spec.edge, front) + 0.03, y = v.y || 0, tilt = Math.atan2(high - low, long);
    const [mx, mz] = beside(v, v.yaw, (back + front) / 2, 0), [hx, hz] = beside(v, v.yaw, back, 0);
    things.push({ kind: 'engineBay', x: mx, y: y + (high + low) / 2, z: mz, yaw: v.yaw, pitch: tilt });
    pose.position.set(hx, y + high + 0.02, hz);
    pose.rotation.set(tilt - OPEN * hood, v.yaw, 0);
    pose.scale.set(wide, 1, long);
    pose.updateMatrix();
    lid.setMatrixAt(0, pose.matrix);
    lid.setColorAt(0, paint.fromArray(v.paint));
    lid.instanceMatrix.needsUpdate = lid.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    clock += dt;
    if (!now && (wait -= dt) < 0) {
      const found = choose();
      if (found) start(found); else wait = 2;
    }
    const things = [];
    let hood = false;
    if (now) {
      const { v, stop } = now, away = Math.hypot(v.x - player.x, v.z - player.z);
      now.age += dt;
      if (v.edge !== stop.edge || v.conn || v.delivery !== stop) {
        // Blown up or pushed away: who is left stays until the player is gone
        if (v.delivery === stop) v.delivery = null;
        now.lost = true;
      }
      if (now.lost && !now.driver) finish();
      else if (now.phase === 'drive') {
        if (v.speed < 0.08 && stop.s - v.s < 1.6) { now.phase = 'halt'; now.halt = 1.5; }
        else if (v.s > stop.s + 4 || now.age > 40) finish();
      } else if (now.phase === 'halt') { if ((now.halt -= dt) < 0) getOut(); }
      else if (away > GONE && (now.lost || now.age > LONG)) finish();
      if (now?.driver) {
        walk(dt);
        knock();
        if (now.triangle) things.push(now.triangle);
        if (now.smokes && !now.lost && now.leg >= now.way.length - 1) {
          now.hood = Math.min(1, now.hood + dt * 1.4);
          if (now.hood > 0.02) { hood = true; drawCar(things); }
          smoke(dt, BODY_SPECS[v.bodyType]);
        }
      }
    }
    props.draw(things);
    lid.visible = hood || warmup > 0;
    if (warmup > 0) {
      warmup--;
      if (!hood) { pose.position.set(0, -500, 0); pose.updateMatrix(); lid.setMatrixAt(0, pose.matrix); }
    }
  }

  return { update, get now() { return now; }, soon() { wait = 0; } };
}

export { createBreakdowns };
