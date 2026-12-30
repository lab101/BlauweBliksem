import { pinToEdge } from './map-creatures.js';

const FLASH = 260; // ms

// Police cars on a map: dots that flash red and blue
class PoliceMarkers {
  constructor(cars) { this.cars = cars; }

  // Changes when the markers have to be drawn again
  key(now) {
    return this.cars.length ? `${Math.floor(now / 33)}` : '';
  }

  draw(ctx, view, w, h, now, r = 5) {
    this.cars.forEach((car, i) => {
      const { x, y, angle } = pinToEdge(...view.toPoint(car.x, car.z), w, h, r + 5);
      if (angle !== null && Math.hypot(x, y) > 0 && car.far > 260) return;
      const red = (Math.floor(now / FLASH) + i) % 2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, r + 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = red ? '#ff2b3d' : '#1f6bff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

export { PoliceMarkers };
