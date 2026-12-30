import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BODY_SPECS, buildCarSidePatch, carBodyHalfWidthAt } from './cars.js';

const HINGE = -0.38, END = -1; // m along the car
const SILL = 0.29, BELT = 0.975, TOP = 1.375;
const WIDE = 1.15; // rad when open
const YELLOW = 0xffbe14, INSIDE = 0x23262c, GLASS = 0x0e1319, CHROME = 0xc9ced4;

function paint(geometry, hex) {
  const g = geometry.toNonIndexed(), { count } = g.attributes.position, color = new THREE.Color(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}

// A sheet above the belt, leaning in like the side windows. edge: m kept free all around
function pane(spec, side, edge, offset, hex) {
  const at = (z, y) => {
    const t = (y - BELT) / (TOP - BELT);
    const low = carBodyHalfWidthAt(spec, z, BELT), x = low + (0.645 - low) * t + offset;
    return [side * x, y, z];
  };
  const [a, b, c, d] = [at(HINGE - edge, BELT + edge), at(END + edge, BELT + edge), at(END + edge + 0.05, TOP - edge), at(HINGE - edge, TOP - edge)];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
  g.setIndex(side > 0 ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5]);
  g.computeVertexNormals();
  return paint(g, hex);
}

function doorGeometry(spec, side) {
  const lower = (offset, hex, z0 = END, z1 = HINGE, y0 = SILL, y1 = BELT) => paint(buildCarSidePatch(spec, side, z0, z1, y0, y1, offset), hex);
  return mergeGeometries([
    lower(0.014, YELLOW), lower(-0.035, INSIDE), lower(0.03, CHROME, -0.93, -0.79, 0.8, 0.83),
    pane(spec, side, 0, 0.012, YELLOW), pane(spec, side, 0, -0.012, INSIDE), pane(spec, side, 0.045, 0.018, GLASS), pane(spec, side, 0.045, -0.018, GLASS)
  ]);
}

// Both rear doors of the taxi, which only show while they are open
function createTaxiDoors(body) {
  const spec = BODY_SPECS.taxi;
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95 });
  const doors = [1, -1].map((side) => {
    const hinge = carBodyHalfWidthAt(spec, HINGE, 0.7);
    const opening = new THREE.Mesh(mergeGeometries([paint(buildCarSidePatch(spec, side, END, HINGE, SILL, BELT, 0.008), 0x08090b), pane(spec, side, 0, 0.008, 0x08090b)]), dark);
    const door = new THREE.Mesh(doorGeometry(spec, side).translate(-side * hinge, 0, -HINGE), material);
    door.position.set(side * hinge, 0, HINGE);
    door.castShadow = door.receiveShadow = true;
    body.add(opening, door);
    return { side, opening, door, wide: 0, open: false };
  });
  let warmup = 3;

  return {
    // side: 1 left, -1 right
    set(side, open) {
      for (const door of doors) door.open = door.side === side && open;
    },
    isOpen: (side) => doors.some((d) => d.side === side && d.wide > 0.85),
    get closed() { return doors.every((d) => d.wide === 0); },
    update(dt) {
      if (warmup > 0) warmup--;
      for (const d of doors) {
        d.wide = d.open ? Math.min(1, d.wide + dt * 3.2) : Math.max(0, d.wide - dt * 4);
        d.door.visible = d.opening.visible = d.wide > 0 || warmup > 0;
        d.door.rotation.y = -d.side * WIDE * d.wide * (2 - d.wide);
      }
    }
  };
}

export { createTaxiDoors };
