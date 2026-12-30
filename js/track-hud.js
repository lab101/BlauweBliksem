import { deltaText, timeText } from './track-laps.js';

const SVG = 'http://www.w3.org/2000/svg';
const node = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const shape = (tag, attributes) => {
  const made = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value);
  return made;
};

// Lap times at the top, the shape of the circuit in the corner, and big words in the middle
class TrackHud {
  constructor(path) {
    this.time = node('b', 'lap-time');
    this.lap = node('span', 'lap-count');
    this.best = node('span', 'lap-best');
    this.delta = node('span', 'lap-delta');
    const row = node('div', 'lap-row');
    row.append(this.lap, this.best);
    const card = node('section', 'hud panel lap-card');
    card.setAttribute('aria-label', 'Lap times');
    card.append(this.time, row, this.delta);
    this.count = node('div', 'track-count');
    this.warning = node('div', 'track-warning', 'Wrong way');
    document.body.append(card, this.map(path), this.count, this.warning);
    this.shown = {};
  }

  map({ points }) {
    const xs = points.map((p) => p.x), zs = points.map((p) => p.z), edge = 50, x0 = Math.min(...xs) - edge, z0 = Math.min(...zs) - edge, w = Math.max(...xs) + edge - x0, h = Math.max(...zs) + edge - z0;
    const line = `M${points.filter((_, i) => i % 6 === 0).map((p) => `${p.x.toFixed(0)} ${p.z.toFixed(0)}`).join('L')}Z`, [a] = points;
    const map = shape('svg', { class: 'hud track-map', viewBox: `${x0} ${z0} ${w} ${h}`, 'aria-hidden': 'true' });
    this.dot = shape('g', { class: 'track-dot' });
    this.dot.append(shape('path', { d: 'M0 44 28 -30 0 -14 -28 -30Z' }));
    map.append(shape('path', { class: 'track-edge', d: line }), shape('path', { class: 'track-line', d: line }), shape('path', { class: 'track-start', d: `M${a.x} ${a.z - 36}V${a.z + 36}` }), this.dot);
    return map;
  }

  set(element, key, text) {
    if (this.shown[key] === text) return;
    this.shown[key] = text;
    element.textContent = text;
  }

  update(laps, { position, heading }) {
    this.set(this.time, 'time', timeText(laps.running ? laps.time : 0));
    this.set(this.lap, 'lap', `Lap ${laps.lap}`);
    this.set(this.best, 'best', `Best ${timeText(laps.best?.time ?? null)}`);
    this.dot.setAttribute('transform', `translate(${position.x.toFixed(1)} ${position.z.toFixed(1)}) rotate(${(-heading * 180 / Math.PI).toFixed(1)})`);
    this.warning.classList.toggle('is-shown', laps.wrongWay);
  }

  // How much faster or slower than the best lap
  showDelta(delta) {
    if (delta === null) return;
    this.delta.textContent = deltaText(delta);
    this.delta.dataset.kind = delta < 0 ? 'faster' : 'slower';
    this.fade?.cancel();
    this.fade = this.delta.animate([{ opacity: 0, transform: 'translate(-50%, -6px)' }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.06 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.9 }, { opacity: 0, transform: 'translate(-50%, 0)' }], { duration: 3400, easing: 'ease-out' });
  }

  showCount(n) {
    this.count.textContent = n || 'GO';
    this.count.dataset.kind = n ? 'wait' : 'go';
    this.pop?.cancel();
    this.pop = this.count.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(1.9)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.22 }, { opacity: 1, transform: 'translate(-50%, -50%) scale(0.96)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%, -50%) scale(0.8)' }], { duration: n ? 950 : 1200, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
  }
}

export { TrackHud };
