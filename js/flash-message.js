// Shows a word big on screen for a moment
function createFlashMessage(element) {
  let animation = null;
  return function flash(text, kind) {
    element.textContent = text;
    element.dataset.kind = kind;
    animation?.cancel();
    animation = element.animate([
      { opacity: 0, transform: 'scale(0.5) rotate(-6deg)' },
      { opacity: 1, transform: 'scale(1.12) rotate(-3deg)', offset: 0.12 },
      { opacity: 1, transform: 'scale(1) rotate(-3deg)', offset: 0.22 },
      { opacity: 1, transform: 'scale(1) rotate(-3deg)', offset: 0.75 },
      { opacity: 0, transform: 'scale(1.05) translateY(-24px) rotate(-3deg)' }
    ], { duration: 1300, easing: 'ease-out' });
  };
}

export { createFlashMessage };
