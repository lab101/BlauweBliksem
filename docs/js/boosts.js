// Something the player has for a while after a pickup. A new pickup replaces the running one.
class Boost {
  constructor(time) {
    this.time = time;
    this.left = 0;
    this.strength = 1;
  }

  start(strength = 1) {
    this.strength = strength;
    this.left = this.time;
  }

  stop() { this.left = 0; }

  get active() { return this.left > 0; }
  get times() { return this.active ? this.strength : 1; }

  update(dt) {
    this.left = Math.max(0, this.left - dt);
  }
}

// A row in the HUD with the seconds left, there only while the boost runs
function showBoost(boost, element) {
  const times = element.querySelector('.boost-times'), count = element.querySelector('.boost-count'), bar = element.querySelector('.ability-level');
  let seconds = 0, strength = 0;
  return function update() {
    const now = Math.ceil(boost.left);
    if (now) bar.style.transform = `scaleX(${boost.left / boost.time})`;
    if (now === seconds && strength === boost.strength) return;
    seconds = now;
    strength = boost.strength;
    element.hidden = !now;
    if (!now) return;
    element.dataset.times = strength;
    if (times) times.textContent = `${strength}x`;
    count.textContent = now;
    if (now <= 5) count.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  };
}

export { Boost, showBoost };
