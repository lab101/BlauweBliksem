import * as THREE from 'three/webgpu';
import { Customer } from './customer.js';
import { personOf } from './people-types.js';
import { createSceneProps } from './scene-props.js';
import { ROPE } from './street-scene-models.js';
import { SIDEWALK, DISHES } from './sidewalk-models.js';
import { CARTONS } from './sidewalk-extras.js';
import { goodsTexture } from './shop-textures.js';
import { setTables, dine, wait, isFree } from './cafe-tables.js';
import { setCoffee, sellCoffee, brew } from './coffee-queue.js';
import { plantDisplay } from './plant-display.js';
import { setBoxes, setBench, sip } from './shop-fronts.js';
import { setHotDogs, serveHotDogs } from './hotdog-stand.js';
import { setDancer } from './dance-circle.js';
import { SONGS } from './street-song.js';

const NEAR = 130, GONE = 165, SHY = 45; // m from the player: a scene is set up, is gone again, and may appear
const AHEAD = 1.1, WIDE = 1.1, HURRY = 4.2, BACK = 1.3; // s before a car is there that people jump aside, m beside it; m/s
const STEP = 0.75, PACE = 0.9; // m between people in a queue; m/s
const FRONT = 1.1, BEHIND = 0.65; // m before a shop's door, and in the shop
const BEATS = Object.values(SONGS).map(({ beat }) => beat); // s
const BIKES = ['greenBike', 'redBike', 'blueBike', 'yellowBike'];
const UP = new THREE.Vector3(0, 1, 0);
const between = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const DOORMAN = { female: false, scale: 1.07, girth: 1.2, hair: 0, look: { top: 0, bottom: 0, topHex: 0x15161a, legsHex: 0x15161a, accentHex: 0xf4f2ec, bald: true, glasses: 1, beard: 0 }, wear: [] };
const MECHANIC = { look: { top: 2, bottom: 1, topHex: 0x118a55, sneaker: true }, wear: ['cap'] };

// How musicians move their hands (left, right; m from their feet, +x to their left) at t beats
const PLAYS = {
  guitar: (t) => [[0.4, 1.22 + Math.sin(t * 0.8) * 0.02, 0.24], [-0.1, 1.04 + Math.sin(t * Math.PI * 2) * 0.075, 0.27]],
  saxophone: (t) => [[0.03, 1.27, 0.31], [-0.08, 1.06 + Math.sin(t * 5) * 0.008, 0.32]],
  drums: (t) => [[0.12 + Math.max(0, Math.sin(t * Math.PI / 2)) * 0.2, 1.02 + Math.abs(Math.sin(t * Math.PI)) * 0.14, 0.38], [-0.26 - Math.sin(t * Math.PI) * 0.08, 1.13 + Math.abs(Math.cos(t * Math.PI)) * 0.13, 0.4]]
};
PLAYS.blackGuitar = PLAYS.guitar;

// Something going on in front of some shops: people with their bikes, a band, a queue with a doorman, tables, plants for
// sale, people who get a coffee. onKnock(thing, speed): the player's vehicle sends something flying
function createShopScenes({ scene, sites, guests, player, height, doors, music, bodies, onKnock = () => {} }) {
  const props = createSceneProps(scene), wares = createSceneProps(scene, SIDEWALK, null, 240), dishes = createSceneProps(scene, DISHES, goodsTexture(), 90), live = new Map();
  const drawnBy = (kind) => (kind in DISHES ? dishes : kind in SIDEWALK ? wares : props);
  let clock = 0, was = { x: Infinity, z: 0 };
  const ground = (owner, x, z) => height(x, z), far = (p) => Math.hypot(p.x - player.x, p.z - player.z);

  function stand(show, along, out, facing, does = {}, person = personOf(Math.floor(Math.random() * 4000))) {
    const { x, z } = show.site.at(along, out), body = new Customer({ x, z, facing }, Math.random, person);
    const one = { body, home: { x, z, facing }, does, rest: 0, phase: Math.random() * 20 };
    show.people.push(one);
    guests.push(body);
    return one;
  }
  function leave(show, one) {
    show.people.splice(show.people.indexOf(one), 1);
    const i = guests.indexOf(one.body);
    if (i >= 0) guests.splice(i, 1);
  }
  const put = (show, kind, along, out, yaw, more = {}) => {
    const { x, z } = show.site.at(along, out), thing = { kind, x, y: height(x, z) + (more.up ?? 0), z, yaw, ...more };
    show.things.push(thing);
    return thing;
  };

  const inside = (door) => [door.x - door.nx * BEHIND, door.z - door.nz * BEHIND];
  const tools = (show) => ({
    show, site: show.site, inside, put: (...what) => put(show, ...what), stand: (...what) => stand(show, ...what), leave: (one) => leave(show, one),
    // Things that were in something the player broke
    spill(kinds, up) {
      for (const kind of kinds) put(show, kind, between(-0.6, 0.6), between(-0.2, 0.2), Math.random() * 6, { up, small: true, loose: 1 });
      for (const thing of show.things) if (thing.loose && !thing.gone) { thing.gone = true; fling(thing, between(0.4, 1.1)); }
    }
  });
  const SETUPS = {
    tables: (show) => setTables(tools(show)),
    deck: (show) => setTables(tools(show)),
    plants: (show) => plantDisplay(tools(show)),
    coffee: (show) => setCoffee(tools(show)),
    boxes: (show) => setBoxes(tools(show)),
    bench: (show) => setBench(tools(show)),
    hotdogs: (show) => setHotDogs(tools(show)),
    dancer: (show) => setDancer(tools(show)),
    bikes(show) {
      const { site } = show, row = [0.9, 1.55, 2.2, 2.85].filter((along) => site.open(along, 0.95, 0.3));
      // A row of bikes for sale, square to the wall
      for (const along of row.slice(0, 2 + Math.floor(Math.random() * 3))) put(show, pick(BIKES), along, 0.95, site.out - Math.PI / 2 + between(-0.08, 0.08), { roll: 0 });
      // People holding theirs, talking to each other
      const talk = [[1.0, 2.35, 1], [2.9, 2.5, -1]].filter(([along, out]) => site.open(along, out, 0.6));
      for (const [along, out, way] of talk) {
        const facing = site.along + (way > 0 ? 0 : Math.PI) + between(-0.2, 0.2), one = stand(show, along, out, facing, { hold: true });
        const { x, z } = one.home, sin = Math.sin(facing), cos = Math.cos(facing);
        show.things.push({ kind: pick(BIKES), x: x - cos * 0.42 + sin * 0.02, y: height(x, z), z: z + sin * 0.42 + cos * 0.02, yaw: facing - Math.PI / 2 });
      }
      // Someone from the shop repairs one that stands on its saddle
      if (site.open(4.2, 1.2, 0.7)) {
        const bike = put(show, pick(BIKES), 4.2, 1.1, site.along - Math.PI / 2, { roll: 0, pitch: Math.PI });
        bike.y += 1.02;
        put(show, 'toolbox', 4.9, 1.0, site.out);
        stand(show, 4.2, 1.75, site.out + Math.PI, { fix: true }, MECHANIC);
      }
    },
    band(show) {
      const { site } = show, lead = Math.random() < 0.5 ? 0 : 1;
      show.song = lead;
      [[1.0, lead ? 'blackGuitar' : 'saxophone'], [2.2, 'drums'], [3.4, 'guitar']].forEach(([along, plays]) => {
        const type = personOf(Math.floor(Math.random() * 4000));
        stand(show, along, plays === 'drums' ? 0.75 : 1.15, site.out + (2.2 - along) * -0.12 * site.side, { plays }, { ...type, scale: 1, stoop: 0, wear: type.wear.filter((w) => ['cap', 'beanie', 'glasses', 'sunhat', 'curls', 'bob', 'bun', 'ponytail'].includes(w)) });
      });
      put(show, 'amplifier', 4.15, 0.5, site.out);
      if (site.open(1.7, 2.1, 0.3)) put(show, 'moneyCase', 1.7, 2.1, site.out);
      const listeners = [[0.5, 3.1], [1.5, 3.4], [2.5, 3.25], [3.4, 3.4], [4.2, 2.9]].filter(([along, out]) => Math.random() < 0.7 && site.open(along, out));
      for (const [along, out] of listeners) {
        const { x, z } = site.at(along, out), to = site.at(2.2, 1);
        stand(show, along, out, Math.atan2(to.x - x, to.z - z), { sways: Math.random() < 0.7 });
      }
    },
    queue(show) {
      const { site } = show, count = Math.min(site.room, 4 + Math.floor(Math.random() * 4));
      stand(show, -0.85, 0.7, site.out, { guard: true }, DOORMAN);
      for (let i = 0; i < count; i++) show.line.push(stand(show, 1.1 + i * STEP, 0.75, site.along + Math.PI + between(-0.35, 0.35)));
      const posts = Math.floor((count * STEP + 0.4) / ROPE) + 1;
      for (let i = 0; i < posts; i++) {
        put(show, 'ropePost', 0.75 + i * ROPE, 1.35, 0);
        if (i) put(show, 'rope', 0.75 + (i - 0.5) * ROPE, 1.35, site.along - Math.PI / 2);
      }
      put(show, 'carpet', 0, 0.05, site.out);
      show.next = between(9, 18);
    }
  };

  function open(site) {
    const show = { site, people: [], things: [], line: [], visitor: null, song: 0, players: 0, x: site.x, y: 0, z: site.z };
    SETUPS[site.kind](show);
    Object.assign(show, site.kind === 'dancer' ? show.speaker : site.at(2.2, 1), { y: height(site.x, site.z) });
    live.set(site, show);
  }
  function close(site) {
    const show = live.get(site);
    for (const one of [...show.people]) leave(show, one);
    live.delete(site);
  }

  // Whether the player's vehicle is about to drive over (x, z); and to which side of it that is
  function danger(x, z) {
    const speed = Math.hypot(player.vx, player.vz);
    if (!player.active || speed < 2.5) return 0;
    const dx = x - player.x, dz = z - player.z, ahead = (dx * player.vx + dz * player.vz) / speed, side = (dx * player.vz - dz * player.vx) / speed;
    if (ahead < -player.halfL || ahead > player.halfL + speed * AHEAD + 1.5 || Math.abs(side) > player.halfW + WIDE) return 0;
    return side < 0 ? -1 : 1;
  }

  function act(show, one, dt) {
    const { body, home, does } = one;
    if (body.fall) return;
    const side = danger(body.x, body.z);
    if (side) {
      const speed = Math.hypot(player.vx, player.vz);
      body.walkTo(dt, body.x + player.vz / speed * side * 2, body.z - player.vx / speed * side * 2, HURRY);
      one.rest = 1.6;
    } else if ((one.rest -= dt) <= 0 && one.way) {
      const [x, z] = one.way[0];
      const door = one.through ?? show.site.door;
      if (Math.hypot(body.x - door.x, body.z - door.z) < 1.8) doors.hold(door);
      if (body.walkTo(dt, x, z, PACE + 0.4) && !one.way.splice(0, 1).length | !one.way.length) one.way = null;
    } else if (one.rest <= 0) {
      const there = Math.hypot(body.x - home.x, body.z - home.z) < 0.03 || body.walkTo(dt, home.x, home.z, one.rest > -3 ? BACK : PACE);
      if (there) body.heading += Math.atan2(Math.sin(home.facing - body.heading), Math.cos(home.facing - body.heading)) * Math.min(1, dt * 5);
    }
    const { seat } = does;
    one.holds = null;
    if (does.bench && !does.bench.gone && !side && one.rest <= 0 && Math.hypot(body.x - home.x, body.z - home.z) < 0.05) {
      one.busy = true;
      sip(one, clock, height);
      return;
    }
    if (seat && !does.waits && !side && one.rest <= 0 && isFree(seat) && Math.hypot(body.x - home.x, body.z - home.z) < 0.05) {
      one.busy = true;
      dine(one, seat, clock, height);
      return;
    }
    body.ax = body.x;
    body.az = body.z;
    body.update(dt, ground);
    one.busy = one.rest <= 0 && !one.way && Math.hypot(body.x - home.x, body.z - home.z) < 0.15;
    if (!one.busy) return;
    const { rig } = body, beat = clock / BEATS[show.song];
    if (does.plays) PLAYS[does.plays](beat).forEach((at, i) => rig.reach(i, ...at));
    else if (does.act) { one.floor = height(body.x, body.z); does.act(one, clock, show); }
    else if (does.barista) brew(one, clock, show.next);
    else if (does.hold) rig.reach(1, -0.24, 1.0, 0.3);
    else if (does.fix) { rig.reach(0, 0.2, 0.92, 0.42); rig.reach(1, -0.12 + Math.sin(clock * 3) * 0.07, 0.86 + Math.cos(clock * 3) * 0.07, 0.42); }
    else if (does.guard) { rig.reach(0, 0.05, 0.93, 0.2); rig.reach(1, -0.05, 0.95, 0.22); }
    else if (does.sways) { const clap = 0.05 + Math.abs(Math.sin(beat * Math.PI / 2)) * 0.12; rig.reach(0, clap, 1.22, 0.33); rig.reach(1, -clap, 1.22, 0.33); }
  }

  // The first in the queue may go in; a while later someone else joins at the end
  function moveUp(show, dt) {
    const { site, line } = show, { door } = site;
    if ((show.next -= dt) > 0) return;
    if (show.visitor) {
      const one = show.visitor;
      if (one.way || one.body.fall) return;
      if (!one.inside) { one.inside = true; one.body.shown = false; show.next = between(5, 10); return; }
      leave(show, one);
      show.visitor = null;
      show.next = between(8, 16);
      if (line.length >= site.room) return;
      const late = stand(show, 0, -BEHIND, site.out), end = 1.1 + line.length * STEP, to = site.at(end, 0.75), out = site.at(0, 1.9), by = site.at(end, 1.9);
      Object.assign(late.home, to, { facing: site.along + Math.PI + between(-0.35, 0.35) });
      late.way = [site.at(0, FRONT), out, by, to].map(({ x, z }) => [x, z]);
      line.push(late);
      return;
    }
    const first = line.find((one) => one.busy);
    if (!first || first !== line[0] || line.length < 4) { show.next = 3; return; }
    line.shift();
    first.way = [site.at(0.2, FRONT), site.at(0, FRONT * 0.7), { x: door.x - door.nx * BEHIND, z: door.z - door.nz * BEHIND }].map(({ x, z }) => [x, z]);
    first.home.x = door.x - door.nx * BEHIND;
    first.home.z = door.z - door.nz * BEHIND;
    show.visitor = first;
    line.forEach((one, i) => { if (!one.way) Object.assign(one.home, site.at(1.1 + i * STEP, 0.75)); });
  }

  function fling(thing, kick) {
    if (!bodies) return;
    const speed = Math.hypot(player.vx, player.vz), from = drawnBy(thing.kind), { x, y, z, yaw = 0, size = 1 } = thing, tall = thing.plant ? thing.tall : thing.small ? 0.1 : thing.kind in CARTONS ? CARTONS[thing.kind][1] : 0.7;
    const at = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new THREE.Vector3(size, size, size));
    bodies.add({
      pieces: [{ geometry: from.geometry(thing.kind), material: from.material, matrix: at }], a: [x, y, z], b: [x, y + tall, z], ra: 0.1, bounce: 0.3, lifetime: 12,
      velocity: new THREE.Vector3(player.vx * kick + between(-1, 1), 1.6 + speed * 0.12 + Math.random() * 2, player.vz * kick + between(-1, 1)), spin: new THREE.Vector3(between(-4, 4), between(-3, 3), between(-4, 4))
    });
  }

  // Whatever the player drives into flies off
  function knock(show) {
    const speed = Math.hypot(player.vx, player.vz);
    if (!player.active || !bodies || speed < 1.2 || far(show) > 14) return;
    for (const thing of show.things) {
      if (!thing.loose || thing.gone) continue;
      const dx = thing.x - player.x, dz = thing.z - player.z, along = Math.abs(dx * player.fx + dz * player.fz) - player.halfL, across = Math.abs(dx * player.fz - dz * player.fx) - player.halfW;
      if (along > thing.loose || across > thing.loose) continue;
      thing.gone = true;
      fling(thing, between(0.5, 0.95));
      onKnock(thing, player.vx, player.vz);
    }
  }

  function update(dt) {
    clock += dt;
    const jumped = Math.hypot(was.x - player.x, was.z - player.z) > 60;
    was = { x: player.x, z: player.z };
    for (const site of sites) {
      const away = far(site);
      if (live.has(site)) { if (away > GONE || (site.cart && !site.cart.broken && live.get(site).spilled)) close(site); } else if (away < NEAR && (jumped || away > SHY) && !site.cart?.broken) open(site);
    }
    const things = [], street = [], small = [];
    let band = null;
    for (const show of live.values()) {
      const { kind } = show.site;
      if (kind === 'queue') moveUp(show, dt);
      else if (kind === 'coffee') sellCoffee(dt, tools(show));
      else if (kind === 'tables' || kind === 'deck') wait(dt, tools(show));
      else if (kind === 'hotdogs') serveHotDogs(dt, tools(show));
      knock(show);
      if (show.things.some((thing) => thing.gone)) show.things = show.things.filter((thing) => !thing.gone);
      show.players = 0;
      for (const one of show.people) {
        act(show, one, dt);
        if (one.holds) small.push(one.holds);
        if (!one.does.plays) continue;
        const { body, home } = one;
        if (one.busy) show.players++;
        const held = one.busy || (one.does.plays !== 'drums' && !body.fall), x = held ? body.x : home.x, z = held ? body.z : home.z, onGround = !held && one.does.plays !== 'drums';
        things.push({ kind: one.does.plays, x, y: height(x, z) + (onGround ? 0.12 : 0), z, yaw: held ? body.heading : home.facing, pitch: onGround ? -Math.PI / 2 : 0 });
      }
      for (const thing of show.things) (thing.kind in DISHES ? small : thing.kind in SIDEWALK ? street : things).push(thing);
      if (kind === 'dancer') show.players = show.things.includes(show.speaker) ? 3 : 0;
      if ((kind === 'band' || kind === 'dancer') && (!band || far(show) < far(band))) band = show;
    }
    props.draw(things);
    wares.draw(street);
    dishes.draw(small);
    music.update(band, player);
  }

  return { update, sites, live };
}

export { createShopScenes };
