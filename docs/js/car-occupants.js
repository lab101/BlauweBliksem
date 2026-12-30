import { If, abs, clamp, color, dot, float, fract, max, mix, normalize, select, sin, cos, smoothstep, sqrt, step, time, vec3 } from 'three/tsl';

// The people seen through a car's glass, traced as rounded shapes: head, hair, neck, torso and arms, with the driver's
// hands on the wheel, a seat belt, and heads that look about.
const SKIN = [0xc68863, 0x8a5535, 0xe0b090, 0x5a3424, 0xa96f4c, 0xeec3a4];
const HAIR = [0x16110e, 0x3a2416, 0x7a4d24, 0xb8904e, 0x8d8d8f, 0x5c2514];
const CLOTHES = [0x1f2733, 0x8c2f2b, 0x2f5a7c, 0xc9c2b2, 0x3f6448, 0xb98a2e, 0x5a4468, 0x73787e];

const far = float(1e4);

// One of a list of hex colours by a 0..1 value
const among = (list, t) => list.slice(1).reduce((sum, hex, i) => mix(sum, color(hex), step(i + 1, t.mul(list.length))), color(list[0]));

// { t, n, u }: distance along the ray o + d·t, the normal there, and the point in units of the radii
function ellipsoid(o, d, center, radii) {
  const oc = o.sub(center).div(radii), dd = d.div(radii), a = dot(dd, dd), b = dot(oc, dd), disc = b.mul(b).sub(a.mul(dot(oc, oc).sub(1)));
  const t = b.negate().sub(sqrt(max(disc, 0))).div(a), u = oc.add(dd.mul(t));
  return { t: select(disc.greaterThan(0).and(t.greaterThan(0)), t, far), n: normalize(u.div(radii)), u };
}

// A limb from a to b
function capsule(o, d, a, b, r) {
  const ba = b.sub(a), oa = o.sub(a), baba = dot(ba, ba), bard = dot(ba, d), baoa = dot(ba, oa), rdoa = dot(d, oa), oaoa = dot(oa, oa);
  const qa = baba.sub(bard.mul(bard)), qb = baba.mul(rdoa).sub(baoa.mul(bard)), qc = baba.mul(oaoa).sub(baoa.mul(baoa)).sub(baba.mul(r * r));
  const h = qb.mul(qb).sub(qa.mul(qc)), side = qb.negate().sub(sqrt(max(h, 0))).div(max(qa, 1e-5)), y = baoa.add(side.mul(bard));
  // Beyond its ends it is a ball
  const oe = select(y.lessThan(0), oa, o.sub(b)), eb = dot(d, oe), eh = eb.mul(eb).sub(dot(oe, oe).sub(r * r));
  const inside = y.greaterThan(0).and(y.lessThan(baba)), t = select(inside, side, eb.negate().sub(sqrt(max(eh, 0))));
  const p = o.add(d.mul(t)), along = clamp(dot(p.sub(a), ba).div(baba), 0, 1);
  return { t: select(h.greaterThan(0).and(inside.or(eh.greaterThan(0))).and(t.greaterThan(0)), t, far), n: p.sub(a.add(ba.mul(along))).div(r) };
}

const lit = (paint, n) => paint.mul(clamp(n.y.mul(0.4).add(abs(n.x).mul(0.25)).add(n.z.mul(0.12)).add(0.62), 0.25, 1.15));

// d must have length 1. hit(t, colour) keeps the nearest; x, y, z: the seat, y at the belt line. pick: 0..1, who it is.
// wheel: middle of the steering wheel, for the driver.
// dress: { skin, hair, cloth } colours instead of picked ones.
function seatedPerson({ o, d, hit, x, y, z, pick, wheel = null, dress = null }) {
  // Nothing to trace for rays that pass well clear of the seat
  const off = o.sub(vec3(x, y + 0.06, z + 0.32)), way = dot(off, d);
  If(dot(off, off).sub(way.mul(way)).lessThan(0.36), () => {
    const roll = (k) => fract(pick.mul(k));
    const skin = (dress?.skin ?? among(SKIN, roll(7.3))).mul(0.85), hair = dress?.hair ?? among(HAIR, roll(13.7)), cloth = dress?.cloth ?? among(CLOTHES, roll(23.1)), second = among(CLOTHES, roll(31.9));
    const style = roll(17.3), long = step(0.55, style), bald = step(style, 0.1), cap = step(0.1, style).mul(step(style, 0.24)), shades = step(0.72, roll(41.3)), striped = step(0.7, roll(53.9));
    const tall = roll(61.7).sub(0.5).mul(0.05), broad = roll(71.9).mul(0.03);

    // Now and then the head turns aside for a moment, and it nods a little with the road
    const beat = time.mul(0.55).add(pick.mul(40)), glance = smoothstep(0.55, 0.9, sin(beat)).sub(smoothstep(0.7, 0.95, sin(beat.mul(0.73).add(2.1))));
    const turn = glance.mul(wheel ? 0.65 : 0.95).add(sin(beat.mul(1.9)).mul(0.06)), s = sin(turn), c = cos(turn);
    const head = vec3(float(x), tall.add(y + 0.315).add(sin(time.mul(7).add(pick.mul(20))).mul(0.0025)), z + 0.21);
    const spun = (v) => vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c)));
    const ho = spun(o.sub(head)), hd = spun(d);

    const face = ellipsoid(ho, hd, vec3(0, 0, 0), vec3(0.074, 0.106, 0.09)), u = face.u, ax = abs(u.x), front = step(0.2, u.z);
    const eye = smoothstep(0.17, 0.12, abs(ax.sub(0.4))).mul(smoothstep(0.085, 0.05, abs(u.y.sub(0.1)))).mul(front);
    const brow = smoothstep(0.2, 0.15, abs(ax.sub(0.4))).mul(smoothstep(0.05, 0.025, abs(u.y.sub(0.25)))).mul(front);
    const mouth = smoothstep(0.26, 0.2, ax).mul(smoothstep(0.045, 0.02, abs(u.y.add(0.45)))).mul(front);
    const glasses = step(ax, 0.72).mul(step(0.08, ax)).mul(step(abs(u.y.sub(0.1)), 0.15)).add(step(abs(u.y.sub(0.16)), 0.035)).min(1).mul(step(0.05, u.z)).mul(shades);
    const look = mix(mix(mix(mix(skin, vec3(0.02), eye.mul(0.85)), hair.mul(0.7), brow.mul(0.8)), skin.mul(vec3(0.62, 0.36, 0.34)), mouth), vec3(0.012), glasses);
    hit(face.t, lit(look, face.n));
    hit(ellipsoid(ho, hd, vec3(0, -0.012, 0.09), vec3(0.013, 0.021, 0.017)).t, lit(skin.mul(1.08), vec3(0, 0.3, 0.6)));
    hit(ellipsoid(ho, hd, vec3(0, -0.005, -0.005), vec3(0.083, 0.02, 0.014)).t, lit(skin.mul(0.9), vec3(0.5, 0.1, 0)));

    // Hair, or a cap: a shell that leaves the face free
    const shell = ellipsoid(ho, hd, vec3(0, 0.012, -0.01), vec3(0.084, 0.114, 0.1)), h = shell.u;
    const free = step(0.12, h.z).mul(step(h.y, 0.56)).max(step(h.y, mix(-0.12, -0.05, cap))).max(bald);
    hit(select(free.lessThan(0.5), shell.t, far), lit(mix(hair, second, cap.mul(step(0.3, h.y))), shell.n));
    const brim = ellipsoid(ho, hd, vec3(0, 0.055, 0.105), vec3(0.066, 0.009, 0.062));
    hit(select(cap.greaterThan(0.5), brim.t, far), lit(second.mul(0.85), brim.n));
    const locks = ellipsoid(ho, hd, vec3(0, -0.055, -0.05), vec3(0.092, 0.145, 0.062));
    hit(select(long.greaterThan(0.5), locks.t, far), lit(hair.mul(0.9), locks.n));

    // Neck and torso, with a collar, stripes on some, and the belt across the chest
    const low = vec3(x, y + 0.12, z + 0.17), neck = capsule(o, d, low, head.sub(vec3(0, 0.06, 0.01)), 0.043);
    hit(neck.t, lit(skin.mul(0.85), neck.n));
    const chest = ellipsoid(o, d, vec3(x, y - 0.1, z + 0.17), vec3(broad.add(0.185), 0.285, 0.125)), at = o.add(d.mul(chest.t));
    const open = step(abs(at.x.sub(x)), at.y.sub(y + 0.07).mul(0.6)).mul(step(z + 0.17, at.z));
    const stripes = step(0.5, fract(at.y.mul(16))).mul(striped);
    const belt = step(abs(at.x.sub(x).mul(Math.sign(x)).sub(at.y.sub(y - 0.08).mul(0.62))), 0.028).mul(step(z + 0.17, at.z));
    hit(chest.t, lit(mix(mix(mix(cloth, second, stripes), skin.mul(0.9), open), vec3(0.012), belt), chest.n));

    for (const side of [-1, 1]) {
      const shoulder = vec3(broad.add(0.165).mul(side).add(x), tall.mul(0.5).add(y + 0.055), z + 0.17), elbow = vec3(x + side * 0.225, y - 0.17, z + (wheel ? 0.36 : 0.27));
      const upper = capsule(o, d, shoulder, elbow, 0.052);
      hit(upper.t, lit(cloth, upper.n));
      if (!wheel) continue;
      const hand = vec3(wheel[0] + side * 0.15, wheel[1] + 0.075, wheel[2] + 0.02), fore = capsule(o, d, elbow, hand, 0.034), fist = ellipsoid(o, d, hand, vec3(0.034, 0.045, 0.036));
      hit(fore.t, lit(mix(cloth, skin, step(0.45, roll(83.1))), fore.n));
      hit(fist.t, lit(skin, fist.n));
    }
  });
}

export { seatedPerson };
