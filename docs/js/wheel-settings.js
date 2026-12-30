import { cleanBindings } from './wheel-buttons.js';

const STORAGE_KEY = 'slop-newyork-wheel';

const WHEEL_OPTIONS = {
  sensitivity: { label: 'Sensitivity', min: 1, max: 8, step: 0.1, value: 3.5, format: (v) => `${v.toFixed(1)}×` },
  sharpness: { label: 'Turn sharpness', min: 1, max: 2, step: 0.05, value: 1.5, format: (v) => `${v.toFixed(2)}×` },
  softness: { label: 'Softer around centre', min: 0, max: 100, step: 5, value: 0, format: (v) => `${v}%` },
  smoothing: { label: 'Smoothing', min: 0, max: 100, step: 5, value: 0, format: (v) => `${v}%` }
};

function clean(key, value) {
  const { min, max } = WHEEL_OPTIONS[key];
  const number = typeof value === 'string' && value.trim() ? Number(value) : value;
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : WHEEL_OPTIONS[key].value;
}

class WheelSettings {
  constructor() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch {}
    this.values = {};
    for (const key of Object.keys(WHEEL_OPTIONS)) this.values[key] = clean(key, saved?.[key]);
    this.bindings = cleanBindings(saved?.bindings);
    this.gasPedal = [0, 2].includes(saved?.gasPedal) ? saved.gasPedal : null;
  }

  set(key, value) {
    this.values[key] = clean(key, value);
    this.save();
  }

  setGasPedal(index) {
    this.gasPedal = index;
    this.save();
  }

  // An input does one thing: its previous action takes over the button this action had.
  bind(action, input) {
    const other = Object.keys(this.bindings).find((name) => this.bindings[name] === input);
    if (other) this.bindings[other] = this.bindings[action];
    this.bindings[action] = input;
    this.save();
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...this.values, gasPedal: this.gasPedal, bindings: this.bindings }));
    } catch {}
  }

  reset() {
    for (const key of Object.keys(WHEEL_OPTIONS)) this.values[key] = WHEEL_OPTIONS[key].value;
    this.bindings = cleanBindings(null);
    this.save();
  }
}

export { WHEEL_OPTIONS, WheelSettings };
