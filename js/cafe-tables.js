import { SHOP_KINDS } from './shop-kinds.js';
import { SEAT, TABLE, menuOf } from './sidewalk-models.js';

const STYLES = [['redTable', 'redChair'], ['woodTable', 'woodChair'], ['whiteTable', 'greenChair']];
const OUT = 0.85, FIRST = 1.75, PITCH = 2.1, HIPS = SEAT + 0.09; // m
const WAITER = { look: { top: 0, bottom: 0, topHex: 0x1a1b1f, legsHex: 0x1a1b1f, accentHex: 0xf4f2ec, glasses: 0 }, wear: [] };
const between = (a, b) => a + Math.random() * (b - a), pick = (list) => list[Math.floor(Math.random() * list.length)];

// Tables in front of a restaurant, with people who eat or wait for the waiter. tools: see shop-scenes.js
function setTables({ show, site, stand, put }) {
  const [table, chair] = pick(STYLES);
  show.menu = menuOf(SHOP_KINDS.find((kind) => kind.name === site.name));
  show.seats = [];
  show.next = between(4, 12);
  for (let i = 0; i < site.room; i++) {
    const middle = FIRST + i * PITCH, top = put(table, middle, OUT, site.out, { loose: 0.34 });
    let taken = 0;
    for (const way of [-1, 1]) {
      const along = middle + way * 0.66, facing = site.along + (way > 0 ? Math.PI : 0), on = put(chair, along, OUT, facing, { loose: 0.24 });
      if (taken + (way > 0 ? 1 : 0) > 0 && Math.random() < 0.25) continue;
      taken++;
      const guest = stand(along, OUT, facing, {}), seat = { guest, chair: on, table: top, dish: null, left: between(20, 70), at: [middle + way * 0.2, OUT] };
      guest.does.seat = seat;
      show.seats.push(seat);
      if (Math.random() < 0.6) serve(seat, put, show.menu);
    }
  }
}

function serve(seat, put, menu, name = pick(menu)) {
  if (seat.dish) seat.dish.gone = true;
  seat.dish = put(name, ...seat.at, between(0, 6), { up: TABLE, loose: 0.3, small: true });
  seat.left = between(35, 80);
}

const wayOut = (site, seat) => site.way?.(seat.at[0]) ?? [site.at(0, 0.9), site.at(0, 1.6)];
const isFree = (seat) => !seat.chair.gone && !seat.table.gone;

// Someone at the table: what their hands do. clock: s
function dine({ body, home, phase }, seat, clock, ground) {
  const { rig } = body, s = rig.s, t = clock + phase;
  rig.sit(home.x, ground(home.x, home.z) + HIPS, home.z, home.facing);
  const low = 0.93 * s - HIPS, hand = (i, x, high, z) => rig.reach(i, x, high + low, z);
  const mouth = HIPS + 0.6 * s;
  if (seat.dish && !seat.dish.gone && seat.left > 0) {
    const lift = Math.max(0, Math.sin(t * 1.5)) ** 2;
    hand(1, -0.07 + lift * 0.05, TABLE + 0.09 + (mouth - TABLE - 0.13) * lift, 0.4 - lift * 0.2);
    hand(0, 0.19, TABLE + 0.05, 0.36);
  } else {
    const tells = Math.sin(t * 0.35) > 0.2 ? 1 : 0;
    hand(0, 0.15, TABLE + 0.05 + tells * Math.abs(Math.sin(t * 2.1)) * 0.14, 0.33);
    hand(1, -0.15, TABLE + 0.05 + tells * Math.abs(Math.sin(t * 1.7 + 1)) * 0.12, 0.33);
  }
}

// Now and then the waiter brings something to who has waited longest
function wait(dt, { show, site, stand, put, leave, inside }) {
  for (const seat of show.seats) seat.left -= dt;
  const { waiter } = show;
  if (waiter) {
    const { body } = waiter, { seat, tray } = waiter.does;
    if (body.fall) { tray.gone = true; waiter.does.food.gone = true; waiter.way ??= [inside(site.door)]; waiter.does.brings = false; }
    if (waiter.does.brings) {
      const sin = Math.sin(body.heading), cos = Math.cos(body.heading), y = body.rig.s;
      for (const [thing, up] of [[tray, 1.02], [waiter.does.food, 1.04]]) Object.assign(thing, { x: body.x + sin * 0.36, z: body.z + cos * 0.36, y: tray.floor + up * y, yaw: body.heading });
    }
    if (waiter.way || body.fall) return;
    if (waiter.does.brings) {
      waiter.does.brings = false;
      tray.gone = waiter.does.food.gone = true;
      if (isFree(seat) && seat.guest.busy) serve(seat, put, show.menu, waiter.does.food.kind);
      waiter.rest = 1.2;
      waiter.way = [...wayOut(site, seat).reverse(), inside(site.door)].map((p) => (Array.isArray(p) ? p : [p.x, p.z]));
      return;
    }
    leave(waiter);
    show.waiter = null;
    show.next = between(10, 24);
    return;
  }
  if ((show.next -= dt) > 0) return;
  const seat = show.seats.filter((one) => isFree(one) && one.guest.busy && one.left < 0).sort((a, b) => a.left - b.left)[0];
  if (!seat) { show.next = 4; return; }
  const one = stand(...(site.start ?? [0, -0.6]), site.out, { seat: null }, WAITER), to = site.at(seat.at[0], OUT + 0.85);
  one.does = { waits: true, brings: true, seat, food: put(pick(show.menu), 0, 0, 0), tray: put('tray', 0, 0, 0) };
  one.does.tray.floor = one.does.tray.y;
  one.way = [...wayOut(site, seat), to].map((p) => [p.x, p.z]);
  one.through = site.door;
  show.waiter = one;
}

export { setTables, dine, wait, isFree };
