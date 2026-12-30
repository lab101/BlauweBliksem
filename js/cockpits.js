import * as THREE from 'three/webgpu';
import { mix, float, texture, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createEmblem } from './car-logos.js';
import { WINDSHIELD, FRONT, cabinParts } from './cockpit-cabin.js';
import { gaugeY, revNeedle, revPlace, revTurn, revsOf } from './cockpit-dials.js';
import { createCockpitMaterials } from './cockpit-materials.js';
import { block, knob, piece } from './cockpit-parts.js';
import { handlebarParts } from './cockpit-scooter.js';
import { shaded } from './cockpit-shade.js';
import { COCKPITS } from './cockpit-specs.js';
import { steeringWheel } from './cockpit-wheel.js';
import { saved } from './saved.js';

const COLUMN = 0.36, TURNS = 2.6; // rad the wheel leans, and how much further it turns than the front wheels

// The bonnet beyond the windshield, in the car's own colour
function bonnet({ wide, eye: [ex], bonnet: b }) {
  const from = WINDSHIELD - 0.06, g = new THREE.PlaneGeometry(2, 1, 32, 20), { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i), t = 0.5 - position.getY(i), side = Math.abs(u), z = from + b.long * t;
    let y = b.y - b.drop * t ** 2.2 - (b.flat ? 0.012 : 0.05) * side ** 3 + (b.flat ? 0 : 0.03 * Math.exp(-(((side - 0.82) / 0.13) ** 2)));
    if (b.ridge) y += 0.022 * Math.exp(-((side / 0.1) ** 2));
    else if (!b.flat) y += 0.014 * (side < 0.42 ? 1 : Math.exp(-(((side - 0.42) / 0.05) ** 2)));
    if (side > 0.985) y -= 0.16;
    if (t < 0.01) y -= 0.12; // Down behind the dashboard
    position.setXYZ(i, -ex + u * wide * (1.14 - 0.1 * t ** 3), y, z - 0.16 * side ** 3 * t);
  }
  const parts = [];
  if (b.scoop) parts.push(block([0.36, 0.07, 0.42], [-ex, b.y + 0.03, from + 0.55], 0xffffff, { r: 0.03, gloss: 0.8 }));
  g.computeVertexNormals();
  parts.push(piece(g, 0xffffff, { gloss: 0.8 }));
  return mergeGeometries(parts);
}

function blower({ eye: [ex], bonnet: b }) {
  const y = b.y + 0.1, z = WINDSHIELD + 0.5, parts = [block([0.3, 0.13, 0.36], [-ex, y + 0.03, z], 0xc9ccd0, { gloss: 0.9 }), block([0.34, 0.09, 0.2], [-ex, y + 0.13, z], 0xd01818, { r: 0.03, gloss: 0.8 })];
  for (let i = 0; i < 7; i++) parts.push(block([0.31, 0.008, 0.37], [-ex, y - 0.02 + i * 0.016, z], 0x8f979e, { r: 0.002, gloss: 0.8 }));
  for (const x of [-0.1, 0, 0.1]) parts.push(knob(0.036, 0.012, [-ex + x, y + 0.135, z - 0.104], 0x08090a));
  return mergeGeometries(parts);
}

// The part of the drawing with the dial on it
function dialShape({ gauge, square, wideGauge }) {
  if (!square && !wideGauge) return new THREE.CircleGeometry(gauge * 0.487, 48).rotateY(Math.PI);
  const share = wideGauge ? 0.55 : 0.94, g = new THREE.PlaneGeometry(gauge, gauge * share), { uv: map } = g.attributes;
  for (let i = 0; i < map.count; i++) map.setY(i, 0.5 + (map.getY(i) - 0.5) * share + (wideGauge ? 0.042 : 0));
  return g.rotateY(Math.PI);
}

// Dashboards for the view from the driver's seat, with the vehicle's own speedometer in them. Only the one that is
// looked from is drawn
class Cockpits {
  // canvas: the speedometer; night: 0..1 node
  constructor(car, canvas, night) {
    const { solid, print, mirror, body, paint } = createCockpitMaterials(night);
    this.paint = paint;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    const dial = new THREE.MeshStandardNodeMaterial({ roughness: 0.35 }), shown = texture(this.map, uv()), face = mix(vec3(0.004), shown.rgb, shown.a);
    dial.colorNode = face.mul(0.7);
    dial.emissiveNode = face.mul(mix(float(0.42), float(0.6), night));
    this.materials = { solid, print, mirror, paint: body, dial };
    this.seats = new Map(car.cars.map((one) => [one, this.build(car, one)]));
    this.shown = null;
  }

  build(car, one) {
    const { kind } = one, s = COCKPITS[kind], group = new THREE.Group(), { materials } = this, { solid, paint, dial } = materials;
    const mesh = (geometry, material, parent = group) => {
      const part = new THREE.Mesh(geometry, material);
      part.receiveShadow = true;
      parent.add(part);
      return part;
    };
    group.position.set(...s.eye);
    group.userData.down = s.down ?? 0.12;
    if (s.bars) {
      // A scooter: its own handlebar with the dial on it, and more on it while one rides
      const { bars } = one.motion, pod = new THREE.Group(), near = new THREE.Group();
      one.body.add(group);
      pod.position.set(0, 0.15, -0.03);
      pod.rotation.x = 0.8;
      mesh(shaded([knob(s.gauge / 2 + 0.004, 0.05, [0, 0, 0.03], 0xd5dade, { gloss: 0.9 })]), solid, pod);
      mesh(dialShape(s), dial, pod).position.z = 0.003;
      const parts = saved('cockpit handlebar', handlebarParts);
      for (const name of Object.keys(parts)) mesh(parts[name], materials[name], near);
      bars.add(pod, near);
      return { group, extra: pod, near, s };
    }
    const parts = saved(`cockpit ${kind}`, () => cabinParts(kind, s));
    for (const name of ['solid', 'print', 'mirror', 'paint']) if (parts[name]) mesh(parts[name], materials[name]).castShadow = name === 'solid';
    if (s.bonnet) mesh(saved(`bonnet ${kind}`, () => bonnet(s)), paint);
    if (s.bonnet?.blower) mesh(shaded([blower(s)]), solid);
    const gauge = mesh(dialShape(s), dial);
    gauge.position.set(0, gaugeY(s), FRONT - 0.013);
    let needle = null;
    if (revsOf(kind)) {
      needle = mesh(shaded(revNeedle(kind)), solid);
      needle.position.set(...revPlace(s, FRONT));
    }
    const tilt = new THREE.Group(), wheel = new THREE.Group();
    tilt.position.set(0, -s.sill - (s.tall ? 0.075 + (s.wheel.r - 0.2) * 0.4 : 0.045), 0.5);
    tilt.rotation.x = s.tall ? 0.72 : COLUMN;
    tilt.add(wheel);
    group.add(tilt);
    const { solid: rim, print: keys } = saved(`cockpit wheel ${kind}`, () => {
      const all = steeringWheel(s.wheel), prints = all.filter((g) => g.userData.kind);
      return { solid: shaded(all.filter((g) => !g.userData.kind)), print: prints.length ? mergeGeometries(prints) : null };
    });
    mesh(rim, solid, wheel);
    if (keys) mesh(keys, materials.print, wheel);
    if (!s.wheel.bolt) {
      const badge = createEmblem(kind, 0.036);
      badge.position.set(0, 0, -0.006);
      badge.rotation.y = Math.PI;
      wheel.add(badge);
    }
    car.chassisPivot.add(group);
    return { group, wheel, needle, kind, s };
  }

  hide() {
    if (!this.shown) {
      for (const { group, extra, near } of this.seats.values()) {
        group.visible = Boolean(extra);
        if (extra) extra.visible = true;
        if (near) near.visible = false;
      }
      return;
    }
    const { one, seat } = this.shown;
    if (seat.s.bars) {
      this.head(one, true);
      seat.near.visible = false;
    } else {
      seat.group.visible = false;
      this.outside(one, true);
    }
    this.shown = null;
  }

  head({ headMesh }, visible) { if (headMesh) headMesh.visible = visible; }

  outside(one, visible) {
    one.body.visible = visible;
    for (const { steerPivot } of one.wheels) steerPivot.visible = visible;
  }

  // Returns the place of the driver's eye when one looks from it
  update(car, on) {
    const one = car.model, seat = this.seats.get(one);
    if (!on) {
      if (this.shown || !this.ready) this.hide();
      this.ready = true;
      return null;
    }
    if (this.shown?.one !== one) {
      if (this.shown) {
        const before = this.shown.one;
        this.hide();
        if (before !== one) this.outside(before, false);
      }
      this.shown = { one, seat };
      this.map.needsUpdate = true;
      if (seat.s.bars) {
        this.head(one, false);
        seat.near.visible = true;
      } else seat.group.visible = true;
    }
    if (!seat.s.bars) this.outside(one, false);
    if (one.tint) this.paint.value.set(one.tint());
    if (seat.wheel) seat.wheel.rotation.z = -car.steerAngle * TURNS;
    return seat.group;
  }

  // The speedometer was drawn anew
  drawn({ rpm }) {
    if (!this.shown) return;
    this.map.needsUpdate = true;
    const { needle, kind } = this.shown.seat;
    if (needle) needle.rotation.z = revTurn(kind, rpm);
  }
}

export { Cockpits };
