const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>';

// Five stars at the top of the screen while the police want the player, with a bar that fills when they are being arrested
function createWantedMeter(wanted) {
  const element = document.createElement('div');
  element.id = 'wanted-meter';
  element.setAttribute('role', 'status');
  element.innerHTML = `<div class="wanted-stars">${STAR.repeat(5)}</div><div class="ability-track"><span class="ability-level"></span></div>`;
  document.body.append(element);
  const stars = [...element.querySelectorAll('svg')], bar = element.querySelector('.ability-level');
  let shown = 0, state = '';

  return function update(arrest) {
    if (wanted.stars !== shown) {
      stars.forEach((star, i) => {
        star.classList.toggle('is-on', i < wanted.stars);
        if (i >= shown && i < wanted.stars) star.animate([{ transform: 'scale(2.2) rotate(-40deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
      });
      shown = wanted.stars;
      element.setAttribute('aria-label', shown ? `Wanted: ${shown} of 5` : '');
    }
    const now = `${shown ? 'is-shown' : ''}${wanted.hiding ? ' is-hiding' : ''}${arrest > 0.02 ? ' is-caught' : ''}`;
    if (now !== state) element.className = state = now;
    if (arrest > 0 || bar.dataset.full) {
      bar.style.transform = `scaleX(${arrest})`;
      bar.dataset.full = arrest > 0 ? '1' : '';
    }
  };
}

export { createWantedMeter };
