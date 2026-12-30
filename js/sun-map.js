// The shadows of all that stands still, as the sun sees the city: how far away the first thing it meets is, for every
// spot of the island. Made by tools/bake.mjs (bake-sun-map.js), used beyond the sharp live shadows around the camera.
const SUN_MAP = {
  width: 8192, height: 2048, layers: 4, // texels; the layers lie next to each other
  across: [-7200, 6500], up: [-225, 389], // m from corner to corner, across the sunlight and up
  depth: [-2600, 2200], // m towards the sun, where the depth is 0 and 1
  bias: 0.28 // m
};
const sunMapFile = (layer) => `shadow-${layer}.bin`;

// What a file holds: every texel less what its neighbours led to expect, low bytes first and then the high ones, which
// makes flat walls and roofs all zeros
function squeeze(texels, width) {
  const n = texels.length, bytes = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = i % width, left = x ? texels[i - 1] : 0, above = i >= width ? texels[i - width] : 0, corner = x && i >= width ? texels[i - width - 1] : 0;
    const rest = texels[i] - left - above + corner;
    bytes[i] = rest;
    bytes[n + i] = rest >> 8;
  }
  return bytes;
}

function unsqueeze(bytes, width) {
  const n = bytes.length / 2, texels = new Uint16Array(n);
  for (let row = 0; row < n; row += width) {
    let left = 0, corner = 0;
    for (let i = row; i < row + width; i++) {
      const above = row ? texels[i - width] : 0;
      texels[i] = (bytes[i] | bytes[n + i] << 8) + left + above - corner;
      left = texels[i];
      corner = above;
    }
  }
  return texels;
}

export { SUN_MAP, squeeze, sunMapFile, unsqueeze };
