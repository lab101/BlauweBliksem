// Which sign hangs on which pole. Every sign tells the truth about the lanes and turns of the road network.
const RIGHT = [0.4, 3.6], REACH = 22; // m from the kerb where poles stand; m around a corner
const HEIGHT = { signal: 3.86, streetlight: 2.95, lamppost: 2.72 };

function dice(x, z, salt) {
  const v = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

// near(x, z, reach, found): poles
function placeSigns(edges, near) {
  const signs = [], hung = new Map(), used = new Set(), found = [];
  const faces = (o, e) => o.dx * e.dx + o.dz * e.dz;
  const oneWay = (f, node) => !node.in.some((o) => faces(o, f) < -0.7);

  // The poles on a side of `e` (1: right, -1: left) between two places along it, the last first
  function along(e, from, to, side = 1, kinds = null) {
    const mid = (from + to) / 2, x = e.sx + e.dx * mid + e.rx * e.half * side, z = e.sz + e.dz * mid + e.rz * e.half * side;
    return near(x, z, (to - from) / 2 + 5, found).map((pole) => {
      const ox = pole.x - e.sx, oz = pole.z - e.sz;
      return { pole, s: ox * e.dx + oz * e.dz, out: (ox * e.rx + oz * e.rz) * side - e.half };
    }).filter(({ pole, s, out }) => s >= from && s <= to && out > RIGHT[0] && out < RIGHT[1] && (!kinds || kinds.includes(pole.kind))).sort((a, b) => b.s - a.s).map((p) => p.pole);
  }
  function hang(name, pole, nx, nz, drop = 0) {
    const sign = { name, pole, nx, nz, y: HEIGHT[pole.kind] - drop, lean: (dice(pole.x, pole.z, 9) - 0.5) * 0.09 };
    signs.push(sign);
    hung.set(pole, [...(hung.get(pole) ?? []), sign]);
    used.add(pole);
  }
  // On the first free pole, facing the traffic of `e`
  function put(name, e, poles, way = -1) {
    const pole = poles.find((p) => !used.has(p));
    if (pole) hang(name, pole, e.dx * way, e.dz * way);
    return Boolean(pole);
  }

  for (const e of edges) {
    if (!e.moves.length || e.len < 24) continue;
    const { to: node } = e, luck = (salt) => dice(e.sx + e.dx * e.len, e.sz + e.dz * e.len, salt + e.dx * 2 + e.dz * 5), last = e.lanes.length - 1;
    const turns = (turn) => e.moves.filter((m) => m.turn === turn), only = (lane, turn) => turns(turn).some((m) => m.out[lane] >= 0) && e.moves.every((m) => m.turn === turn || m.out[lane] < 0);
    const alone = !node.out.some((o) => faces(o, e) < -0.7), before = [e.len - 46, e.len - 6];

    if (!node.signal && node.in.some((o) => Math.abs(faces(o, e)) < 0.5) && e.axisIndex !== 0) put('stop', e, along(e, e.len - 14, e.len + 1));
    if (last > 0) {
      if (only(0, 'L') && luck(1) < 0.85) put('leftMustTurn', e, along(e, ...before, alone ? -1 : 1));
      if (only(last, 'R') && luck(2) < 0.85) put('rightMustTurn', e, along(e, ...before));
    }
    // A road crosses, but all its traffic comes from the side
    const crossing = node.in.filter((o) => Math.abs(faces(o, e)) < 0.5);
    for (const [turn, name, side] of [['L', 'noLeft', -1], ['R', 'noRight', 1]]) {
      const against = crossing.some((o) => (o.dx * e.rx + o.dz * e.rz) * side < -0.5);
      if (against && !turns(turn).length && luck(3 + side) < 0.3) put(name, e, along(e, ...before, alone ? side : 1));
    }
    // ONE WAY at the corner, along the road that crosses, seen from this one
    for (const { to: f, turn } of e.moves) {
      if (turn === 'S' || !oneWay(f, node) || luck(turn === 'L' ? 5 : 6) > 0.6) continue;
      const x = e.sx + e.dx * e.len, z = e.sz + e.dz * e.len;
      const masts = near(x, z, REACH, found).filter((p) => p.kind === 'signal' && (hung.get(p)?.length ?? 0) < 2 && !hung.get(p)?.some((s) => Math.abs(s.nx * e.dx + s.nz * e.dz) > 0.5));
      const mast = masts[Math.floor(luck(7) * masts.length)];
      if (mast) hang(turn === 'R' ? 'oneWayRight' : 'oneWayLeft', mast, -e.dx, -e.dz, hung.has(mast) ? 0.34 : 0);
    }
    if (alone && crossing.length && luck(8) < 0.22) put('noEntry', e, along(e, e.len - 24, e.len + 1), 1);
    if (node.signal && (turns('L').length || turns('R').length) && luck(9) < 0.12) put('crossing', e, along(e, ...before));
    if (e.axis === 'ave' && last > 0 && luck(10) < 0.16) put('speed', e, along(e, 6, 46));
    if (luck(11) < 0.05) put('honk', e, along(e, 10, e.len - 10));
    if (luck(12) < 0.3) put(luck(13) < 0.5 ? 'noParking' : 'noStanding', e, along(e, 10, e.len - 10, 1, ['lamppost']));
  }
  return signs;
}

export { placeSigns };
