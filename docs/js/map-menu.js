import { MAPS } from './maps.js';

const element = (tag, className, ...children) => {
  const made = document.createElement(tag);
  made.className = className;
  made.append(...children);
  return made;
};

// The worlds side by side over the whole screen. At the start one has to be chosen; during a game it opens over it, with the
// way back into the game first. extra: more buttons for that, [name, function]
class MapMenu {
  constructor({ input, current = null, extra = [], onChoose, onOpen, onClose }) {
    Object.assign(this, { input, current, onChoose, onOpen, onClose, open: false, focus: 0, frame: 0 });
    this.worlds = MAPS.map(({ id, name, picture }) => {
      const image = element('img', 'world-picture');
      Object.assign(image, { src: picture, alt: '', draggable: false });
      const world = element('button', 'world', image, element('span', 'world-name', name));
      return { element: world, act: () => (id === current ? this.close() : this.choose(id, world)) };
    });
    const buttons = current ? [['Continue', () => this.close()], ...extra.map(([name, act]) => [name, () => { this.close(); act(); }])] : [];
    this.actions = buttons.map(([name, act]) => ({ element: element('button', 'world-action', name), act }));
    this.items = [...this.actions, ...this.worlds];
    this.items.forEach((item, i) => {
      item.element.type = 'button';
      item.element.addEventListener('pointermove', () => this.point(i));
      item.element.addEventListener('focus', () => this.point(i));
      item.element.addEventListener('click', item.act);
    });
    this.root = element('section', 'map-menu', element('div', 'worlds', ...this.worlds.map((w) => w.element)));
    if (current) this.root.append(element('div', 'world-actions', ...this.actions.map((a) => a.element)));
    this.root.setAttribute('aria-label', 'Choose a world');
    this.root.inert = true;
    document.body.append(this.root);
    this.key = this.key.bind(this);
    this.tick = this.tick.bind(this);
  }

  show() {
    if (this.open) return;
    this.open = true;
    this.root.inert = false;
    this.root.classList.add('is-shown');
    this.input.reset();
    this.point(this.current ? 0 : MAPS.findIndex(({ id }) => id === this.last));
    window.addEventListener('keydown', this.key, true);
    this.time = performance.now();
    this.frame = requestAnimationFrame(this.tick);
    this.onOpen?.();
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.root.inert = true;
    this.root.classList.remove('is-shown');
    window.removeEventListener('keydown', this.key, true);
    cancelAnimationFrame(this.frame);
    this.onClose?.();
  }

  toggle() {
    if (this.open) this.close();
    else this.show();
  }

  get last() {
    try { return localStorage.getItem('bliksem-world') ?? MAPS[0].id; } catch { return MAPS[0].id; }
  }

  choose(id, world) {
    if (this.chosen) return;
    this.chosen = true;
    try { localStorage.setItem('bliksem-world', id); } catch { /* Storage is optional. */ }
    world.classList.add('is-chosen');
    this.root.classList.add('is-leaving');
    setTimeout(() => this.onChoose(id), 320);
  }

  point(i) {
    this.focus = Math.max(0, Math.min(this.items.length - 1, i));
    this.items.forEach(({ element: e }, k) => e.classList.toggle('is-focused', k === this.focus));
  }

  step(by) { this.point((this.focus + by + this.items.length) % this.items.length); }

  key(event) {
    const steps = { ArrowLeft: -1, ArrowUp: -1, KeyA: -1, ArrowRight: 1, ArrowDown: 1, KeyD: 1, Tab: event.shiftKey ? -1 : 1 };
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code in steps) this.step(steps[event.code]);
    else if (['Enter', 'NumpadEnter', 'Space'].includes(event.code)) { if (!event.repeat) this.items[this.focus].act(); }
    else if (['Escape', 'KeyP'].includes(event.code) && this.current) this.close();
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  tick(now) {
    if (!this.open) return;
    const { step, choose, back } = this.input.update(Math.min(0.1, (now - this.time) / 1000));
    this.time = now;
    if (step) this.step(step);
    if (choose) this.items[this.focus].act();
    else if (back && this.current) this.close();
    if (this.open) this.frame = requestAnimationFrame(this.tick);
  }
}

export { MapMenu };
