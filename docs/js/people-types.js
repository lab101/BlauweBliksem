import { prand } from './random.js';

// Who walks the streets: each kind of person with a build, clothes, things they carry and a pace of their own.
// look: overrides for personAppearance (pedestrians.js); wear: things from people-wear.js
const TOP = { tailored: 0, zip: 1, tee: 2, knit: 3 }, BOTTOM = { trousers: 0, jeans: 1, shorts: 2, bare: 3 };
const PATTERN = { plain: 0, plaid: 1, dots: 2, flowers: 3, safety: 4, block: 5, pinstripe: 6, quilt: 7 };
const GREY = [0xd8d5cf, 0xb4b0aa, 0x8f8b86, 0xe9e6e0], BRIGHT = [0xe2553d, 0x2f7fd0, 0xf0b429, 0x3fa66b, 0xe86aa0, 0x7a58c0, 0x20a5a8, 0xf4f1ea];
const COATS = [0x1f232b, 0xb58f5f, 0x5b2530, 0x3b4a3c, 0x8a8d92, 0xd8cbb4], DRESSES = [0xc8374a, 0x2b5f8f, 0xf0d9b0, 0x2f7a5f, 0x1c1c22, 0xe79a3c, 0xb7c9e6, 0x7d3f73];
const PLAIDS = [[0x9c2f2a, 0x1d1d20], [0x2f5a48, 0x15241d], [0x31507c, 0xd8d3c4], [0xc7a44a, 0x3a2a1a], [0x6d6f74, 0xe6e3dc]];
const DYED = [0x2f6fae, 0xb0356a, 0x3f8f6a, 0xd8d2c0, 0xa8341f];

function personOf(i) {
  const roll = (k) => prand(i, k, 7), pick = (list, k) => list[Math.floor(roll(k) * list.length)], female = roll(1) < 0.5, chance = (share, k) => roll(k) < share;
  const kinds = {
    office: () => ({
      look: { top: TOP.tailored, bottom: female && chance(0.45, 10) ? BOTTOM.bare : BOTTOM.trousers, skirt: female && chance(0.45, 10) ? 0.52 : 0, pattern: chance(0.3, 11) ? PATTERN.pinstripe : 0, sneaker: chance(0.2, 12) },
      wear: [chance(0.4, 13) ? 'briefcase' : chance(0.4, 14) ? 'shoulderbag' : '', chance(0.35, 15) ? 'cup' : chance(0.4, 16) ? 'phone' : '', chance(0.3, 17) ? 'glasses' : ''], speed: 1.12
    }),
    casual: () => ({ look: { top: pick([TOP.tee, TOP.zip, TOP.knit], 10), pattern: chance(0.25, 11) ? PATTERN.block : 0 }, wear: [chance(0.25, 12) ? 'cap' : '', chance(0.3, 13) ? 'phone' : '', chance(0.25, 14) ? pick(['shoulderbag', 'shopping'], 15) : '', chance(0.2, 16) ? 'glasses' : ''] }),
    creative: () => {
      const [topHex, accentHex] = pick(PLAIDS, 10);
      return { look: { top: TOP.zip, bottom: BOTTOM.jeans, topHex, accentHex, pattern: PATTERN.plaid, sneaker: true, beard: female ? 0 : 2, hairHex: chance(0.25, 11) ? pick(DYED, 12) : undefined }, wear: [chance(0.55, 13) ? 'beanie' : '', chance(0.35, 14) ? 'headphones' : '', chance(0.35, 15) ? 'cup' : '', chance(0.4, 16) ? 'glasses' : ''] };
    },
    tourist: () => ({ look: { top: TOP.tee, bottom: chance(0.6, 10) ? BOTTOM.shorts : BOTTOM.jeans, topHex: pick(BRIGHT, 11), pattern: chance(0.3, 12) ? PATTERN.flowers : 0, sneaker: true, glasses: chance(0.35, 13) ? 1 : 0 }, wear: [chance(0.6, 14) ? 'camera' : 'phone', pick(['cap', 'sunhat', 'cap', ''], 15), chance(0.6, 16) ? 'backpack' : 'shopping'], speed: 0.82, girth: 1.06 }),
    jogger: () => ({ look: { top: TOP.tee, bottom: chance(0.7, 10) ? BOTTOM.shorts : BOTTOM.trousers, topHex: pick(BRIGHT, 11), legsHex: 0x202226, pattern: PATTERN.block, sneaker: true, detail: 0 }, wear: [chance(0.6, 12) ? 'headphones' : '', female ? 'ponytail' : chance(0.35, 13) ? 'cap' : ''], speed: 2.35, girth: 0.92, jogs: true }),
    elder: () => ({ look: { top: chance(0.5, 10) ? TOP.knit : TOP.tailored, bottom: female && chance(0.5, 11) ? BOTTOM.bare : BOTTOM.trousers, skirt: female && chance(0.5, 11) ? 0.48 : 0, hairHex: pick(GREY, 12), old: true, bald: !female && chance(0.45, 13), beard: !female && chance(0.3, 14) ? 2 : 0, sneaker: false }, wear: [chance(0.5, 15) ? 'cane' : chance(0.5, 16) ? 'shopping' : '', chance(0.6, 17) ? 'glasses' : '', female && chance(0.4, 18) ? 'bun' : ''], speed: 0.62, stoop: 0.12 + roll(19) * 0.16, scale: 0.96, stride: 0.84, girth: 1.06 }),
    student: () => ({ look: { top: pick([TOP.zip, TOP.knit, TOP.tee], 10), bottom: BOTTOM.jeans, topHex: pick(BRIGHT, 11), sneaker: true, hairHex: chance(0.15, 12) ? pick(DYED, 13) : undefined }, wear: ['backpack', chance(0.45, 14) ? 'headphones' : '', chance(0.4, 15) ? 'phone' : '', chance(0.2, 16) ? 'beanie' : ''], girth: 0.94 }),
    coat: () => ({ look: { top: TOP.tailored, topHex: pick(COATS, 10), skirt: 0.5 + roll(11) * 0.14, skirtTop: true, detail: 0, sneaker: chance(0.3, 12) }, wear: ['scarf', chance(0.4, 13) ? 'shoulderbag' : '', chance(0.3, 14) ? 'cup' : '', chance(0.25, 15) ? 'beanie' : ''] }),
    quilted: () => ({ look: { top: TOP.zip, topHex: pick([...COATS, ...BRIGHT], 10), pattern: PATTERN.quilt }, wear: [chance(0.4, 11) ? 'beanie' : '', chance(0.4, 12) ? 'phone' : '', chance(0.3, 13) ? 'shopping' : ''], girth: 1.1 }),
    dress: () => ({ look: { top: TOP.tee, bottom: BOTTOM.bare, topHex: pick(DRESSES, 10), accentHex: 0xf6efe2, skirt: 0.5 + roll(11) * 0.14, skirtTop: true, detail: 0, pattern: pick([0, PATTERN.dots, PATTERN.flowers, PATTERN.flowers], 12), glasses: chance(0.3, 13) ? 1 : 0 }, wear: [chance(0.55, 14) ? 'shoulderbag' : 'shopping', pick(['sunhat', 'bun', 'ponytail', ''], 15)], female: true }),
    veiled: () => ({ look: { top: TOP.knit, bottom: BOTTOM.trousers, topHex: pick(COATS, 10), skirt: 0.46, skirtTop: true }, wear: ['headscarf', chance(0.6, 11) ? 'shoulderbag' : ''], female: true, hair: 0 }),
    builder: () => ({ look: { top: TOP.tee, bottom: BOTTOM.jeans, topHex: chance(0.5, 10) ? 0xf07818 : 0xd8e020, accentHex: 0xd9dcdc, pattern: PATTERN.safety, sneaker: false, detail: 0, glasses: 0 }, wear: ['hardhat', chance(0.4, 11) ? 'cup' : ''], girth: 1.12 }),
    parent: () => ({ look: { top: pick([TOP.zip, TOP.knit, TOP.tee], 10), bottom: BOTTOM.jeans, sneaker: true }, wear: [chance(0.5, 11) ? 'backpack' : 'shoulderbag'], speed: 0.72, child: true })
  };
  const shares = [['office', 0.15], ['casual', 0.15], ['creative', 0.09], ['tourist', 0.11], ['jogger', 0.05], ['elder', 0.11], ['student', 0.08], ['coat', 0.05], ['quilted', 0.05], ['dress', 0.06], ['veiled', 0.02], ['builder', 0.03], ['parent', 1]];
  let left = roll(2), kind = 'casual';
  for (const [name, share] of shares) { kind = name; if ((left -= share) < 0) break; }
  const type = kinds[kind](), lady = type.female ?? (kind === 'builder' ? false : female), style = roll(3), wear = type.wear.filter(Boolean);
  // Hair that is a shape of its own, under nothing else
  const covered = wear.some((w) => ['cap', 'beanie', 'sunhat', 'hardhat', 'headscarf', 'bun', 'ponytail', 'headphones'].includes(w));
  if (!covered && style < 0.12) wear.push('curls');
  else if (!covered && lady && style < 0.3) wear.push('bob');
  else if (!covered && lady && style < 0.42) wear.push(style < 0.36 ? 'bun' : 'ponytail');
  const tied = wear.some((w) => ['bun', 'ponytail', 'curls', 'bob', 'headscarf'].includes(w)), heavy = roll(5);
  return {
    kind, female: lady, wear, child: Boolean(type.child), jogs: Boolean(type.jogs),
    look: type.look,
    scale: (lady ? 0.9 : 0.965) * (type.scale ?? 1) + roll(4) * 0.125,
    girth: (0.88 + heavy * 0.2 + (heavy > 0.8 ? (heavy - 0.8) * 1.1 : 0)) * (type.girth ?? 1),
    hair: type.hair ?? (tied ? 0.12 : lady ? (style < 0.8 ? 1 : 0.4) : style > 0.93 ? 1 : style * 0.4),
    pace: type.speed ?? 1, stoop: type.stoop ?? 0, stride: (type.stride ?? 1) * (0.94 + roll(6) * 0.12), armSwing: 0.75 + roll(8) * 0.5
  };
}

// A child who walks along with a parent
function childOf(i) {
  const roll = (k) => prand(i, k, 9), female = roll(1) < 0.5;
  return {
    female, scale: 0.56 + roll(2) * 0.2, head: 1.24, girth: 0.95 + roll(3) * 0.12, hair: female ? 0.9 : 0.25,
    look: { top: roll(4) < 0.5 ? TOP.tee : TOP.zip, bottom: roll(5) < 0.4 ? BOTTOM.shorts : BOTTOM.jeans, topHex: BRIGHT[Math.floor(roll(6) * BRIGHT.length)], sneaker: true, beard: 0, glasses: 0, bald: false },
    wear: [roll(7) < 0.35 ? 'cap' : roll(7) < 0.6 ? 'backpack' : ''].filter(Boolean)
  };
}

export { personOf, childOf, TOP, BOTTOM, PATTERN };
