import { MAPS } from './maps.js';

const element = (tag, className, ...children) => {
  const made = document.createElement(tag);
  made.className = className;
  made.append(...children);
  return made;
};

const LOGO = '<svg class="intro-logo" aria-hidden="true"><use href="#logo"/></svg>';

// One world over the whole screen, the others as small cards next to its button. At the start that is New York; during a game
// it is the world being played, with the way back into the game first. extra: more buttons for that, [name, function]
class MapMenu {
  constructor({ input, current = null, extra = [], onChoose, onOpen, onClose }) {
    Object.assign(this, { input, current, onChoose, onOpen, onClose, open: false, focus: 0, frame: 0 });
    const main = MAPS.find(({ id }) => id === current) ?? MAPS[0];
    this.pictures = new Map(MAPS.map(({ id, picture }) => [id, Object.assign(element('img', 'intro-picture'), { src: picture, alt: '', draggable: false })]));
    this.pictures.get(main.id).classList.add('is-main');

    const button = (name, act, className = '') => ({ element: element('button', `intro-button ${className}`, name), act });
    const start = current ? button('Continue', () => this.close(), 'is-first') : button('Play', () => this.choose(main.id), 'is-first');
    const more = extra.map(([name, act]) => button(name, () => { this.close(); act(); }));
    const others = MAPS.filter((map) => map !== main).map(({ id, name, picture }) => {
      const image = Object.assign(element('img', 'intro-card-picture'), { src: picture, alt: '', draggable: false });
      return { element: element('button', 'intro-card', image, element('span', 'intro-card-name', name)), act: () => this.choose(id) };
    });
    this.items = [start, ...more, ...others];
    this.items.forEach((item, i) => {
      item.element.type = 'button';
      item.element.addEventListener('pointermove', () => this.point(i));
      item.element.addEventListener('focus', () => this.point(i));
      item.element.addEventListener('click', item.act);
    });
    const backdrop = element('div', 'intro-backdrop', ...this.pictures.values());
    // At the start the whole picture is the button
    if (!current) backdrop.addEventListener('click', start.act);
    this.root = element('section', 'map-menu', backdrop,
      element('div', 'intro-content', element('h1', 'intro-title', main.name), element('div', 'intro-items', ...this.items.map((item) => item.element))));
    if (!current) {
      const brand = element('div', 'intro-brand', 'Blauwe Bliksem');
      brand.insertAdjacentHTML('afterbegin', LOGO);
      this.root.append(brand);
    }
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
    this.point(0);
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

  choose(id) {
    if (this.chosen) return;
    this.chosen = true;
    this.pictures.get(id).classList.add('is-chosen');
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
