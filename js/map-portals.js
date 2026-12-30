import { pinToEdge } from './map-creatures.js';

const PULSE = 1300; // ms
const OPEN = { disc: '#0b2a66', ring: '#6fd0ff', bolt: '#ffffff' };
const CLOSED = { disc: 'rgba(24, 31, 44, 0.85)', ring: '#66738a', bolt: '#66738a' };

const wave = (now) => 0.5 - 0.5 * Math.cos(now / PULSE * Math.PI * 2);

function disc(ctx, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
}

// Blue light around an open portal
function glow(ctx, pulse) {
  const reach = 19 + pulse * 9;
  const light = ctx.createRadialGradient(0, 0, 7, 0, 0, reach);
  light.addColorStop(0, `rgba(70, 180, 255, ${0.75 + pulse * 0.25})`);
  light.addColorStop(0.5, `rgba(40, 140, 255, ${0.3 + pulse * 0.2})`);
  light.addColorStop(1, 'rgba(30, 120, 255, 0)');
  disc(ctx, reach, light);
}

// A ring with a bolt in it, like the portals in the street
function ring(ctx, look) {
  disc(ctx, 10, look.disc);
  ctx.strokeStyle = look.ring;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = look.bolt;
  ctx.beginPath();
  [[1.8, -6.2], [-3.8, 1], [-0.5, 1], [-1.8, 6.2], [3.8, -1.2], [0.6, -1.2]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
}

// Markers for the portals on a map: a pulsing blue glow while they are open, dim while closed
class PortalMarkers {
  constructor(state) {
    this.state = state;
  }

  get open() { return this.state.open; }

  // Changes when the markers look different, about 20 times a second while they glow
  key(now) { return this.open ? Math.floor(now / 50) : -1; }

  // nearest: keeps the portal closest to the middle on the edge of the map when it lies outside. names: writes them below
  draw(ctx, view, w, h, now, r, { nearest = false, names = false } = {}) {
    const look = this.open ? OPEN : CLOSED;
    const spots = this.state.portals.map((p) => {
      const [x, y] = view.toPoint(p.x, p.z);
      return { x, y, name: p.name };
    });
    const closest = spots.reduce((a, b) => (Math.hypot(b.x, b.y) < Math.hypot(a.x, a.y) ? b : a));
    for (const spot of spots) {
      const { x, y, angle } = pinToEdge(spot.x, spot.y, w, h, nearest ? r + 20 : r);
      if (angle !== null && !(nearest && spot === closest)) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r / 10, r / 10);
      if (this.open) glow(ctx, wave(now));
      if (angle !== null) {
        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = look.ring;
        ctx.beginPath();
        ctx.moveTo(17.5, 0);
        ctx.lineTo(9, -6.5);
        ctx.lineTo(9, 6.5);
        ctx.fill();
        ctx.restore();
      }
      ring(ctx, look);
      ctx.restore();
      if (!names) continue;
      ctx.save();
      ctx.font = '700 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)';
      ctx.strokeText(spot.name, x, y + r + 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(spot.name, x, y + r + 5);
      ctx.restore();
    }
  }
}

export { PortalMarkers };
