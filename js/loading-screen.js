// The bar and the words of the loading screen, for a world whose stages take `times` (ms, by name)
class LoadingScreen {
  constructor(times) {
    Object.assign(this, { times, overlay: document.getElementById('loading-overlay'), status: document.getElementById('loading-status'), fill: document.getElementById('loading-progress') });
    this.whole = Object.values(times).reduce((sum, ms) => sum + ms, 0);
    this.from = this.to = 0;
  }

  progress(share, seconds = 0.3) {
    this.fill.style.animation = 'none';
    this.fill.style.transition = `transform ${seconds}s ${seconds > 0.3 ? 'linear' : 'ease'}`;
    this.fill.style.transform = `scaleX(${share})`;
  }

  // Shows a stage, and gives the page a moment to draw it
  async stage(name, text) {
    this.from = this.to;
    this.to += this.times[name] / this.whole;
    this.status.textContent = text;
    this.progress(this.to, this.times[name] / 1000);
    if (document.hidden) return;
    await new Promise((resolve) => {
      const timeout = setTimeout(resolve, 100);
      requestAnimationFrame(() => { clearTimeout(timeout); setTimeout(resolve, 0); });
    });
  }

  within(share) { this.progress(this.from + (this.to - this.from) * share); }

  fail(text) {
    this.fill.parentElement.style.visibility = 'hidden';
    this.status.textContent = text;
  }

  hide() {
    this.progress(1);
    this.overlay.classList.add('hidden');
  }
}

export { LoadingScreen };
