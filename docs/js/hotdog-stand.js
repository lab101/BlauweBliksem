import { CART } from './hotdog-cart.js';

const SELLER = { look: { top: 0, bottom: 1, topHex: 0xf4f2ec, sneaker: true }, wear: ['cap'] };
const LINE = 1.12, STEP = 0.74, MOST = 5; // m from the middle of the cart, m between people
const EATS = [[-1.35, 1.35], [-2.0, 1.6], [-1.75, 0.75]], BITES = [16, 26]; // where they eat; s
const between = (a, b) => a + Math.random() * (b - a);
const place = (site, i) => ({ ...site.at(0.05 + i * STEP, LINE + (i ? 0.08 * Math.sin(i * 2.3) : 0)), facing: i ? site.along + Math.PI + between(-0.3, 0.3) : site.out + Math.PI });

// People at a hot dog cart (hotdog-cart.js, one of the things that break). tools: see shop-scenes.js
function setHotDogs({ show, site, stand, put }) {
  show.seller = stand(0, -0.88, site.out, { act: sell }, SELLER);
  const count = 1 + Math.floor(Math.random() * Math.min(site.room, 4));
  for (let i = 0; i < count; i++) show.line.push(buyer(stand(0.05 + i * STEP, LINE, 0), place(site, i)));
  show.eaters = [];
  for (let k = 0; k < 2; k++) if (Math.random() < 0.75 && site.open(...EATS[k])) eat({ show, site }, buyer(stand(...EATS[k], 0), {}), true);
  for (const [kind, along, out] of [['hotdog', 0.62, 0.36], ['hotdog', 0.75, 0.34], ['pretzel', -0.8, 0.3]]) put(kind, along, out, site.out + between(-0.3, 0.3), { up: CART.top, loose: 0.5, small: true });
  show.next = between(3, 7);
}

function buyer(one, home) {
  Object.assign(one.home, home);
  one.body.heading = one.home.facing;
  one.body.outfit = one.body.outfit.filter((thing) => thing !== 'cup' && thing !== 'phone');
  return one;
}

function eat({ show, site }, one, now = false) {
  const spot = EATS.findIndex((at, k) => site.open(...at) && !show.eaters.some((other) => other.spot === k));
  if (spot < 0) return false;
  const at = site.at(...EATS[spot]), to = site.at(-1.55, 1.1);
  one.spot = spot;
  one.left = between(...BITES);
  one.does = { act: bite };
  Object.assign(one.home, at, { facing: Math.atan2(to.x - at.x, to.z - at.z) });
  if (now) { Object.assign(one.body, at); one.body.heading = one.home.facing; }
  show.eaters.push(one);
  return true;
}

// Who is first gets one and eats it beside the cart; who has finished may want another
function serveHotDogs(dt, tools) {
  const { show, site, spill } = tools, { line } = show;
  if (site.cart.broken) {
    if (!show.spilled) {
      show.spilled = true;
      spill(['hotdog', 'hotdog', 'hotdog', 'pretzel', 'hotdog', 'hotdog', 'pretzel', 'hotdog', 'hotdog', 'hotdog'], CART.top);
      for (const one of show.people) {
        const dx = one.home.x - site.x, dz = one.home.z - site.z, far = Math.hypot(dx, dz) || 1;
        const to = { x: site.x + dx / far * (far + 1.3), z: site.z + dz / far * (far + 1.3) };
        if (site.free(to.x, to.z, 0.3)) Object.assign(one.home, to);
        one.home.facing = Math.atan2(-dx, -dz);
        one.does = { act: one === show.seller || Math.random() < 0.4 ? despair : null };
        one.holds = null;
      }
    }
    return;
  }
  for (const one of [...show.eaters]) {
    if (one.body.fall || (one.left -= dt) > 0 || line.length >= Math.min(site.room, MOST)) continue;
    show.eaters.splice(show.eaters.indexOf(one), 1);
    one.does = {};
    Object.assign(one.home, place(site, line.length));
    line.push(one);
  }
  const first = line[0];
  if (!first?.busy) { show.next = Math.max(show.next, 2.5); return; }
  if ((show.next -= dt) > 0) return;
  show.next = between(5, 9);
  if (!eat(tools, first)) return;
  line.shift();
  line.forEach((one, i) => Object.assign(one.home, place(site, i)));
}

const hold = (one, kind, x, y, z) => {
  const { body } = one, sin = Math.sin(body.heading), cos = Math.cos(body.heading);
  one.holds = { kind, x: body.x + x * cos + z * sin, y: one.floor + y, z: body.z - x * sin + z * cos, yaw: body.heading };
};
function sell({ body: { rig } }, clock, show) {
  const give = show.next < 1.1 ? 1 : 0;
  rig.reach(0, 0.18, 1.1 + Math.sin(clock * 3.3) * 0.05, 0.36);
  rig.reach(1, -0.1 + Math.sin(clock * 1.4) * 0.12 * (1 - give), 1.12 + give * 0.1, 0.36 + give * 0.22);
}
function bite(one, clock) {
  const { rig } = one.body, s = rig.s, lift = Math.max(0, Math.sin((clock + one.phase) * 1.1)) ** 3, y = (1.12 + lift * 0.4) * s, z = 0.32 - lift * 0.1;
  rig.reach(0, 0.05, y, z);
  rig.reach(1, -0.05, y, z);
  hold(one, 'hotdog', 0, y + 0.01, z + 0.07);
}
function despair({ body: { rig } }) {
  rig.reach(0, 0.15, 1.72 * rig.s, 0.02);
  rig.reach(1, -0.15, 1.72 * rig.s, 0.02);
}

export { setHotDogs, serveHotDogs };
