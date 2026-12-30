// Traffic that stops by the kerb

// How far to the side of its lane a vehicle can stand at `s`
function besideKerb(network, v, s) {
  const e = v.edge, lane = e.lanes[v.lane];
  for (let aside = Math.min(2.4, e.half - lane - v.halfWidth - 0.3); aside > 0.2; aside -= 0.4) {
    const out = lane + aside + v.halfWidth;
    if ([-v.half, 0, v.half].every((a) => network.isRoadClear(e.sx + e.dx * (s + a) + e.rx * out, e.sz + e.dz * (s + a) + e.rz * out, 0.1))) return aside;
  }
  return 0;
}

// A place from a vehicle in the world: along to its front, out to its right
function beside({ x, z }, yaw, along, out) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  return [x + sin * along - cos * out, z + cos * along + sin * out];
}

export { besideKerb, beside };
