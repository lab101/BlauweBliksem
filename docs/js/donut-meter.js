// Shows how many donuts are left, next to the stars. The bar grows with the room for them.
function showDonuts(meter, load, element) {
  const bar = element.querySelector('.ability-level'), count = element.querySelector('.donut-count');
  let shown = -1, level = -1, size = 0;
  return {
    update() {
      if (meter.size !== size) element.style.setProperty('--size', size = meter.size);
      const left = Math.floor(meter.level * meter.size * load + 0.01);
      if (left !== shown) count.textContent = shown = left;
      const now = Math.round(meter.level * 400) / 400;
      if (now !== level) bar.style.transform = `scaleX(${level = now})`;
      element.classList.toggle('is-empty', meter.empty);
    },
    // The player wants to fire but there is nothing left
    refuse() {
      element.classList.remove('is-refused');
      void element.offsetWidth; // starts the flash again
      element.classList.add('is-refused');
    },
    flash() {
      element.animate([{ transform: 'scale(1.1)', filter: 'brightness(1.7)' }, { transform: 'none', filter: 'none' }], { duration: 500, easing: 'ease-out' });
    }
  };
}

export { showDonuts };
