import { IceCreamKid } from './ice-cream-kid.js';
import { keepClear } from './keep-clear.js';
import { iceCreamPay } from './cash.js';

const GROUPS = 5, MOST = 3, AROUND = [40, 210], APART = 40, GONE = 250, LEFT = 80; // m
const REACH = 9.5; // m
const SLOW = 4.5, PACE = 3.6; // m/s
const TURN = 2.2, CALL = 4.4, HEARD = 70; // s that one of them shouts, s between calls, m
const LONGEST = 6, EACH = 0.45, FLIGHT = 0.38; // s
// From the middle of the van: out to a side, along to the front, up. They stand where the player sees them past the van
const STAND = { out: 2.35, along: -1.3, apart: 0.8 }, COUNTER = { out: 1, along: -0.8, up: 1.6 }, NARROW = 1.6, CORNER = 3.7;

// Children shout for ice cream along the road, wherever the van goes. Where it stops they come up to it, get
// their ice cream and pay.
// hand(flavour, from, to, seconds, done): an ice cream goes from a place to where to() says. player: see keep-clear.js
function createIceCreamRound({ van, stops, people, player, groundAt, hand, onServe, onPay, onShout, random = Math.random }) {
  const groups = [], leaving = [];
  let serving = null, due = 0, call = 0;

  const ground = (owner, x, z) => groundAt(x, z);
  const far = (p) => Math.hypot(p.x - van.position.x, p.z - van.position.z);
  const at = (out, along) => {
    const { x, z } = van.position, sin = Math.sin(van.heading), cos = Math.cos(van.heading);
    return { x: x + cos * out + sin * along, z: z - sin * out + cos * along };
  };
  const local = ({ x, z }) => {
    const dx = x - van.position.x, dz = z - van.position.z, sin = Math.sin(van.heading), cos = Math.cos(van.heading);
    return { out: dx * cos - dz * sin, along: dx * sin + dz * cos };
  };

  function forget(kid) {
    const i = people.indexOf(kid);
    if (i >= 0) people.splice(i, 1);
  }

  function drop(group) {
    groups.splice(groups.indexOf(group), 1);
    group.kids.forEach(forget);
  }

  function gather() {
    for (const group of [...groups]) if (group !== serving && far(group.stop) > GONE) drop(group);
    if (groups.length >= GROUPS) return;
    const stop = stops.pick(van.position, ...AROUND, groups.map((g) => g.stop), APART);
    if (!stop) return;
    const many = 1 + Math.floor(random() * MOST), sin = Math.sin(stop.facing), cos = Math.cos(stop.facing), kids = [];
    for (let i = 0; i < many; i++) {
      const aside = (i - (many - 1) / 2) * 0.8, back = random() * 0.25;
      const home = { x: stop.x + cos * aside - sin * back, z: stop.z - sin * aside - cos * back };
      if (i && !stops.clear(home, groundAt(home.x, home.z), 0.3)) continue;
      kids.push(new IceCreamKid(stop, home, random));
    }
    groups.push({ stop, kids, age: random() * TURN });
    people.push(...kids);
  }

  // Next to the van, first to its corner for who stands in front of it or behind it
  function pathTo(kid, side, along) {
    const from = local(kid), out = Math.max(NARROW, Math.min(STAND.out, Math.abs(from.out))), slot = at(side * out, along);
    return Math.abs(from.out) < NARROW ? [at(side * STAND.out, Math.sign(from.along) * CORNER), slot] : [slot];
  }

  function serve(group) {
    const kids = [...group.kids].sort((a, b) => local(a).along - local(b).along), side = local(group.stop).out < 0 ? -1 : 1;
    kids.forEach((kid, i) => {
      kid.path = pathTo(kid, side, STAND.along + (i - (kids.length - 1) / 2) * STAND.apart);
      kid.back = [...kid.path.slice(0, -1).reverse(), kid.home];
    });
    serving = group;
    Object.assign(group, { side, age: 0, pause: 0, given: 0, total: kids.length });
  }

  function give(group, kid) {
    const from = at(group.side * COUNTER.out, COUNTER.along);
    kid.served = true;
    group.pause = EACH;
    hand(kid.flavour, { ...from, y: van.position.y + COUNTER.up }, () => kid.hand(groundAt(kid.x, kid.z)), FLIGHT, () => {
      kid.cone = true;
      kid.asks = false;
      kid.cheers = 2.5;
      onServe(++group.given);
      if (group.given === group.total) onPay(iceCreamPay(group.total), kid.x, groundAt(kid.x, kid.z) + 1.4, kid.z);
    });
  }

  function part(group) {
    groups.splice(groups.indexOf(group), 1);
    for (const kid of group.kids) {
      kid.path = kid.back;
      kid.stays = 0.5 + random() * 0.8;
    }
    leaving.push(...group.kids);
    serving = null;
  }

  function sell(dt, group) {
    group.pause -= dt;
    for (const kid of group.kids) {
      if (kid.follow(dt, PACE) && !kid.served) {
        kid.asks = true;
        kid.heading = Math.atan2(-group.side * Math.cos(van.heading), group.side * Math.sin(van.heading));
      }
    }
    const next = group.pause <= 0 && group.kids.find((kid) => !kid.served && (kid.asks || group.age > LONGEST));
    if (next) give(group, next);
    if (group.given === group.total) part(group);
  }

  function shout(dt) {
    call -= dt;
    const near = groups.filter((g) => g !== serving).sort((a, b) => far(a.stop) - far(b.stop))[0];
    if (call > 0 || serving || !near || far(near.stop) > HEARD) return;
    call = CALL;
    onShout(1 - far(near.stop) / HEARD);
  }

  // shown: the player has the van. drives: and sits in it, on the road
  function update(dt, shown, drives) {
    if (shown) {
      if ((due -= dt) < 0) {
        due = 0.4;
        gather();
      }
      if (!serving && drives && Math.abs(van.speed) < SLOW) {
        const near = groups.filter((g) => far(g.stop) < REACH).sort((a, b) => far(a.stop) - far(b.stop))[0];
        if (near) serve(near);
      }
      if (drives) shout(dt);
    } else {
      serving = null;
      for (const group of [...groups]) drop(group);
    }
    for (const group of groups) {
      group.age += dt;
      const turn = group === serving ? -1 : Math.floor(group.age / TURN) % group.kids.length;
      if (group !== serving) for (const kid of group.kids) keepClear(kid, player);
      group.kids.forEach((kid, i) => kid.act(dt, ground, i === turn));
    }
    if (serving) sell(dt, serving);
    for (const kid of [...leaving]) {
      if ((kid.stays -= dt) < 0) {
        if (kid.follow(dt, 1.4)) kid.heading = kid.stop.facing;
        keepClear(kid, player);
      }
      kid.act(dt, ground, false);
      if (far(kid) < LEFT) continue;
      leaving.splice(leaving.indexOf(kid), 1);
      forget(kid);
    }
  }

  function reset() {
    for (const group of [...groups]) drop(group);
    leaving.splice(0).forEach(forget);
    serving = null;
  }

  return {
    update, reset, groups,
    // The van waits while it sells
    get holds() { return serving !== null; },
    get shouting() { return groups.flatMap((g) => g.kids.filter((kid) => kid.grown > 0)); },
    get waiting() { return groups.filter((g) => g !== serving); },
    // Ice creams in children's hands
    get held() {
      return [...leaving, ...(serving?.kids ?? [])].filter((kid) => kid.cone).map((kid) => ({ flavour: kid.flavour, ...kid.hand(groundAt(kid.x, kid.z)) }));
    }
  };
}

export { createIceCreamRound };
