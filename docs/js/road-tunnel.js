const DEPTH = 4.5; // m past the mouth where the player goes under, short of the dark screen

// Where a player at (x, z) heading `heading` comes out when they are inside a mouth, or null
function throughTunnel(mouths, x, z, heading) {
  for (const m of mouths) {
    const along = (x - m.x) * m.dx + (z - m.z) * m.dz;
    const across = (x - m.x) * m.dz - (z - m.z) * m.dx;
    if (along < DEPTH || along > 40 || Math.abs(across) > m.half) continue;
    if (Math.sin(heading) * m.dx + Math.cos(heading) * m.dz < 0) continue;
    const out = mouths.find((other) => other !== m);
    if (!out) return null;
    // Out of the other mouth on the same side of the road
    const side = across * (out.half - 1.5) / m.half;
    const turn = heading - Math.atan2(m.dx, m.dz);
    return { x: out.x + out.dx * 2 - out.dz * side, z: out.z + out.dz * 2 + out.dx * side, heading: Math.atan2(-out.dx, -out.dz) + turn };
  }
  return null;
}

export { throughTunnel };
