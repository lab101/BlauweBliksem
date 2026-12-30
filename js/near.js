const key = (ix, iz) => (ix + 50000) * 100000 + iz + 50000;

// Finds what stands around a place without going through all of it. things: [{ x, z }]; cell: m
function createNear(things = [], cell = 24) {
  const cells = new Map();
  const add = (thing) => {
    const k = key(Math.floor(thing.x / cell), Math.floor(thing.z / cell)), list = cells.get(k);
    if (list) list.push(thing); else cells.set(k, [thing]);
  };
  for (const thing of things) add(thing);
  // Whether fits(thing, dx, dz) holds for one of them that lies at most `reach` away along both axes
  const some = (x, z, reach, fits) => {
    const lastX = Math.floor((x + reach) / cell), lastZ = Math.floor((z + reach) / cell);
    for (let ix = Math.floor((x - reach) / cell); ix <= lastX; ix++) {
      for (let iz = Math.floor((z - reach) / cell); iz <= lastZ; iz++) {
        const list = cells.get(key(ix, iz));
        if (list) for (const thing of list) if (fits(thing, thing.x - x, thing.z - z)) return true;
      }
    }
    return false;
  };
  const within = (x, z, r) => some(x, z, r, (_, dx, dz) => dx * dx + dz * dz < r * r);
  return { add, some, within };
}

export { createNear };
