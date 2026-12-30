import * as THREE from 'three/webgpu';
import { SHOP_KINDS, SWATCHES } from './shop-kinds.js';

let palette;

// The colours of every kind: a row each, SWATCHES across
function shopPalette() {
  if (palette) return palette;
  const data = new Uint8Array(SHOP_KINDS.length * SWATCHES.length * 4);
  SHOP_KINDS.forEach((kind, row) => SWATCHES.forEach((key, i) => {
    data.set([kind[key] >> 16, (kind[key] >> 8) & 255, kind[key] & 255, 255], (row * SWATCHES.length + i) * 4);
  }));
  palette = new THREE.DataTexture(data, SWATCHES.length, SHOP_KINDS.length);
  palette.colorSpace = THREE.SRGBColorSpace;
  palette.needsUpdate = true;
  return palette;
}

export { shopPalette };
