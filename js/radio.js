const STREAM = 'https://streaming.radiominerva.be/minerva';
const RETRY_MS = 2000;

// Radio Minerva live. state: 'off' | 'loading' | 'on'
class Radio {
  constructor(onChange = () => {}) {
    this.onChange = onChange;
    this.state = 'off';
    this.audio = new Audio();
    this.audio.volume = 0.4;
    this.audio.addEventListener('playing', () => { if (this.state !== 'off') this.setState('on'); });
    this.audio.addEventListener('error', () => this.retry());
    this.audio.addEventListener('ended', () => this.retry());
    // Browsers only start sound after a click or key press on the page
    for (const event of ['pointerdown', 'keydown']) {
      window.addEventListener(event, () => { if (this.blocked) this.start(); });
    }
  }

  setState(state) {
    if (state === this.state) return;
    this.state = state;
    this.onChange(state);
  }

  toggle() {
    if (this.state === 'off') this.start();
    else this.stop();
  }

  // Always reconnects, so it is live again instead of continuing where it stopped
  start() {
    clearTimeout(this.timer);
    this.blocked = false;
    this.setState('loading');
    this.audio.src = STREAM;
    this.audio.play().catch((error) => {
      if (error.name === 'NotAllowedError' && this.state !== 'off') this.blocked = true;
    });
  }

  stop() {
    clearTimeout(this.timer);
    this.blocked = false;
    this.setState('off');
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
  }

  retry() {
    if (this.state === 'off') return;
    this.setState('loading');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.start(), RETRY_MS);
  }
}

export { Radio };
