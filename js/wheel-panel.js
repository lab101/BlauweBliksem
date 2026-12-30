import { isPressed, INPUT_NAMES, WHEEL_ACTIONS } from './wheel-buttons.js';
import { WHEEL_OPTIONS } from './wheel-settings.js';

const STATUS = {
  ready: 'Connected',
  missing: 'Not plugged in',
  busy: 'In use by another program',
  offline: 'Server not running'
};

// Settings popover behind the steering wheel button in the toolbar. learn(done) reports the next button pressed on
// the wheel, learn(null) stops waiting for it. labels: other names for actions that do something else in this world.
class WheelPanel {
  constructor(settings, { learn, onBind, labels = {} }) {
    this.button = document.getElementById('btn-wheel');
    this.status = document.getElementById('wheel-status');
    const list = document.getElementById('wheel-options');
    this.rows = Object.entries(WHEEL_OPTIONS).map(([key, option]) => {
      const label = document.createElement('label');
      label.className = 'wheel-option';
      const name = document.createElement('span');
      name.textContent = option.label;
      const output = document.createElement('output');
      const slider = document.createElement('input');
      Object.assign(slider, { type: 'range', min: option.min, max: option.max, step: option.step });
      slider.addEventListener('input', () => {
        settings.set(key, slider.value);
        this.render();
      });
      slider.addEventListener('pointerup', () => slider.blur());
      label.append(name, output, slider);
      list.append(label);
      return { key, option, output, slider };
    });
    this.settings = settings;
    this.learning = null;
    const setLearning = (action) => {
      this.learning = action;
      learn(action && ((input) => {
        settings.bind(action, input);
        setLearning(null);
        onBind();
      }));
      this.render();
    };
    const buttons = document.getElementById('wheel-buttons');
    this.actions = Object.entries(WHEEL_ACTIONS).map(([action, { label }]) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'pop-item wheel-action';
      const name = document.createElement('span');
      name.textContent = labels[action] ?? label;
      const key = document.createElement('kbd');
      row.append(name, key);
      row.addEventListener('click', () => {
        setLearning(this.learning === action ? null : action);
        row.blur();
      });
      buttons.append(row);
      return { action, row, key };
    });
    document.getElementById('wheel-popover').addEventListener('toggle', (event) => {
      if (event.newState === 'closed' && this.learning) setLearning(null);
    });
    document.getElementById('wheel-swap').addEventListener('click', () => {
      settings.setGasPedal(settings.gasPedal === 2 ? 0 : 2);
    });
    document.getElementById('wheel-reset').addEventListener('click', () => {
      settings.reset();
      setLearning(null);
      onBind();
    });
    this.render();
  }

  render() {
    for (const { key, option, output, slider } of this.rows) {
      const value = this.settings.values[key];
      slider.value = value;
      output.textContent = option.format(value);
    }
    for (const { action, row, key } of this.actions) {
      const waiting = action === this.learning;
      row.classList.toggle('is-waiting', waiting);
      key.textContent = waiting ? 'Press a button' : INPUT_NAMES[this.settings.bindings[action]] ?? '–';
    }
  }

  // Lights up the actions whose button is held
  showInputs(inputs) {
    for (const { action, row } of this.actions) row.classList.toggle('is-held', isPressed(inputs, this.settings.bindings[action]));
  }

  setStatus(status) {
    this.button.hidden = status === 'offline';
    this.button.dataset.status = status;
    this.status.textContent = STATUS[status];
  }
}

export { WheelPanel };
