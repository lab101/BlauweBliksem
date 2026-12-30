import { pinToEdge } from './map-creatures.js';

const PULSE = 1600; // ms
const NEAR = 900; // m within which the closest one shows on the edge of the map

function cone(ctx) {
  ctx.fillStyle = '#e3a04f';
  ctx.beginPath();
  ctx.moveTo(-4.6, 0.6);
  ctx.lineTo(4.6, 0.6);
  ctx.lineTo(0, 9.4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const [y, r] of [[-0.8, 5], [-3.9, 3.6], [-6.4, 2.1]]) { ctx.beginPath(); ctx.arc(0, y, r, 0, Math.PI * 2); ctx.fill(); }
}

// The rare ice creams on a map
class TreatMarkers {
  constructor(spots, player) {
    this.spots = spots.filter((spot) => spot.kind === 'icecream');
    this.player = player;
  }

  // Changes when the markers have to be drawn again
  key(now) {
    const { x, z } = this.player();
    return this.spots.some((spot) => spot.away <= 0 && Math.hypot(spot.x - x, spot.z - z) < NEAR) ? Math.floor(now / 50) : -1;
  }

  draw(ctx, view, w, h, now, r) {
    const { x: px, z: pz } = this.player(), pulse = 0.5 - 0.5 * Math.cos(now / PULSE * Math.PI * 2);
    const left = this.spots.filter((spot) => spot.away <= 0), far = (spot) => Math.hypot(spot.x - px, spot.z - pz);
    const closest = left.reduce((a, b) => (!a || far(b) < far(a) ? b : a), null);
    for (const spot of left) {
      const { x, y, angle } = pinToEdge(...view.toPoint(spot.x, spot.z), w, h, r * 1.6);
      if (angle !== null && (spot !== closest || far(spot) > NEAR)) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r / 10, r / 10);
      ctx.globalAlpha = 0.45 - pulse * 0.3;
      ctx.fillStyle = '#ff5d92';
      ctx.beginPath();
      ctx.arc(0, 0, 13 + pulse * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      cone(ctx);
      ctx.restore();
    }
  }
}

export { TreatMarkers };
