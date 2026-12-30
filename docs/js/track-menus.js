import { isTypingInField } from './city-config.js';
import { setUpPopovers } from './popovers.js';
import { createQualityPanel } from './quality-panel.js';
import { Radio } from './radio.js';
import { INPUT_NAMES } from './wheel-buttons.js';
import { WheelPanel } from './wheel-panel.js';

const KEYS = [[['W', 'S'], 'Gas / Reverse'], [['←', '→'], 'Steer'], [['Shift'], 'Nitro'], [['R'], 'Back on track'], [['G'], 'Switch car'], [['V'], 'Camera'], [['B'], 'Horn'], [['P'], 'Worlds']];
const WHEEL_KEYS = [['nitro', 'Nitro'], ['donuts', 'Back on track'], ['car', 'Switch car'], ['camera', 'Camera'], ['radio', 'Radio'], ['worlds', 'Worlds']];

const $ = (id) => document.getElementById(id);
const make = (tag, className, ...children) => {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
};

// The toolbar, the camera switch, the guide with keys, and the keyboard itself, on the circuit
class TrackMenus {
  constructor(parts) {
    Object.assign(this, parts);
    this.held = new Set();
    this.frames = this.time = 0;
    this.closePopovers = setUpPopovers();
    createQualityPanel($('quality-popover'), this.quality, ['bounce']);
    this.wheelPanel = new WheelPanel(this.settings, { learn: (done) => this.wheelControls.learn(done), onBind: () => this.showGuide(), labels: { donuts: 'Back on track' } });
    this.radio = new Radio((state) => {
      $('btn-radio').dataset.state = state;
      $('btn-radio').setAttribute('aria-pressed', String(state !== 'off'));
    });
    const click = (id, act) => $(id).addEventListener('click', act);
    click('btn-worlds', this.onWorlds);
    click('btn-radio', () => this.radio.toggle());
    click('btn-blur', () => this.motionBlur.toggle());
    click('btn-sound', () => this.audio.setEnabled(!this.audio.enabled));
    click('btn-toggle-hud', () => this.toggleHud());
    click('keys-toggle', () => this.showKeys(!document.body.classList.contains('controls-shown')));
    click('cam-prev', () => this.onCycleCamera(-1));
    click('cam-next', () => this.onCycleCamera(1));
    for (const button of document.querySelectorAll('[data-camera]')) button.addEventListener('click', () => { this.onCamera(button.dataset.camera, true); this.closePopovers(); });
    // A mouse click mustn't leave the focus on a button, or Space and Enter would press it again
    document.addEventListener('click', (e) => { if (e.detail > 0) e.target.closest?.('button')?.blur(); });
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
    this.showMenus(matchMedia('(pointer: coarse)').matches);
    this.showSound();
    this.showBlur(this.motionBlur.enabled);
    this.showWheel(this.connection.status);
  }

  isHeld(...codes) { return codes.some((code) => this.held.has(code)); }

  key(e) {
    if (isTypingInField(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    this.held.add(e.code);
    if (e.repeat) return;
    const views = { Digit5: 'chase', Digit6: 'action', Digit7: 'pov' };
    if (views[e.code]) this.onCamera(views[e.code], true);
    ({
      KeyV: () => this.onCycleCamera(e.shiftKey ? -1 : 1), KeyD: () => this.showMenus(document.body.classList.contains('menus-hidden')), KeyI: () => $('keys-toggle').click(), KeyH: () => this.toggleHud(),
      KeyN: () => this.audio.setEnabled(!this.audio.enabled), KeyK: () => this.motionBlur.toggle(), KeyG: this.onCar, KeyB: this.onHorn, KeyR: this.onReset, KeyP: this.onWorlds, Escape: this.onWorlds
    })[e.code]?.();
  }

  showMenus(shown) {
    document.body.classList.toggle('menus-hidden', !shown);
    document.querySelector('.hud-top-right').inert = !shown;
    if (!shown) this.closePopovers();
  }

  toggleHud() {
    const hidden = document.body.classList.toggle('hud-minimized'), button = $('btn-toggle-hud');
    button.setAttribute('aria-pressed', String(hidden));
    button.setAttribute('aria-label', hidden ? 'Show HUD' : 'Hide HUD');
    if (hidden) this.closePopovers();
  }

  showKeys(shown, seconds = 0) {
    clearTimeout(this.keysTimer);
    document.body.classList.toggle('controls-shown', shown);
    $('keys-toggle').setAttribute('aria-expanded', shown);
    $('keys-toggle').querySelector('use').setAttribute('href', shown ? '#i-close' : '#i-info');
    if (seconds) this.keysTimer = setTimeout(() => this.showKeys(false), seconds * 1000);
  }

  showGuide() {
    const list = this.connection.status === 'ready' ? WHEEL_KEYS.map(([action, label]) => [[INPUT_NAMES[this.settings.bindings[action]] ?? '–'], label]) : KEYS;
    $('hud-controls-hint').replaceChildren(...list.map(([keys, label]) => make('span', 'hint', make('span', 'hint-keys', ...keys.map((key) => make('kbd', '', key))), make('span', 'hint-label', label))));
  }

  showSound() {
    const { audio } = this, button = $('btn-sound');
    button.disabled = !audio.supported;
    button.setAttribute('aria-pressed', String(audio.enabled));
    button.title = `${audio.enabled ? 'Mute' : 'Enable'} sound [N]`;
    button.querySelector('use').setAttribute('href', audio.enabled ? '#i-sound' : '#i-sound-off');
  }

  showBlur(on) {
    $('btn-blur').setAttribute('aria-pressed', String(on));
    $('btn-blur').title = `Motion blur ${on ? 'on' : 'off'} [K]`;
  }

  showWheel(status) {
    this.wheelPanel.setStatus(status);
    this.showGuide();
  }

  showInputs(inputs) { this.wheelPanel.showInputs(inputs); }

  showCar(label) { $('hud-active-mode').textContent = label; }

  showCamera({ id, name }) {
    $('hud-active-camera').textContent = name;
    for (const button of document.querySelectorAll('[data-camera]')) button.classList.toggle('active', button.dataset.camera === id);
  }

  // seconds: since the last frame
  countFrame(seconds) {
    this.frames++;
    this.time += seconds;
    if (this.time < 0.25) return;
    const fps = Math.round(this.frames / this.time);
    $('hud-fps').textContent = fps;
    $('hud-fps').className = fps >= 50 ? 'fps-ok' : fps >= 30 ? 'fps-warn' : 'fps-bad';
    this.frames = this.time = 0;
  }
}

export { TrackMenus };
