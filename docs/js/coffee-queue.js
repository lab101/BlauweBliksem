import { HATCH } from './shop-scene-sites.js';

const BARISTA = { look: { top: 2, bottom: 1, topHex: 0x3b2417, sneaker: true }, wear: ['cap'] };
const LINE = 1.72, STEP = 0.75, MOST = 6; // m from the wall, m between people
const between = (a, b) => a + Math.random() * (b - a);
const place = (site, i) => ({ ...site.at(HATCH + i * STEP, i ? LINE + 0.06 * Math.sin(i * 2) : 1.5), facing: i ? site.along + Math.PI + between(-0.3, 0.3) : site.out + Math.PI });

// People at the window of a coffee corner (coffee-corners.js). tools: see shop-scenes.js
function setCoffee({ show, site, stand }) {
  show.barista = stand(HATCH + 0.15, 0.42, site.out, { barista: true }, BARISTA);
  show.barista.body.solid = false;
  const count = Math.min(site.room, MOST, 3 + Math.floor(Math.random() * 3));
  for (let i = 0; i < count; i++) join(show, site, stand, i);
  show.next = between(3, 7);
  show.due = between(6, 14);
}

function join(show, site, stand, i, from = null) {
  const one = stand(HATCH + i * STEP, i ? LINE : 1.5, 0);
  one.body.outfit = one.body.outfit.filter((thing) => thing !== 'cup' && thing !== 'phone');
  Object.assign(one.home, place(site, i));
  one.body.heading = one.home.facing;
  if (from) {
    one.body.x = from.x - from.nx * 0.6;
    one.body.z = from.z - from.nz * 0.6;
    const lane = site.at(HATCH + i * STEP, 2.6);
    one.way = [[from.x + from.nx * 0.9, from.z + from.nz * 0.9], [from.x + from.nx * 2.6, from.z + from.nz * 2.6], [lane.x, lane.z]];
    one.through = from;
  }
  show.line.push(one);
}

// Whoever has their cup walks off, the queue moves up and someone new comes along
function sellCoffee(dt, { show, site, stand, leave, inside }) {
  const { line } = show;
  for (const one of [...show.people]) if (one.does.goes && !one.way && !one.body.fall) leave(one);
  if ((show.due -= dt) <= 0) {
    show.due = between(9, 17);
    if (line.length < Math.min(site.room, MOST)) join(show, site, stand, line.length, site.exits[Math.floor(Math.random() * site.exits.length)]);
  }
  const first = line[0];
  if (!first?.busy) { show.next = Math.max(show.next, 3.5); return; }
  if ((show.next -= dt) > 0) return;
  show.next = between(5, 9);
  line.shift();
  const { body } = first, exit = site.exits[Math.floor(Math.random() * site.exits.length)], lane = site.at(HATCH - 0.4, 2.6);
  body.outfit = [...body.outfit, 'cup'];
  body.things = null;
  body.rig.holds = [false, true];
  first.does = { goes: true };
  first.rest = 0;
  first.way = [[lane.x, lane.z], [exit.x + exit.nx * 2.6, exit.z + exit.nz * 2.6], [exit.x + exit.nx * 0.9, exit.z + exit.nz * 0.9], inside(exit)];
  first.through = exit;
  line.forEach((one, i) => { if (!one.way) Object.assign(one.home, place(site, i)); else one.home = place(site, i); });
}

// What the hands of a barista do; hands: how far the next cup is, s
function brew({ body }, clock, next) {
  const { rig } = body, give = next < 1.2 ? 1 : 0;
  rig.reach(0, 0.16, 1.12 + Math.sin(clock * 3.1) * 0.04, 0.3);
  rig.reach(1, -0.12, 1.12 + Math.cos(clock * 2.6) * 0.05 + give * 0.08, 0.28 + give * 0.22);
}

export { setCoffee, sellCoffee, brew };
