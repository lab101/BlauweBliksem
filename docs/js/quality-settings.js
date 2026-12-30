const SAVED = 'nyc-quality';
const LEVELS = ['low', 'medium', 'high', 'ultra'];
const LEVEL_NAMES = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Very high' };
const ITEMS = { resolution: 'Resolution', shadows: 'Shadows', lights: 'Lights', reflections: 'Reflections', shading: 'Glow and shading', bounce: 'Coloured light', buildings: 'Buildings', grass: 'Grass', people: 'People' };

const preset = (level) => Object.fromEntries(Object.keys(ITEMS).map((item) => [item, level]));

// How good the picture looks: one level for everything, or a level for each item
class QualitySettings {
  constructor(storage, onChange) {
    this.storage = storage;
    this.onChange = onChange;
    this.levels = preset('high');
    try {
      const saved = JSON.parse(storage.getItem(SAVED));
      for (const item of Object.keys(ITEMS)) if (LEVELS.includes(saved?.[item])) this.levels[item] = saved[item];
    } catch { /* Starts at high. */ }
  }

  // The level everything is at, or null for a mix
  get all() {
    const level = this.levels.resolution, whole = preset(level);
    return Object.keys(whole).every((item) => this.levels[item] === whole[item]) ? level : null;
  }

  setAll(level) {
    this.change(preset(level));
  }

  next(item) {
    this.change({ [item]: LEVELS[(LEVELS.indexOf(this.levels[item]) + 1) % LEVELS.length] });
  }

  change(levels) {
    Object.assign(this.levels, levels);
    try { this.storage.setItem(SAVED, JSON.stringify(this.levels)); } catch { /* Storage is optional. */ }
    this.onChange?.(this.levels);
  }
}

export { QualitySettings, LEVELS, LEVEL_NAMES, ITEMS };
