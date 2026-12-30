// The members of the gang: who they are, what they wear and what they ride. All have the patch on their back.
// build: how broad. head: half, open, full, spike, bandana or bare. beard: none, stubble, moustache, short, full or braid
// hair: none, long, tail, plait or mohawk. arms: bare, short or long (sleeves)
const PURPLE = 0x5b2bd6, AMBER = 0xffb21a, BLACK = 0x141317, LEATHER = 0x3a2417, DENIM = 0x35506e;
const LOOKS = [
  { build: 1.12, skin: 0xd9a27c, beard: 'full', hairs: 0x8a3f16, hair: 'long', head: 'half', lid: AMBER, mark: PURPLE, vest: 0x1b1622, shirt: 0xe9e2d2, arms: 'short', legs: 0x27344c, bike: { bike: 'chopper', paint: PURPLE, stripe: AMBER } },
  { build: 1.0, skin: 0x8b5a3c, beard: 'short', hairs: 0x17120f, hair: 'none', head: 'bandana', lid: 0xa3202b, vest: LEATHER, shirt: 0x7c2430, arms: 'bare', inked: true, legs: 0x1d1d22, bike: { bike: 'bobber', paint: 0x1c1d20, stripe: 0xa3202b, matt: true } },
  { build: 1.3, skin: 0xe6b596, beard: 'braid', hairs: 0xcfcac0, hair: 'tail', head: 'half', lid: 0x23252a, mark: 0xe8e4da, vest: DENIM, shirt: 0x5a5f66, arms: 'short', legs: 0x3c3b38, bike: { bike: 'bagger', paint: 0x7a1420, stripe: 0xe8d7a8 } },
  { build: 0.86, skin: 0xc68a63, beard: 'none', hairs: 0x2a1710, hair: 'plait', head: 'open', lid: 0xd9d4c6, mark: AMBER, vest: BLACK, shirt: BLACK, arms: 'long', legs: 0x17171b, bike: { bike: 'cruiser', paint: 0x0f6d72, stripe: 0xe8e4da } },
  { build: 0.95, skin: 0x5d3a28, beard: 'stubble', hairs: 0x0f0c0b, hair: 'none', head: 'full', lid: 0x17181c, mark: AMBER, vest: 0x23232a, shirt: 0x23232a, arms: 'long', legs: 0x22304a, bike: { bike: 'bobber', paint: 0xe0701a, stripe: 0x17181c, matt: true } },
  { build: 1.18, skin: 0xe0a988, beard: 'moustache', hairs: 0xb98a4a, hair: 'long', head: 'bare', vest: LEATHER, shirt: 0xf0ece0, arms: 'bare', inked: true, legs: 0x4a5a72, bike: { bike: 'chopper', paint: 0xc9a227, stripe: 0x17181c } },
  { build: 0.84, skin: 0xe8bfa2, beard: 'none', hairs: 0xb5341f, hair: 'tail', head: 'half', lid: 0xb3123f, mark: 0xffffff, vest: BLACK, shirt: 0xc7c2b6, arms: 'bare', legs: 0x2b3f5c, bike: { bike: 'bobber', paint: 0xb3123f, stripe: 0xffffff } },
  { build: 1.04, skin: 0xb87a52, beard: 'none', hairs: 0x35c46a, hair: 'mohawk', head: 'bare', vest: DENIM, shirt: 0x17171b, arms: 'bare', inked: true, legs: 0x5c1f28, bike: { bike: 'cruiser', paint: 0x2e7d3a, stripe: 0x17181c, matt: true } },
  { build: 1.24, skin: 0x70462f, beard: 'full', hairs: 0x8d8982, hair: 'none', head: 'spike', lid: 0x4c4f55, vest: 0x1b1622, shirt: 0x6d4a1f, arms: 'long', legs: 0x201d1b, bike: { bike: 'bagger', paint: 0x1b1d22, stripe: PURPLE } },
  { build: 1.06, skin: 0xd7a17d, beard: 'short', hairs: 0x5b3a22, hair: 'none', head: 'open', lid: 0x2b57a5, mark: 0xffffff, vest: LEATHER, shirt: 0x2d5a45, arms: 'long', legs: 0x6a5a42, bike: { bike: 'cruiser', paint: 0x2b57a5, stripe: 0xffffff } },
  { build: 0.92, skin: 0xa86d47, beard: 'moustache', hairs: 0x15110f, hair: 'long', head: 'bandana', lid: PURPLE, vest: BLACK, shirt: 0xd8b13a, arms: 'short', legs: 0x34363c, bike: { bike: 'chopper', paint: 0x15161a, stripe: 0xff7a1a, matt: true } }
];

export { LOOKS };
