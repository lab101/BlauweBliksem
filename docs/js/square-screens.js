import * as THREE from 'three/webgpu';
import { Fn, If, abs, atan, attribute, cos, dFdx, dFdy, dot, float, floor, fract, fwidth, int, length, max, min, mix, sin, smoothstep, step, texture, time, uniform, uniformArray, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SCREEN_ADS, SCREEN_SIZES } from './screen-ads.js';
import { screenKit, SLIM } from './screen-kit.js';
import { FIRM_NAMES, artOf, brandMap } from './brand-art.js';
import { layoutFace } from './square-layout.js';

const SHEET = [4096, 8192], SPACE = 8; // px
const OUT = 0.6, RIM = 0.17, ARM = 10; // m from the wall to the picture, width of the frame, length of a screen past a corner
const TURN = [13, 23]; // s that two ads on one screen take together
const BRIGHT = 1.06;

// All ads on one sheet. ads: { format, rect: [u, v, w, h], live, colors }
function drawSheet() {
  const canvas = document.createElement('canvas'), [width, height] = SHEET;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d'), kit = screenKit(ctx), ads = [];
  let y = SPACE;
  for (const [format, list] of Object.entries(SCREEN_ADS)) {
    const [w, h] = SCREEN_SIZES[format], across = Math.floor((width - SPACE) / (w + SPACE));
    list.forEach((ad, i) => {
      const x = SPACE + (i % across) * (w + SPACE), top = y + Math.floor(i / across) * (h + SPACE);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, top, w, h);
      ctx.clip();
      ctx.translate(x, top);
      if (format === 'ticker') {
        const [field, ink, words] = ad;
        kit.rect(0, 0, w, h, field);
        ctx.font = `64px ${SLIM}`;
        ctx.letterSpacing = '3px';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ink;
        ctx.scale(w / ctx.measureText(words).width, 1);
        ctx.fillText(words, 0, h / 2 + 3);
        ctx.letterSpacing = '0px';
      } else ad.draw(kit);
      ctx.restore();
      ads.push({ format, rect: [x / width, 1 - (top + h) / height, w / width, h / height], live: ad.live ?? -1, colors: ad.colors ?? ['#000', '#000'], ratio: w / h });
    });
    y += Math.ceil(list.length / across) * (h + SPACE);
  }
  // The firms with trucks have a sheet of their own
  const brands = ads.length;
  for (const firm of FIRM_NAMES) ads.push({ format: 'landscape', rect: artOf(firm), live: -1, colors: ['#000', '#000'], ratio: 2 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  map.onUpdate = () => { canvas.width = canvas.height = 1; };
  return { map, ads, brands };
}

const hands = uniform(new THREE.Vector3()); // hours, minutes, seconds as angles

// The moving pictures. p: place on the screen (0..1), ratio: its width over its height
const moving = Fn(([kind, p, ratio, from, till, shift]) => {
  const t = time.add(shift.mul(40)).toVar(), q = vec2(p.x.mul(ratio), p.y).toVar(), color = vec3(0).toVar();
  If(kind.lessThan(0.5), () => {
    const wave = sin(q.x.mul(2.2).add(t.mul(0.5))).add(sin(q.y.mul(4).sub(t.mul(0.7)).add(q.x.mul(1.3)))).add(sin(q.x.add(q.y).mul(3.1).add(t.mul(0.35)))).div(6).add(0.5);
    color.assign(mix(from, till, wave).add(smoothstep(0.93, 1, fract(wave.mul(4))).mul(0.1)));
  }).ElseIf(kind.lessThan(1.5), () => {
    const n = q.x.mul(18), bar = floor(n), edge = fwidth(n);
    const high = sin(t.mul(2.3).add(bar.mul(1.7))).mul(sin(t.mul(3.7).add(bar.mul(0.9)))).mul(0.32).add(sin(t.mul(1.1).add(bar.mul(0.35))).mul(0.16)).add(0.5);
    const lit = step(p.y, high).mul(smoothstep(0.08, edge.add(0.08), fract(n))).mul(smoothstep(0.92, float(0.92).sub(edge), fract(n)));
    color.assign(mix(from.mul(0.14), mix(from, till, p.y.div(0.8)), lit));
  }).ElseIf(kind.lessThan(2.5), () => {
    color.assign(mix(from, till, p.y));
    for (const [size, speed, bright] of [[5, 0.16, 0.3], [9, 0.1, 0.22]]) {
      const g = vec2(q.x.mul(size), q.y.mul(size).sub(t.mul(speed * size))).toVar(), cell = floor(g), luck = fract(sin(dot(cell, vec2(12.99, 78.23))).mul(43758.5)).toVar();
      const away = length(fract(g).sub(vec2(luck.mul(0.4).add(0.3), 0.5))), r = luck.mul(0.18).add(0.08), soft = fwidth(g.x).add(0.02);
      color.addAssign(smoothstep(r.add(soft), r, away).mul(bright).mul(smoothstep(0, r, away).mul(0.7).add(0.3)).mul(step(0.35, luck)));
    }
  }).ElseIf(kind.lessThan(3.5), () => {
    const c = q.sub(vec2(ratio.mul(0.66), 0.48)), beam = fract(atan(c.y, c.x).div(Math.PI * 2).mul(14).add(t.mul(0.22))), soft = fwidth(c.x).div(length(c).add(0.01)).mul(3).add(0.01);
    color.assign(mix(from, till, smoothstep(0, soft, abs(beam.sub(0.5)).sub(0.25))));
  }).ElseIf(kind.lessThan(4.5), () => {
    const c = q.sub(vec2(ratio.mul(0.5), 0.42)), ring = sin(length(c).mul(16).sub(t.mul(1.5)).add(sin(q.x.mul(3).add(t.mul(0.4))))).mul(0.5).add(0.5);
    color.assign(mix(from, till, ring.mul(0.6).add(p.y.mul(0.4))));
  }).Else(() => {
    const c = q.sub(vec2(330 / 756, 0.5)).toVar();
    const hand = (turn, long, thick) => { const d = vec2(sin(turn), cos(turn)), along = min(max(dot(c, d), -0.03), long); return smoothstep(float(thick).add(fwidth(c.x)), thick, length(c.sub(d.mul(along)))); };
    color.assign(mix(from, till, max(hand(hands.x, 0.15, 0.011), hand(hands.y, 0.225, 0.008))));
    color.assign(mix(color, vec3(0.9, 0.2, 0.12), max(hand(hands.z, 0.235, 0.0025), smoothstep(0.016, 0.014, length(c)))));
  });
  return color;
});

function screenMaterial({ map, ads, brands }) {
  const rects = uniformArray(ads.map(({ rect }) => new THREE.Vector4(...rect)));
  const looks = uniformArray(ads.flatMap(({ colors, live, ratio }) => [[colors[0], live], [colors[1], ratio]].map(([hex, w]) => { const c = new THREE.Color(hex); return new THREE.Vector4(c.r, c.g, c.b, w); })));
  const material = new THREE.MeshBasicNodeMaterial();
  material.colorNode = Fn(() => {
    // first ad, second ad, seconds they take, shift; for a ticker the third is how often its words fit, below zero
    const show = attribute('show', 'vec4'), size = attribute('size', 'vec2'), p = uv().toVar();
    const rolls = step(show.z, 0), part = fract(time.div(max(show.z, 1)).add(show.w)).toVar(), beat = float(0.8).div(max(show.z, 1));
    // One pushes the other up and out
    const push = smoothstep(0, beat, part).add(smoothstep(0.5, beat.add(0.5), part)).mul(float(1).sub(rolls)).toVar();
    const v = p.y.add(float(2).sub(push)).toVar(), nth = floor(v), other = abs(nth.sub(1)).lessThan(0.5);
    const ad = other.select(show.y, show.x).add(0.5).toVar();
    const rect = rects.element(int(ad)), first = looks.element(int(ad).mul(2)), second = looks.element(int(ad).mul(2).add(1));
    const place = vec2(mix(p.x, fract(p.x.mul(show.z.negate()).add(time.mul(0.022)).add(show.w)), rolls), fract(v)).toVar();
    const scale = vec2(mix(float(1), show.z.negate(), rolls), 1);
    const look = (sheet) => texture(sheet, rect.xy.add(place.mul(rect.zw))).grad(dFdx(p).mul(scale).mul(rect.zw), dFdy(p).mul(scale).mul(rect.zw));
    const seen = mix(look(map), look(brandMap()), step(brands, ad));
    const live = moving(first.w, place, second.w, first.rgb, second.rgb, show.w);
    const picture = mix(live, seen.rgb.div(max(seen.a, 0.001)), step(-0.5, first.w).mul(seen.a.oneMinus()).oneMinus());
    // The lamps it is made of, only seen from close by
    const lamps = p.mul(size).div(0.045), grain = fwidth(lamps), near = smoothstep(0.55, 0.2, max(grain.x, grain.y)), dots = length(fract(lamps).sub(0.5));
    return picture.mul(mix(1, smoothstep(0.62, 0.3, dots).mul(0.75).add(0.45), near)).mul(BRIGHT);
  })();
  return material;
}

function wallFrame({ nx, nz }) {
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz));
}

// The box behind a screen, the rim round it and a walkway for whoever changes the lamps
function framePieces({ s, y, w, h, round = 0, format }) {
  const pieces = [], x0 = s - w / 2, x1 = s + w / 2, y0 = y - h / 2, y1 = y + h / 2;
  const box = (a, b, c, d, e, f) => pieces.push(new THREE.BoxGeometry(b - a, d - c, f - e).translate((a + b) / 2, (c + d) / 2, (e + f) / 2));
  const left = round === -1 ? 0 : RIM, right = round === 1 ? 0 : RIM;
  box(x0 - left, x1 + right, y0 - RIM, y1 + RIM, 0, OUT - 0.03);
  box(x0 - left, x1 + right, y1, y1 + RIM, OUT - 0.03, OUT + 0.12);
  box(x0 - left, x1 + right, y0 - RIM, y0, OUT - 0.03, OUT + 0.12);
  if (left) box(x0 - RIM, x0, y0, y1, OUT - 0.03, OUT + 0.12);
  if (right) box(x1, x1 + RIM, y0, y1, OUT - 0.03, OUT + 0.12);
  if (format !== 'ticker' && h > 7 && !round) {
    const floor = y0 - RIM - 0.62;
    box(x0, x1, floor - 0.06, floor, 0, OUT + 0.75);
    for (const up of [0.28, 0.55]) box(x0, x1, floor + up, floor + up + 0.03, OUT + 0.7, OUT + 0.73);
    for (let i = 0; i <= Math.round(w / 2); i++) { const x = x0 + 0.03 + i * (w - 0.06) / Math.round(w / 2); box(x - 0.02, x + 0.02, floor, floor + 0.55, OUT + 0.7, OUT + 0.73); }
  }
  return pieces;
}

// Hands out the ads so that the same one never hangs next to itself
function dealer(ads, rand) {
  const byFormat = new Map(), used = ads.map(() => []);
  ads.forEach(({ format }, i) => byFormat.set(format, [...(byFormat.get(format) ?? []), i]));
  return (format, x, y, z) => {
    let best = 0, most = -Infinity;
    for (const i of byFormat.get(format)) {
      const near = Math.min(200, ...used[i].map((u) => Math.hypot(u[0] - x, (u[1] - y) * 1.5, u[2] - z))), score = near - used[i].length * 12 + rand() * 8;
      if (score > most) [best, most] = [i, score];
    }
    used[best].push([x, y, z]);
    return best;
  };
}

// faces: see square-layout.js; two walls that share a corner have the same `pair`
function createSquareScreens(group, faces, rand) {
  const sheet = drawSheet(), deal = dealer(sheet.ads, rand), frames = [], pictures = [], pairs = new Map();
  for (const face of faces) {
    const basis = wallFrame(face), turn = face.bend ? Math.tan(face.bend / 2) * OUT : 0;
    for (const screen of layoutFace({ ...face, arm: Math.min(ARM, face.arm ?? 0) }, rand)) {
      const { s, y, w, h, format, round = 0 } = screen, at = new THREE.Vector3(face.x + face.nz * s, y, face.z - face.nx * s);
      const put = (geometry) => geometry.applyMatrix4(basis).translate(face.x, 0, face.z);
      let show = round && pairs.get(face.pair);
      if (!show) {
        const one = deal(format, at.x, at.y, at.z), { ratio } = sheet.ads[one];
        show = format === 'ticker' ? [one, one, -w / h / ratio, rand()] : [one, deal(format, at.x, at.y, at.z), TURN[0] + rand() * (TURN[1] - TURN[0]), rand()];
        if (round) pairs.set(face.pair, show);
      }
      const x0 = s - w / 2 - (round === -1 ? turn : 0), x1 = s + w / 2 + (round === 1 ? turn : 0);
      framePieces({ ...screen, s: (x0 + x1) / 2, w: x1 - x0 }).forEach((piece) => frames.push(put(piece)));
      const picture = put(new THREE.PlaneGeometry(x1 - x0, h).translate((x0 + x1) / 2, y, OUT)), { uv: place } = picture.attributes;
      // Half of the ad on either side of the corner
      if (round) for (let i = 0; i < 4; i++) place.setX(i, place.getX(i) / 2 + (round === -1 ? 0.5 : 0));
      const fill = (values) => new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => values), values.length);
      picture.deleteAttribute('normal');
      picture.setAttribute('show', fill(show));
      picture.setAttribute('size', fill([round ? w * 2 : w, h]));
      pictures.push(picture);
    }
  }
  const screens = new THREE.Mesh(mergeGeometries(pictures), screenMaterial(sheet));
  screens.name = 'SquareScreens';
  const holders = new THREE.Mesh(mergeGeometries(frames), new THREE.MeshStandardNodeMaterial({ color: 0x191b1f, roughness: 0.55, metalness: 0.4 }));
  holders.name = 'SquareScreenFrames';
  holders.castShadow = holders.receiveShadow = true;
  group.add(holders, screens);
  screens.onBeforeRender = () => {
    const now = new Date(), seconds = now.getSeconds(), minutes = now.getMinutes() + seconds / 60;
    hands.value.set((now.getHours() % 12 + minutes / 60) / 6, minutes / 30, seconds / 30).multiplyScalar(Math.PI);
  };
  return screens;
}

export { createSquareScreens };
