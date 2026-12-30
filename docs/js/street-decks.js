import * as THREE from 'three/webgpu';
import { attribute, float, vertexColor } from 'three/tsl';
import { addBreakable } from './breakable-sites.js';
import { LONG, LOOKS, TOP, WIDE, HIGH, floorShape, lights, trough, troughShade } from './deck-model.js';

const CELL = 32, AREA = 200, SEEN = 300, SIDE = 2.15, END = 1.5; // m: long the troughs by the road and at the ends are

// The decks of curb-plan.js; what stands on them breaks. night: 0..1
function createStreetDecks({ scene, decks, night = float(0) }) {
  const group = new THREE.Group(), material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8 });
  group.name = 'StreetDecks';
  material.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float')).mul(night.mul(1.5).add(0.35));
  const planks = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85 });
  // The strings of light shine on the boards
  planks.emissiveNode = vertexColor().rgb.mul(night).mul(0.35);
  const pose = new THREE.Object3D(), lists = new Map(), cells = new Map();

  function put(key, deck, along, up, out, turn = 0) {
    pose.position.set(deck.x + deck.nz * along + deck.nx * out, up, deck.z - deck.nx * along + deck.nz * out);
    pose.rotation.set(0, deck.yaw + turn, 0);
    pose.updateMatrix();
    const matrix = pose.matrix.clone();
    const area = Math.floor(deck.x / AREA) + ',' + Math.floor(deck.z / AREA);
    if (!lists.has(key)) lists.set(key, new Map());
    lists.get(key).has(area) ? lists.get(key).get(area).push(matrix) : lists.get(key).set(area, [matrix]);
    return matrix;
  }
  const own = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);

  for (const deck of decks) {
    const { x, z, look, nx, nz } = deck;
    for (const key of new Set([-1, 0, 1].map((k) => own(x + nz * k * LONG / 2, z - nx * k * LONG / 2)))) cells.has(key) ? cells.get(key).push(deck) : cells.set(key, [deck]);
    put('floor' + look, deck, 0, 0, 0);
    const box = (key, along, out, turn, long) => {
      const matrix = put(key + look, deck, along, TOP, out, turn), { x: cx, z: cz } = new THREE.Vector3().setFromMatrixPosition(matrix);
      const ux = turn ? nx : nz, uz = turn ? nz : -nx;
      addBreakable({ kind: 'trough', x: cx, y: TOP, z: cz, r: 0.17, span: long / 2 - 0.15, ux, uz, height: 0.9, bodies: [{ matrices: [matrix], a: [cx - ux * long / 2, TOP + 0.25, cz - uz * long / 2], b: [cx + ux * long / 2, TOP + 0.25, cz + uz * long / 2], r: 0.2 }] });
    };
    for (const k of [-1, 0, 1]) box('side', k * (SIDE + 0.03), WIDE - 0.2, 0, SIDE);
    for (const k of [-1, 1]) box('end', k * (LONG / 2 - 0.18), 1.0, Math.PI / 2, END);
    const frame = put('lights' + look, deck, 0, TOP, 0);
    for (const k of [-1, 1]) {
      const px = x + nz * k * (LONG / 2 - 0.07) + nx * (WIDE - 0.08), pz = z - nx * k * (LONG / 2 - 0.07) + nz * (WIDE - 0.08);
      const site = { kind: 'lightPost', x: px, y: TOP, z: pz, r: 0.06, height: HIGH, bodies: [{ matrices: [frame], a: [x + nx * WIDE / 2, TOP + 0.1, z + nz * WIDE / 2], b: [x + nx * WIDE / 2, TOP + HIGH, z + nz * WIDE / 2], r: 0.1 }] };
      deck.posts = [...(deck.posts ?? []), site];
      // All four come down together
      site.onBreak = () => { for (const other of deck.posts) other.broken = true; };
      addBreakable(site);
    }
  }
  const shapes = { floor: floorShape, side: (look) => trough(look, SIDE, 1), end: (look) => trough(look, END, 2), lights };
  for (const [kind, make] of Object.entries(shapes)) LOOKS.forEach((_, look) => {
    const areas = lists.get(kind + look);
    if (!areas) return;
    const geometry = make(look), stand = kind === 'side' ? troughShade(SIDE) : kind === 'end' ? troughShade(END) : null;
    for (const matrices of areas.values()) {
      const mesh = new THREE.InstancedMesh(geometry, kind === 'floor' ? planks : material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = kind !== 'floor';
      mesh.receiveShadow = true;
      Object.assign(mesh.userData, { cullDistance: SEEN, chunked: true, shadowStandIn: stand });
      group.add(mesh);
    }
  });
  scene.add(group);

  // How high the deck at (x, z) is, 0 beside them
  function height(x, z) {
    for (const deck of cells.get(own(x, z)) ?? []) {
      const dx = x - deck.x, dz = z - deck.z, out = dx * deck.nx + dz * deck.nz;
      if (out > -0.05 && out < WIDE && Math.abs(dx * deck.nz - dz * deck.nx) < LONG / 2) return TOP;
    }
    return 0;
  }
  return { group, height };
}

// Tables with guests on each deck, for shop-scenes.js: along from the first table, out from the kerb
const deckSites = (decks) => decks.map((deck) => {
  const { x, z, nx, nz, door, name } = deck, at = (along, out) => ({ x: x + nz * (along - 3.85) + nx * (out + 0.02), z: z - nx * (along - 3.85) + nz * (out + 0.02) });
  const front = { x: door.x + door.nx * 1.1, z: door.z + door.nz * 1.1 }, back = (p) => [(p.x - x) * nz - (p.z - z) * nx + 3.85, (p.x - x) * nx + (p.z - z) * nz - 0.02];
  const kerb = back(front);
  return {
    kind: 'deck', name, door, side: 1, x, z, room: 3, apart: 0, out: Math.atan2(nx, nz), along: Math.atan2(nz, -nx), at, open: () => true,
    start: back({ x: door.x - door.nx * 0.65, z: door.z - door.nz * 0.65 }),
    // The way of a waiter from the door to a table
    way: (along) => [at(...kerb), at(kerb[0] * 0.4 + along * 0.6, -0.8), at(along + 1.0, 0.25)]
  };
});

export { createStreetDecks, deckSites };
