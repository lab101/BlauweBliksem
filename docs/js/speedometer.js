import { GaugePainter } from './gauge-painter.js';
import { GAUGES, MODES } from './gauge-styles.js';

const GEAR_TOPS = [39, 71, 106, 145, 190, 260]; // km/h at the red line
const IDLE = 900;
const RED_LINE = 7600;

// Automatic gearbox: shifts up at the red line, and back down well below that
class Gearbox {
  constructor() {
    this.gear = 0;
    this.rpm = IDLE;
  }

  update(dt, kmh) {
    while (this.gear < GEAR_TOPS.length - 1 && kmh > GEAR_TOPS[this.gear] * 0.97) this.gear++;
    while (this.gear > 0 && kmh < GEAR_TOPS[this.gear - 1] * 0.72) this.gear--;
    const target = Math.max(IDLE, RED_LINE * kmh / GEAR_TOPS[this.gear]);
    this.rpm += (target - this.rpm) * (1 - Math.exp(-dt * 14));
    return this.rpm;
  }
}

// The dial of the vehicle one is in. `onDraw` gets what it shows, after every change of the canvas
function createSpeedometer(canvas, onDraw) {
  const painter = new GaugePainter(canvas), gearbox = new Gearbox();
  let shown = 0;
  return {
    canvas,
    update(dt, mode, { speed, kind, nitroDrive }) {
      const kmh = Math.abs(speed) * 3.6, car = mode === 'car';
      painter.use(car ? GAUGES[kind] ?? GAUGES.sedan : MODES[mode] ?? MODES.person, car ? Math.round((nitroDrive?.speed ?? 0) * 3.6) : 0);
      shown += (kmh - shown) * (1 - Math.exp(-dt * 12));
      const rpm = gearbox.update(dt, kmh), gear = speed < -0.3 ? 'R' : kmh < 0.5 ? 'N' : String(gearbox.gear + 1);
      const values = { shown, kmh, rpm, gear };
      if (painter.show(values)) onDraw?.(values);
    }
  };
}

export { createSpeedometer, Gearbox };
