// Every time the player gets into a car it looks different: paint, rims, how high it stands, stickers and wear.
const FINISHES = {
  gloss: { metalness: 0.2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 },
  metallic: { metalness: 0.55, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.025 },
  satin: { metalness: 0.35, roughness: 0.62, clearcoat: 0.08, clearcoatRoughness: 0.6 }
};
const RIMS = [
  { color: 0x8f949a, roughness: 0.28, metalness: 1 }, { color: 0x16171a, roughness: 0.35, metalness: 0.6 }, { color: 0x9a6a34, roughness: 0.3, metalness: 1 },
  { color: 0xd9dce0, roughness: 0.16, metalness: 1 }, { color: 0xb98a2c, roughness: 0.26, metalness: 1 }, { color: 0x4a4e55, roughness: 0.4, metalness: 0.9 }
];
const CALIPERS = [0xd9a514, 0xb80d0d, 0x0a56d8, 0x5fbf12, 0xd8dade, 0xe0620a];

const PAINTS = {
  sports: [0xb80d0d, 0xe9b10a, 0xdfe3e8, 0x0b2f8a, 0x10161f, 0x0f6b4a, 0xd8480a, 0x7f8790, 0x4d1466, 0x0aa0b4],
  supercar: [0xe9e7e1, 0x6fb51a, 0xe05a06, 0xeebd0a, 0x0a1a3c, 0x5a636e, 0x0c0d10, 0x1b6fd0, 0x7a1238, 0x4c2a86],
  sedan: [0x1457c8, 0x741d22, 0x1f6f78, 0xd9662b, 0x6b7f5a, 0xe3c65a, 0x5b3a78, 0xf2f4f7, 0x9aa2ac, 0x1c2026, 0x363b42, 0x285086],
  suv: [0x2f4a38, 0xc7a86a, 0xb5491f, 0x2b7f86, 0xd8b21f, 0x8fb0bd, 0x56613b, 0x20385c, 0x682024, 0xf0f3f7, 0x181c22, 0x787670],
  pickup: [0x8a1f24, 0x1d4f8c, 0xe6e8ea, 0x3d5a3a, 0xc98a1c, 0x23262b, 0x6d7680, 0x7a4b2a, 0x2a7a7f, 0xb9b09a],
  van: [0xf0f3f7, 0x2f6f8f, 0xc94a2a, 0x7d8c55, 0xe0b13a, 0x39424d, 0x6a3f66, 0xaeb6bd, 0x24456e],
  minivan: [0x9aa2ac, 0x5a1f24, 0x26354f, 0x3f6b57, 0xf0f2f5, 0xb98b4a, 0x1a1d22, 0x5f7f9c, 0x8a5a3a],
  scooter: [0xd3121c, 0x0d6fc2, 0x138a55, 0xe8a40c, 0x18a2a8, 0xe0607c, 0x24272d, 0xe8590c],
  icecream: [0xff7fa8, 0x4cc9a4, 0x58b8e8, 0xffb52e, 0xb58be6],
  monster: [[0x0b5cff, 0xffd42e], [0xc9140f, 0xf2f2ee], [0x1c1e22, 0x7dff2a], [0xff6a00, 0x1a1c20], [0x5a1fa8, 0x35e0d0], [0x1f8a3a, 0xffc21a], [0xf0f0ea, 0xe0201a]]
};

const random = (n) => Math.floor(Math.random() * n);

// One of a list, never the same twice in a row
function shuffled(list, last = 0) {
  return () => {
    const next = random(list.length - 1);
    return list[last = next >= last ? next + 1 : next];
  };
}

const another = (number) => (number + 1 + random(255)) % 256;

export { FINISHES, RIMS, CALIPERS, PAINTS, shuffled, another };
