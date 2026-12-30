// Street objects that can break, registered while the city is built (breakables.js).
// { kind, x, y, z, r | hx & hz, height, bodies: [{ matrices, a, b, r }], loose: [matrices], lights: [light sites] }
// Each body falls as one piece, `a` and `b` being its two ends; loose matrices just disappear.
const breakableSites = [];

function addBreakable(site) {
  breakableSites.push(site);
}

export { breakableSites, addBreakable };
