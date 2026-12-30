const PER_LEVEL = 10;
const KEY = 'blauwe-bliksem-stars';

// XP stars for beating creatures. Ten fill the meter and give a level. They last until game over; the best score stays.
class StarScore {
  constructor(storage) {
    this.storage = storage;
    let saved = null;
    try { saved = JSON.parse(storage.getItem(KEY)); } catch { /* Playing works without storage. */ }
    this.stars = Number.isInteger(saved?.stars) ? saved.stars : 0;
    this.best = Number.isInteger(saved?.best) ? saved.best : this.stars;
  }

  get level() { return Math.floor(this.stars / PER_LEVEL) + 1; }
  get progress() { return this.stars % PER_LEVEL / PER_LEVEL; }

  // Returns whether these reached a new level
  add(count) {
    const { level } = this;
    this.stars += count;
    this.best = Math.max(this.best, this.stars);
    this.save();
    return this.level > level;
  }

  reset() {
    this.stars = 0;
    this.save();
  }

  save() {
    try { this.storage.setItem(KEY, JSON.stringify({ stars: this.stars, best: this.best })); } catch { /* As above. */ }
  }
}

function showStars(score, element) {
  const bar = element.querySelector('.ability-level'), count = element.querySelector('.star-count'), level = element.querySelector('.star-level');
  return {
    update() {
      bar.style.transform = `scaleX(${score.progress})`;
      count.textContent = score.stars;
      level.textContent = `Level ${score.level}`;
    },
    flash() {
      element.animate([{ transform: 'scale(1.12)', filter: 'brightness(1.8)' }, { transform: 'none', filter: 'none' }], { duration: 700, easing: 'ease-out' });
    }
  };
}

export { StarScore, showStars };
