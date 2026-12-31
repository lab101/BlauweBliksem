const STARS = [28, 60, 105, 170, 250]; // trouble at which each star comes
const CRIMES = { object: 1, crash: 4, ram: 5, explosion: 9, police: 15 };
const AGAIN = 0.9; // s before the same kind of crime counts again
const HIDE = 4, DROP = 2; // s out of sight before the first star goes, and between the next ones
const SEARCH = 1.5; // s they still know where the player is
const GLIMPSE = 2; // s of hiding lost for each second in sight
const CALM = 5, COOL = 1.5; // without a star: s before trouble is forgotten, and how much of it a second

// How badly the police want the player: up to five stars
class WantedLevel {
  constructor() { this.reset(); }

  reset() {
    this.trouble = this.stars = this.hidden = this.calm = 0;
    this.seen = false;
    this.counted = {};
  }

  get hiding() { return this.stars > 0 && !this.seen && this.hidden > SEARCH; }

  // Returns whether it brings a new star
  commit(crime) {
    if (this.counted[crime] > 0) return false;
    this.counted[crime] = AGAIN;
    this.calm = 0;
    this.trouble = Math.min(STARS[4], this.trouble + CRIMES[crime]);
    const stars = STARS.filter((least) => this.trouble >= least).length, more = stars > this.stars;
    if (this.seen || more) this.hidden = 0;
    this.stars = Math.max(this.stars, stars);
    return more;
  }

  update(dt, seen) {
    this.seen = seen;
    for (const crime of Object.keys(this.counted)) this.counted[crime] -= dt;
    if (!this.stars) {
      this.calm += dt;
      if (this.calm > CALM) this.trouble = Math.max(0, this.trouble - COOL * dt);
      return;
    }
    this.hidden = seen ? Math.max(0, this.hidden - GLIMPSE * dt) : this.hidden + dt;
    if (seen || this.hidden < HIDE) return;
    this.hidden -= DROP;
    this.stars--;
    this.trouble = this.stars ? STARS[this.stars - 1] : 0;
  }
}

export { WantedLevel };
