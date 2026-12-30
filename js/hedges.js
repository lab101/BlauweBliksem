const PIECE = 1.5;

// Cuts a long, narrow hedge outline ([{ x, z }]) into boxes of about 1.5 m, so each one can break on its own:
// { x, z, yaw, length (along the hedge), width }
function hedgePieces(outline) {
  let axis = { x: 1, z: 0 }, longest = 0;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    if (length > longest) {
      longest = length;
      axis = { x: (q.x - p.x) / length, z: (q.z - p.z) / length };
    }
  });
  // u runs along the hedge, v across it
  const points = outline.map(({ x, z }) => ({ u: x * axis.x + z * axis.z, v: -x * axis.z + z * axis.x }));
  const start = Math.min(...points.map((p) => p.u)), end = Math.max(...points.map((p) => p.u));
  const slices = Math.max(1, Math.round((end - start) / PIECE));
  const length = (end - start) / slices;
  const yaw = Math.atan2(-axis.z, axis.x);
  const pieces = [];
  for (let i = 0; i < slices; i++) {
    const u = start + (i + 0.5) * length;
    let v0 = Infinity, v1 = -Infinity;
    points.forEach((p, k) => {
      const q = points[(k + 1) % points.length];
      if ((p.u <= u) === (q.u <= u)) return;
      const v = p.v + (q.v - p.v) * (u - p.u) / (q.u - p.u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    });
    if (v1 - v0 < 0.2) continue;
    const rows = Math.max(1, Math.round((v1 - v0) / PIECE));
    const width = (v1 - v0) / rows;
    for (let r = 0; r < rows; r++) {
      const v = v0 + (r + 0.5) * width;
      pieces.push({ x: u * axis.x - v * axis.z, z: u * axis.z + v * axis.x, yaw, length, width });
    }
  }
  return pieces;
}

export { hedgePieces };
