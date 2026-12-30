const RECHARGE_DELAY = 0.8; // s after the last use
const RESTART_LEVEL = 0.25; // an emptied meter works again from here

// Charge for one ability, from 0 to 1. Emptying it blocks the ability until it has recharged a bit.
class Meter {
  constructor(rechargeTime) {
    this.rechargeTime = rechargeTime;
    this.size = 1; // room for this many full loads
    this.level = 1;
    this.empty = false;
    this.rest = 0;
  }

  use(amount) {
    this.level = Math.max(0, this.level - amount / this.size);
    if (this.level < 1e-6) {
      this.level = 0;
      this.empty = true;
    }
    this.rest = RECHARGE_DELAY;
  }

  resize(size) {
    this.size = size;
    this.fill();
  }

  fill() {
    this.level = 1;
    this.empty = false;
  }

  update(dt) {
    this.rest -= dt;
    if (this.rest > 0) return;
    this.level = Math.min(1, this.level + dt / (this.rechargeTime * this.size));
    if (this.level >= RESTART_LEVEL) this.empty = false;
  }
}

// Shows a meter as a bar in the HUD
function showMeter(meter, element) {
  const bar = element.querySelector('.ability-level');
  let shown = -1;
  return {
    update() {
      const level = Math.round(meter.level * 200) / 200;
      if (level !== shown) bar.style.transform = `scaleX(${shown = level})`;
      element.classList.toggle('is-empty', meter.empty);
    },
    flash() {
      element.animate([{ transform: 'scale(1.08)', filter: 'brightness(1.8)' }, { transform: 'none', filter: 'none' }], { duration: 450, easing: 'ease-out' });
    }
  };
}

export { Meter, showMeter };
