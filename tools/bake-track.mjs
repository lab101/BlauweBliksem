// Works out the light of the desert circuit ahead: what every corner and every bit of ground gets from the sky and off its
// surroundings (traced here), and the shadows of the sun (drawn by the page)
import { availableParallelism, setPriority, constants } from 'node:os';
import { Worker } from 'node:worker_threads';
import { GROUND_LIGHT, TRACK_CORNERS, TRACK_GROUND } from '../js/track-light-files.js';
import { TrackGround } from '../js/track-ground.js';
import { buildTree } from './track-tracer.mjs';

const BOUNCE_MOST = 3.2; // as in js/track-materials.js
const RAYS = { corners: 144, plants: 48, ground: 112, far: 64 };
const FINE = 45, COARSE = 6; // m from the middle of the road with light in every texel; further away, one in so many each way

const shared = (bytes) => new SharedArrayBuffer(bytes);
const share = (list) => { const copy = new list.constructor(shared(list.byteLength)); copy.set(list); return copy; };

// The spots on the ground that get rays of their own
function groundSpots(ground) {
  const { width, height } = GROUND_LIGHT, { minX, maxX, minZ, maxZ } = ground.map.land, dx = (maxX - minX) / width, dz = (maxZ - minZ) / height;
  const fine = new Uint8Array(width * height), rx = Math.ceil(FINE / dx), rz = Math.ceil(FINE / dz);
  for (const p of ground.path.points) {
    const cx = Math.round((p.x - minX) / dx), cz = Math.round((p.z - minZ) / dz);
    for (let j = Math.max(0, cz - rz); j <= Math.min(height - 1, cz + rz); j++) {
      const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - ((j - cz) / rz) ** 2)));
      fine.fill(1, j * width + Math.max(0, cx - w), j * width + Math.min(width, cx + w + 1));
    }
  }
  const near = [], far = [], near4 = {};
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const k = j * width + i;
    if (fine[k]) near.push(k);
    if (j % COARSE === 0 && i % COARSE === 0) far.push(k);
  }
  const places = (list) => {
    const at = new Float32Array(shared(list.length * 12)), ways = new Float32Array(shared(list.length * 12)), low = (x, z) => ground.height(x, z, near4);
    list.forEach((k, n) => {
      const x = minX + (k % width + 0.5) * dx, z = minZ + (Math.floor(k / width) + 0.5) * dz, e = 0.4;
      const nx = low(x - e, z) - low(x + e, z), nz = low(x, z - e) - low(x, z + e), long = Math.hypot(nx, 2 * e, nz);
      at.set([x, low(x, z) + 0.1, z], n * 3);
      ways.set([nx / long, 2 * e / long, nz / long], n * 3);
    });
    return { places: at, ways, list: share(Uint32Array.from(list)) };
  };
  return { fine, near: places(near), far: places(far) };
}

// Between the coarse spots their light runs evenly; close to the road every texel is lightly smoothed
function groundPicture(fine, near, far) {
  const { width, height } = GROUND_LIGHT, picture = new Uint8Array(width * height * 4), columns = Math.floor((width - 1) / COARSE), rows = Math.floor((height - 1) / COARSE);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const k = j * width + i, sum = [0, 0, 0, 0];
    if (fine[k]) {
      let all = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const m = (j + b) * width + i + a, weight = (2 - Math.abs(a)) * (2 - Math.abs(b));
        if (i + a < 0 || i + a >= width || j + b < 0 || j + b >= height || !fine[m]) continue;
        all += weight;
        for (let c = 0; c < 4; c++) sum[c] += near[m * 4 + c] * weight;
      }
      for (let c = 0; c < 4; c++) picture[k * 4 + c] = Math.round(sum[c] / all);
      continue;
    }
    const x = Math.min(i / COARSE, columns), z = Math.min(j / COARSE, rows), x0 = Math.min(Math.floor(x), columns - 1), z0 = Math.min(Math.floor(z), rows - 1), u = x - x0, v = z - z0;
    for (const [a, b, weight] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
      const m = ((z0 + b) * COARSE * width + (x0 + a) * COARSE) * 4;
      for (let c = 0; c < 4; c++) sum[c] += far[m + c] * weight;
    }
    for (let c = 0; c < 4; c++) picture[k * 4 + c] = Math.round(sum[c]);
  }
  return picture;
}

// parts: what js/bake-track.js sent. Gives the files by name
async function traceTrack({ corners, colors, places, ways, light }, log = () => {}) {
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  const start = Date.now(), tell = (what) => log(`${((Date.now() - start) / 1000).toFixed(0)} s: ${what}`);
  const count = corners.length / 9, spots = groundSpots(new TrackGround()), texels = GROUND_LIGHT.width * GROUND_LIGHT.height * 4;
  tell(`${spots.near.list.length} + ${spots.far.list.length} spots on the ground`);
  const world = { corners: share(corners), colors: share(colors), lit: new Float32Array(shared(count * 12)) };
  Object.assign(world, buildTree(world.corners, count, shared));
  tell(`tree of ${count} triangles`);
  const cornerOut = new Uint8Array(shared(places.length / 3 * 4)), nearOut = new Uint8Array(shared(texels)), farOut = new Uint8Array(shared(texels));
  const workerData = {
    world, sun: { way: light.way, color: light.sun }, sky: light.sky, groundLight: light.ground, most: BOUNCE_MOST,
    corners: { places: share(places), ways: share(ways), out: cornerOut }, near: { ...spots.near, out: nearOut }, far: { ...spots.far, out: farOut }
  };
  const workers = Array.from({ length: Math.max(1, Math.floor(availableParallelism() * 0.6)) }, () => new Worker(new URL('./track-tracer.mjs', import.meta.url), { workerData }));
  let answered, failed;
  for (const worker of workers) worker.on('message', () => answered(worker)).on('error', (error) => failed(error));
  const run = (job, size, rays, from = 0, piece = 4000) => new Promise((resolve, reject) => {
    let next = from, busy = 0, told = Date.now();
    const give = (worker) => {
      if (next < size) {
        busy++;
        worker.postMessage({ job, from: next, to: Math.min(size, next += piece), rays });
      } else if (!busy) resolve();
    };
    failed = reject;
    answered = (worker) => {
      busy--;
      if (Date.now() - told > 20000) { told = Date.now(); tell(`  ${job} ${Math.round(next / size * 100)}%`); }
      give(worker);
    };
    for (const worker of workers) give(worker);
  });
  try {
    await run('light', count, 0, 0, 20000);
    tell('sun on every triangle');
    await run('corners', light.built, RAYS.corners);
    tell(`${light.built} corners of what was built`);
    await run('corners', places.length / 3, RAYS.plants, light.built);
    tell(`${places.length / 3} corners`);
    await run('near', spots.near.list.length, RAYS.ground);
    await run('far', spots.far.list.length, RAYS.far);
    tell('ground');
  } finally {
    for (const worker of workers) worker.terminate();
  }
  return { [TRACK_CORNERS]: new Uint8Array(cornerOut), [TRACK_GROUND]: groundPicture(spots.fine, nearOut, farOut) };
}

export { traceTrack };
