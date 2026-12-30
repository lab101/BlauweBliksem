import { breakdance, LENGTH } from './breakdance.js';
import { personOf } from './people-types.js';
import { SONGS } from './street-song.js';

const names = Object.keys(SONGS), SONG = names.indexOf('block'), BEAT = SONGS.block.beat;
const AROUND = 2.75, PLACES = [-1.45, -1.1, -0.75, -0.38, 0, 0.36, 0.74, 1.1, 1.42]; // m from the dancer; rad
const DANCER = { female: false, scale: 1, girth: 0.98, hair: 0, stoop: 0, look: { top: 1, bottom: 1, topHex: 0xf2b81c, legsHex: 0x23262c, sneaker: true }, wear: ['beanie'] };
const between = (a, b) => a + Math.random() * (b - a);

// Someone breakdances on a mat, with people in a half circle around them. tools: see shop-scenes.js
function setDancer({ show, site, stand, put }) {
  show.song = SONG;
  put('danceMat', 0, 0, site.out);
  show.speaker = put('boombox', -1.35, -1.45, site.out + 0.35, { loose: 0.4 });
  if (site.open(0.95, 1.55, 0.2)) put('tipCap', 0.95, 1.5, site.out, { loose: 0.14, small: true });
  const start = Math.random() * LENGTH;
  show.dancer = stand(0, 0, site.out, { act: (one, clock) => { one.body.rig.strike(one.home.x, one.floor + 0.025, one.home.z, one.home.facing, breakdance(clock / BEAT + start)); } }, DANCER);
  for (const angle of PLACES) {
    const far = AROUND + between(-0.12, 0.35), along = Math.sin(angle) * far, out = Math.cos(angle) * far;
    if (Math.random() < 0.2 || !site.open(along, out, 0.3)) continue;
    const films = Math.random() < 0.3, type = personOf(Math.floor(Math.random() * 4000)), { x, z } = site.at(along, out);
    const wear = type.wear.filter((thing) => thing !== 'cup' && thing !== 'phone');
    stand(along, out, Math.atan2(site.x - x, site.z - z), films ? { act: film } : Math.random() < 0.75 ? { sways: true } : {}, { ...type, wear: films ? [...wear, 'phone'] : wear });
  }
}

function film({ body: { rig }, phase }, clock) {
  const y = (1.5 + Math.sin((clock + phase) * 0.6) * 0.03) * rig.s;
  rig.reach(0, 0.05, y, 0.36);
  rig.reach(1, -0.05, y, 0.36);
}

export { setDancer };
