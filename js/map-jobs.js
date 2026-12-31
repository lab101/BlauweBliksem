import { pinToEdge } from './map-creatures.js';

const PULSE = 1100; // ms
const INK = '#10141c';

const circle = (ctx, x, y, r, fill) => {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

function shape(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function lines(ctx, paths, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const path of paths) path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

// Pictures drawn in a disc of radius 10
const ICONS = {
  // Someone with an arm in the air
  customer: {
    color: '#ffc81f',
    draw(ctx) {
      circle(ctx, -0.6, -3.6, 2.4, INK);
      lines(ctx, [[[-0.6, 0.6], [-0.6, 3]], [[-0.6, 3], [-2.6, 7]], [[-0.6, 3], [1.4, 7]], [[-0.6, 0.8], [-4.2, 3]], [[-0.6, 0.8], [3.2, -1.2], [4.6, -6]]], 2.3, INK);
    }
  },
  // A child holding up an ice cream
  kid: {
    color: '#ff6fa8',
    draw(ctx) {
      circle(ctx, -2.4, -2.2, 2.7, INK);
      lines(ctx, [[[-2.4, 1.4], [-2.4, 3.6]], [[-2.4, 3.6], [-4, 7]], [[-2.4, 3.6], [-0.8, 7]], [[-2.4, 1.6], [-5.6, 3.4]], [[-2.4, 1.6], [2.2, 1.8], [3.7, 0.2]]], 2.1, INK);
      shape(ctx, [[1.4, -2.8], [6, -2.8], [3.7, 2.4]], '#ffc873');
      for (const [y, r] of [[-3.6, 2.7], [-5.6, 1.9], [-7.2, 1.1]]) circle(ctx, 3.7, y, r, '#ffffff');
    }
  },
  bus: {
    color: '#2478e0',
    draw(ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-5.6, -6.6, 11.2, 11.8, 2);
      ctx.fill();
      ctx.fillRect(-4.8, 4, 2.6, 3.2);
      ctx.fillRect(2.2, 4, 2.6, 3.2);
      ctx.fillStyle = INK;
      ctx.fillRect(-4.2, -4.6, 8.4, 5);
      circle(ctx, -3.2, 3, 1.1, INK);
      circle(ctx, 3.2, 3, 1.1, INK);
    }
  },
  store: {
    color: '#e3262c',
    draw(ctx) {
      shape(ctx, [[0, 7.6], [-6, -3.6], [6, -3.6]], '#ffc23a');
      lines(ctx, [[[-5.8, -4.4], [5.8, -4.4]]], 3, '#a85f22');
      circle(ctx, -2.2, -0.8, 1.45, '#c9261f');
      circle(ctx, 2, -0.2, 1.45, '#c9261f');
      circle(ctx, 0, 3.4, 1.2, '#c9261f');
    }
  },
  // A spanner
  garage: {
    color: '#7c4dff',
    draw(ctx) {
      lines(ctx, [[[-5, 5.4], [2.4, -2]]], 3.4, '#ffffff');
      circle(ctx, 3.4, -3, 4, '#ffffff');
      shape(ctx, [[3.2, -2.8], [5.4, -9], [9.4, -5]], '#7c4dff');
    }
  },
  // A truck on big wheels
  arena: {
    color: '#ff6a13',
    draw(ctx) {
      shape(ctx, [[-7, -0.6], [-7, -3.4], [-2.4, -3.4], [-1.4, -6.4], [2.8, -6.4], [4.2, -3.2], [7.2, -2.6], [7.2, -0.6]], '#ffffff');
      shape(ctx, [[-0.9, -3.4], [-0.3, -5.2], [2.1, -5.2], [2.9, -3.4]], INK);
      for (const x of [-4.2, 4.2]) {
        circle(ctx, x, 2.6, 3.9, INK);
        circle(ctx, x, 2.6, 1.6, '#ffffff');
      }
    }
  },
  // The flag of a finish line
  target: {
    color: '#1fbf5c',
    draw(ctx) {
      lines(ctx, [[[-4, -6.4], [-4, 7]]], 2.2, '#ffffff');
      for (let i = 0; i < 12; i++) {
        const x = i % 4, y = Math.floor(i / 4);
        ctx.fillStyle = (x + y) % 2 ? INK : '#ffffff';
        ctx.fillRect(-3 + x * 2.4, -6.8 + y * 2.4, 2.45, 2.45);
      }
    }
  }
};

const label = (metres) => (metres < 1000 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(1)} km`);

function caption(ctx, text, x, y, size) {
  ctx.font = `800 ${size}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(8, 12, 20, 0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y);
}

const CLOSEST = 1.15; // px per metre on the small map
const IN_VIEW = 0.75; // the goal stays this far out from the middle while the map zooms in

// Markers for taxi customers, children who want ice cream, bus stops, pizza stores, garages, the arena and drop-offs. list() gives { icon, x, z, name, goal }: a goal is where the
// player has to go, which pulses and stays on the edge of the map when it lies outside. roams(): the player goes wherever they like, without a route.
class JobMarkers {
  constructor(list, player, roams = () => false) {
    this.list = list;
    this.player = player;
    this.roams = roams;
  }

  // The nearest place the player has to go to
  goal() {
    const { x, z } = this.player();
    const far = (m) => Math.hypot(m.x - x, m.z - z);
    return this.list().filter((m) => m.goal).sort((a, b) => far(a) - far(b))[0] ?? null;
  }

  // Scale of the small map: closer in as the player gets near the goal, which stays in view
  zoom(scale, radius) {
    const goal = this.goal();
    if (!goal) return scale;
    const { x, z } = this.player();
    return Math.max(scale, Math.min(CLOSEST, radius * IN_VIEW / Math.max(1, Math.hypot(goal.x - x, goal.z - z))));
  }

  // Changes when the markers have to be drawn again
  key(now) {
    const list = this.list();
    return list.length ? `${Math.floor(now / 40)}${list.map((m) => `${m.icon}${m.x | 0},${m.z | 0}`).join()}` : '';
  }

  draw(ctx, view, w, h, now, r, { names = false } = {}) {
    const wave = (now % PULSE) / PULSE, { x: px, z: pz } = this.player();
    for (const mark of this.list().sort((a, b) => (a.goal ? 1 : 0) - (b.goal ? 1 : 0))) {
      const { x, y, angle } = pinToEdge(...view.toPoint(mark.x, mark.z), w, h, r * 1.75);
      if (angle !== null && !mark.goal) continue;
      const icon = ICONS[mark.icon];
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r / 10, r / 10);
      if (mark.goal) {
        ctx.globalAlpha = 0.65 * (1 - wave);
        circle(ctx, 0, 0, 10 + wave * 14, icon.color);
        ctx.globalAlpha = 1;
      }
      if (angle !== null) {
        ctx.save();
        ctx.rotate(angle);
        shape(ctx, [[18.5, 0], [8.5, -7.5], [8.5, 7.5]], '#ffffff');
        ctx.restore();
      }
      circle(ctx, 0, 0, 12, '#ffffff');
      circle(ctx, 0, 0, 10.2, icon.color);
      icon.draw(ctx);
      ctx.restore();
      // Below the marker, or above it along the bottom
      const under = y + r * 1.2 + 9 < h / 2 - 4 ? 1 : -1;
      if (names && mark.name) caption(ctx, mark.name, x, y + under * (r * 1.2 + 9), 13);
      else if (!names && mark.goal) caption(ctx, label(Math.hypot(mark.x - px, mark.z - pz)), x, y + under * (r * 1.2 + 7), 11);
    }
  }
}

export { JobMarkers };
