const POP = 450; // ms its marker takes to appear
const PULSE = 1600;
const STILL = 0.2; // m a creature may move before the map is drawn again

// Where a marker goes on a map of w by h around (0, 0): in place, or on the edge with the angle it points in
function pinToEdge(x, y, w, h, margin) {
  const limitX = w / 2 - margin, limitY = h / 2 - margin;
  const over = Math.max(Math.abs(x) / limitX, Math.abs(y) / limitY);
  return over <= 1 ? { x, y, angle: null } : { x: x / over, y: y / over, angle: Math.atan2(y, x) };
}

function ellipse(ctx, x, y, rx, ry, turn, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
}

function shape(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

// Heads drawn in a disc of radius 10
const FACES = {
  rabbit: {
    color: '#2f7bff',
    draw(ctx) {
      for (const side of [-1, 1]) {
        ellipse(ctx, side * 2.7, -4, 1.7, 4.6, side * 0.16, '#ffffff');
        ellipse(ctx, side * 2.7, -3.8, 0.7, 3, side * 0.16, '#ff9cc4');
      }
      ellipse(ctx, 0, 2.6, 5.2, 4.5, 0, '#ffffff');
      for (const side of [-1, 1]) ellipse(ctx, side * 2, 1.8, 0.85, 1.1, 0, '#101828');
      ellipse(ctx, 0, 4, 0.9, 0.65, 0, '#ff6fa8');
    }
  },
  'chicken-flamingo': {
    color: '#ff4f9a',
    draw(ctx) {
      for (const [x, y] of [[-2.6, -5], [-0.4, -6.2], [1.8, -5.2]]) ellipse(ctx, x, y, 1.6, 1.9, 0, '#e3262e');
      ellipse(ctx, -0.8, 0, 4.9, 4.9, 0, '#ffffff');
      shape(ctx, [[3, -2], [8, 0.8], [6.4, 4.6], [2.6, 2.4]], '#ffc531');
      shape(ctx, [[7.4, 1.4], [8, 0.8], [6.4, 4.6], [5.4, 3.9]], '#101828');
      ellipse(ctx, 0.6, -1.2, 1, 1.2, 0, '#101828');
    }
  }
};

// Markers for the creatures on a map
class CreatureMarkers {
  constructor(creatures) {
    this.creatures = creatures;
    this.since = new Map();
  }

  // Changes when the markers have to be drawn again
  key(now) {
    let key = '';
    for (const creature of this.creatures) {
      const at = creature.position;
      if (!at) this.since.delete(creature);
      else {
        if (!this.since.has(creature)) this.since.set(creature, now);
        key += `${Math.round(at.x / STILL)},${Math.round(at.z / STILL)},${Math.floor(now / 33)};`;
      }
    }
    return key;
  }

  draw(ctx, view, w, h, now, r = 9) {
    this.key(now);
    for (const creature of this.creatures) {
      const at = creature.position, face = FACES[creature.kind.id];
      if (!at || !face) continue;
      const { x, y, angle } = pinToEdge(...view.toPoint(at.x, at.z), w, h, r + 8);
      const age = Math.min(1, (now - this.since.get(creature)) / POP);
      const pulse = (now % PULSE) / PULSE;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r / 10, r / 10);
      ctx.scale(age * (1.7 - 0.7 * age), age * (1.7 - 0.7 * age));
      if (angle === null) {
        ctx.globalAlpha = 0.5 * (1 - pulse);
        ellipse(ctx, 0, 0, 10 + pulse * 12, 10 + pulse * 12, 0, face.color);
        ctx.globalAlpha = 1;
      } else {
        ctx.save();
        ctx.rotate(angle);
        shape(ctx, [[17.5, 0], [9, -6.5], [9, 6.5]], '#ffffff');
        ctx.restore();
      }
      ellipse(ctx, 0, 0, 11.6, 11.6, 0, '#ffffff');
      ellipse(ctx, 0, 0, 10, 10, 0, face.color);
      face.draw(ctx);
      ctx.restore();
    }
  }
}

export { CreatureMarkers, pinToEdge };
