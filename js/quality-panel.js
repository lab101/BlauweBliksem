import { LEVELS, LEVEL_NAMES, ITEMS } from './quality-settings.js';

const button = (className, ...children) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.append(...children);
  return element;
};
const text = (tag, value) => Object.assign(document.createElement(tag), { textContent: value });

// The levels for everything, with a row under them for each item. without: items that do nothing in this world
function createQualityPanel(element, settings, without = []) {
  const switcher = Object.assign(document.createElement('div'), { className: 'quality-levels' });
  const levels = LEVELS.map((level) => {
    const choice = button('quality-level', LEVEL_NAMES[level]);
    choice.addEventListener('click', () => {
      settings.setAll(level);
      show();
    });
    switcher.append(choice);
    return [level, choice];
  });
  const rows = Object.entries(ITEMS).filter(([item]) => !without.includes(item)).map(([item, name]) => {
    const value = text('output', ''), row = button('pop-item quality-item', text('span', name), value);
    row.addEventListener('click', () => {
      settings.next(item);
      show();
    });
    return [item, row, value];
  });
  element.append(switcher, ...rows.map(([, row]) => row));

  function show() {
    for (const [level, choice] of levels) choice.setAttribute('aria-pressed', String(settings.all === level));
    for (const [item, , value] of rows) value.textContent = LEVEL_NAMES[settings.levels[item]];
  }
  show();
}

export { createQualityPanel };
