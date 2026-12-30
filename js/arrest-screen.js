import { GameOver } from './game-over.js';

// The screen after an arrest, with the fine. Works like the game over screen.
class ArrestScreen extends GameOver {
  constructor(onRestart) {
    const element = document.createElement('section');
    element.id = 'arrested';
    element.className = 'end-screen';
    element.setAttribute('role', 'alertdialog');
    element.setAttribute('aria-label', 'Arrested');
    element.setAttribute('aria-hidden', 'true');
    element.innerHTML = '<h2>Busted</h2><p class="arrest-fine"></p><p class="game-over-again">Press any button</p>';
    document.body.append(element);
    super(element, onRestart);
  }

  show(fine) {
    this.element.querySelector('.arrest-fine').textContent = fine ? `Fine $${fine.toLocaleString('en-US')}` : 'Let off this time';
    this.open();
  }
}

export { ArrestScreen };
