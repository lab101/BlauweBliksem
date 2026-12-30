import { TRACK } from './track-map.js';
import { sunWay } from './track-sun-map.js';
import { litMeshes } from './track-world.js';

// Only used by tools/bake-track.mjs: hands over the shape and the colours of all that stands still on the circuit
const byte = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255), mix = (a, b, t) => a + (b - a) * t;
const SAND = [0.54, 0.38, 0.22], RED = [0.41, 0.2, 0.1], ROCK = [0.45, 0.25, 0.14], ROAD = [0.1, 0.095, 0.09];

// The colour of a corner, roughly what its shader makes of it
function colorOf({ tint, cover, road }, i) {
  if (tint) return [tint.getX(i) ** 2, tint.getY(i) ** 2, tint.getZ(i) ** 2];
  if (road) return Math.abs(road.getZ(i)) > 0.5 && road.getZ(i) > 0 ? SAND : ROAD;
  return cover ? SAND.map((v, c) => mix(v, RED[c], cover.getY(i) * 0.75)) : ROCK;
}

// Every triangle as nine numbers in the world, with a colour
function triangles(still) {
  const meshes = [];
  let count = 0;
  still.traverse((o) => {
    if (!o.isMesh) return;
    meshes.push(o);
    count += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  const corners = new Float32Array(count * 9), colors = new Uint8Array(count * 3);
  let t = 0;
  for (const { geometry: { index, attributes }, matrixWorld: { elements: e } } of meshes) {
    const { position } = attributes, all = index?.count ?? position.count;
    for (let k = 0; k < all; k += 3, t++) {
      const sum = [0, 0, 0];
      for (let c = 0; c < 3; c++) {
        const i = index ? index.getX(k + c) : k + c, x = position.getX(i), y = position.getY(i), z = position.getZ(i), o = t * 9 + c * 3;
        for (let a = 0; a < 3; a++) corners[o + a] = e[a] * x + e[4 + a] * y + e[8 + a] * z + e[12 + a];
        colorOf(attributes, i).forEach((v, a) => { sum[a] += v / 3; });
      }
      colors.set(sum.map(byte), t * 3);
    }
  }
  return { corners, colors };
}

// Where each corner gathers its light: a little in from the edge of its faces, or it would lie in what it stands against
function gatherers(still) {
  const list = litMeshes(still), count = list.reduce((sum, o) => sum + o.geometry.attributes.position.count, 0), places = new Float32Array(count * 3), ways = new Float32Array(count * 3);
  let at = 0;
  for (const { geometry: { index, attributes: { position, normal } }, matrixWorld: { elements: e } } of list) {
    const n = position.count, middle = new Float64Array(n * 3), faces = new Uint16Array(n), all = index?.count ?? n;
    for (let k = 0; k < all; k += 3) {
      const three = [0, 1, 2].map((c) => (index ? index.getX(k + c) : k + c));
      for (const i of three) {
        faces[i]++;
        for (const j of three) { middle[i * 3] += position.getX(j) / 3; middle[i * 3 + 1] += position.getY(j) / 3; middle[i * 3 + 2] += position.getZ(j) / 3; }
      }
    }
    for (let i = 0; i < n; i++, at += 3) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)], to = p.map((v, a) => (faces[i] ? middle[i * 3 + a] / faces[i] : v) - v), far = Math.hypot(...to), step = far ? Math.min(0.12, far * 0.3) / far : 0;
      const q = p.map((v, a) => v + to[a] * step), w = [normal.getX(i), normal.getY(i), normal.getZ(i)];
      const way = [0, 1, 2].map((a) => e[a] * w[0] + e[4 + a] * w[1] + e[8 + a] * w[2]), long = Math.hypot(...way) || 1;
      for (let a = 0; a < 3; a++) {
        places[at + a] = e[a] * q[0] + e[4 + a] * q[1] + e[8 + a] * q[2] + e[12 + a];
        ways[at + a] = way[a] / long;
      }
    }
  }
  const plants = litMeshes(still.getObjectByName('TrackPlants')).reduce((sum, o) => sum + o.geometry.attributes.position.count, 0);
  return { places, ways, built: count - plants };
}

async function sendTrack({ world: { still }, lightingSystem: { sunLight, hemiLight } }, send) {
  const { corners, colors } = triangles(still), { places, ways, built } = gatherers(still), { x, y, z } = sunWay(TRACK.light.sun);
  const rgb = ({ color, intensity }) => color.toArray().map((v) => v * intensity);
  for (const [name, list] of Object.entries({ corners, colors, places, ways })) await send(name, list);
  await send('light', JSON.stringify({ built, way: [x, y, z], sun: rgb(sunLight), sky: rgb(hemiLight), ground: rgb({ color: hemiLight.groundColor, intensity: hemiLight.intensity }) }));
}

export { sendTrack };
