const PAUSE = 1.4; // s before a button restarts, so one held in the fight doesn't
const SLOWEST = 0.03;

// The game over screen. The city drops into slow motion behind it until any button starts again.
class GameOver {
  constructor(element, onRestart) {
    this.element = element;
    this.onRestart = onRestart;
    this.active = false;
    this.time = 0;
    this.speed = 1;
    element.addEventListener('click', () => this.press());
    window.addEventListener('keydown', (event) => {
      if (!this.active || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) this.press();
    }, true);
  }

  show({ stars, best }) {
    this.element.querySelector('.game-over-stars').textContent = stars;
    this.element.querySelector('.game-over-best').textContent = best;
    this.open();
  }

  open() {
    this.active = true;
    this.time = 0;
    this.element.classList.add('is-shown');
    this.element.setAttribute('aria-hidden', 'false');
  }

  // Takes a button press while the screen is up
  press() {
    if (!this.active) return false;
    if (this.time < PAUSE) return true;
    this.active = false;
    this.element.classList.remove('is-shown', 'is-ready');
    this.element.setAttribute('aria-hidden', 'true');
    this.onRestart();
    return true;
  }

  // Advances by real time and returns how fast the city runs
  update(dt) {
    if (this.active) {
      this.time += dt;
      this.element.classList.toggle('is-ready', this.time >= PAUSE);
    }
    this.speed += ((this.active ? SLOWEST : 1) - this.speed) * (1 - Math.exp(-dt * (this.active ? 3.5 : 8)));
    return this.speed;
  }
}

export { GameOver };
