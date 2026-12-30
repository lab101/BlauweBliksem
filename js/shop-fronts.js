import { SEAT } from './sidewalk-models.js';
import { CARTONS } from './sidewalk-extras.js';

const HIPS = SEAT + 0.09; // m
const between = (a, b) => a + Math.random() * (b - a), pick = (list) => list[Math.floor(Math.random() * list.length)];

// What came with the delivery, or is folded up to be taken along. tools: see shop-scenes.js
function setBoxes({ site, put }) {
  let along = site.end;
  const least = site.end - site.room, turn = () => site.out + between(-0.16, 0.16);
  if (Math.random() < 0.6 && site.room > 1.2) { put('flattened', along - 0.45, 0.03, site.out, { loose: 0.35 }); along -= 1.0; }
  while (along > least + 0.35) {
    const under = pick(['bigCarton', 'carton', 'carton', 'openCarton']), [wide, high] = CARTONS[under], middle = along - wide / 2;
    put(under, middle, 0.32, turn(), { loose: wide / 2 });
    let up = high;
    for (let i = 0; under !== 'openCarton' && i < 2 && Math.random() < 0.6; i++) {
      const on = pick(i || under === 'carton' ? ['smallCarton', 'carton'] : ['carton', 'smallCarton', 'openCarton']);
      put(on, middle + between(-0.05, 0.05), 0.32, turn(), { up, loose: CARTONS[on][0] / 2 });
      up += CARTONS[on][1];
      if (on === 'openCarton') break;
    }
    if (Math.random() < 0.3) put('smallCarton', middle + between(-0.1, 0.1), 0.75, turn() + between(-0.4, 0.4), { loose: 0.16 });
    along -= wide + between(0.06, 0.25);
    if (Math.random() < 0.25) break;
  }
}

// A bench against the front of a bar, a barrel for the glasses, sometimes with one or two people
function setBench({ site, stand, put }) {
  const middle = 2.05, bench = put('bench', middle, 0.4, site.out, { loose: 0.45 }), barrel = put('barrel', middle + 1.12, 0.42, site.out, { loose: 0.26 });
  const glass = site.name === 'CORNER BAR' ? 'beer' : 'wineglass', count = pick([0, 1, 2, 2]);
  put(glass === 'beer' ? 'beer' : 'redwine', middle + 1.18, 0.44, site.out, { up: 0.75, loose: 0.24, small: true });
  for (let i = 0; i < count; i++) {
    const along = middle + (count === 1 ? 0.3 : i ? 0.42 : -0.32);
    stand(along, 0.44, site.out + (count > 1 ? (i ? -0.3 : 0.3) * site.side : 0), { bench, glass });
  }
  return barrel;
}

// Someone on the bench with their glass. clock: s
function sip(one, clock, ground) {
  const { body, home, phase, does } = one, { rig } = body, s = rig.s, t = clock + phase, floor = ground(home.x, home.z), low = 0.93 * s - HIPS;
  rig.sit(home.x, floor + HIPS, home.z, home.facing);
  const lift = Math.max(0, Math.sin(t * 0.45)) ** 6, side = -0.13 + lift * 0.09, high = 0.72 + lift * (HIPS + 0.52 * s - 0.72), out = 0.34 - lift * 0.12, talk = Math.max(0, Math.sin(t * 0.3 + 2)) * Math.abs(Math.sin(t * 1.9));
  rig.reach(1, side, high + low, out);
  rig.reach(0, 0.17, 0.62 + talk * 0.3 + low, 0.32);
  const sin = Math.sin(home.facing), cos = Math.cos(home.facing), ahead = out + 0.05;
  one.holds = { kind: does.glass, x: home.x + side * cos + ahead * sin, y: floor + high - 0.05, z: home.z - side * sin + ahead * cos, yaw: home.facing };
}

export { setBoxes, setBench, sip };
