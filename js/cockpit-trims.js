import { SKIN } from './cockpit-skins.js';

const { plastic, leather, fabric, carbon, wood, brushed } = SKIN;

// How the inside of each vehicle is finished. dash: what covers the dashboard; strip: the band along it, [skin, colour, gloss];
// seat: its shape and its sides, middle, thread, piping; gear: what the console has; rear: what is behind the front seats
const TRIMS = {
  sports: {
    dash: leather, thread: 0xd22a2a, strip: [carbon, 0x4a4d52, 0.62], roof: 0x1c1d20, mat: 0x131417, edge: 0xb3121d, stack: 'sport', gear: 'stick', rear: 'wall', perforated: true,
    seat: { shape: 'bucket', hex: 0x17181b, inner: 0x7d1018, skin: fabric, shell: 0x111215, piping: 0xb3121d, places: 1 }
  },
  supercar: {
    dash: leather, thread: 0xffb300, strip: [carbon, 0x565a60, 0.66], roof: 0x141518, mat: 0x0f1012, edge: 0xffb300, stack: 'none', gear: 'keys', rear: 'wall',
    seat: { shape: 'bucket', hex: 0x15161a, inner: 0x2a2c31, skin: fabric, shell: 0x0d0e10, piping: 0xffb300, places: 1 }
  },
  taxi: {
    dash: plastic, thread: 0x4a4745, strip: [plastic, 0x3b3938, 0.42], roof: 0x9a958b, mat: 0x1d1d1e, edge: 0x2a2a2b, stack: 'modern', gear: 'selector', rear: 'seats', partition: true,
    seat: { shape: 'comfort', hex: 0x232222, inner: 0x3a3836, skin: leather, shell: 0x1a1a1a, thread: 0x77736c, places: 3 }
  },
  monster: {
    dash: plastic, thread: 0xf0b400, strip: [brushed, 0xa9b0b6, 0.8], roof: 0x23262a, mat: 0x15171a, edge: 0xf0b400, stack: 'none', gear: 'stick', rear: 'wall', crank: true,
    seat: { shape: 'bucket', hex: 0x17191c, inner: 0x1b3f9a, skin: fabric, shell: 0x111316, piping: 0xf0b400, places: 1 }
  },
  police: {
    dash: plastic, thread: 0x3a4048, strip: [plastic, 0x22262b, 0.5], roof: 0x8d9298, mat: 0x121315, edge: 0x1d2024, stack: 'modern', gear: 'none', rear: 'seats', partition: true,
    seat: { shape: 'comfort', hex: 0x15171b, inner: 0x20242b, skin: fabric, shell: 0x101215, thread: 0x4c545e, places: 3 }
  },
  suv: {
    dash: plastic, thread: 0xb9a77a, strip: [brushed, 0x7b8172, 0.62], roof: 0x8a8876, mat: 0x1b1d18, edge: 0x4a4f3f, stack: 'none', gear: 'stick', rear: 'seats', long: true, crank: true,
    seat: { shape: 'comfort', hex: 0x4b4431, inner: 0x6d6348, skin: fabric, shell: 0x20231c, thread: 0xcbb98a, places: 3 }
  },
  bus: {
    dash: plastic, thread: 0x59626b, strip: [plastic, 0x4a5158, 0.45], roof: 0xaeb4b9, mat: 0x202327, edge: 0x59626b, stack: 'none', gear: 'none', rear: 'bus',
    seat: { shape: 'comfort', hex: 0x24292f, inner: 0x2b4a80, skin: fabric, shell: 0x1b1e22, thread: 0x6d7880, places: 1 }
  },
  pickup: {
    dash: leather, thread: 0xe8dcc0, strip: [wood, 0x9a5c30, 0.72], roof: 0xb9a98a, mat: 0x2b1c14, edge: 0x6b4229, stack: 'none', gear: 'none', rear: 'wall', crank: true,
    seat: { shape: 'round', hex: 0x6b3d24, inner: 0xc9b490, skin: fabric, shell: 0x2e2019, piping: 0xe8dcc0, thread: 0xe8dcc0, places: 1, bench: true }
  },
  van: {
    dash: plastic, thread: 0x5d636a, strip: [plastic, 0x363a40, 0.4], roof: 0x9da1a5, mat: 0x1c1e21, edge: 0x34383d, stack: 'modern', gear: 'dash', rear: 'bulkhead',
    seat: { shape: 'plain', hex: 0x2c3036, inner: 0x46505c, skin: fabric, shell: 0x202327, thread: 0x7a838d, places: 1 }
  },
  minivan: {
    dash: plastic, thread: 0x9b968c, strip: [wood, 0x8a6a48, 0.62], roof: 0xb9b4a9, mat: 0x4a4640, edge: 0x6d6a64, stack: 'modern', gear: 'dash', rear: 'seats', long: true,
    seat: { shape: 'comfort', hex: 0x6f6a61, inner: 0x8b857a, skin: fabric, shell: 0x55514b, thread: 0xbdb6a8, places: 3 }
  },
  sedan: {
    dash: leather, thread: 0xb98a5a, strip: [wood, 0x9c5f34, 0.78], roof: 0xa39c90, mat: 0x14161b, edge: 0x7a4a28, stack: 'modern', gear: 'selector', rear: 'seats',
    seat: { shape: 'comfort', hex: 0x6a3f22, inner: 0x7b4b2a, skin: leather, shell: 0x171a20, thread: 0xe0c09a, places: 3 }
  },
  icecream: {
    dash: plastic, thread: 0xffffff, strip: [brushed, 0xdfe5ea, 0.86], roof: 0xfff0e4, mat: 0x7fc4b4, edge: 0x8fd9c8, stack: 'none', gear: 'none', rear: 'bulkhead', crank: true,
    seat: { shape: 'round', hex: 0xf2f2ee, inner: 0xff8fc0, skin: leather, shell: 0xf7a9c6, piping: 0x8fd9c8, thread: 0xffffff, places: 1 }
  }
};

export { TRIMS };
