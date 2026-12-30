const STAY = 150; // s a creature walks around before it makes room for the next, unless the player is fighting it

// One creature in the city at a time, a random one each time
class CreaturePicker {
  constructor(creatures, random = Math.random) {
    this.creatures = creatures;
    this.random = random;
    this.out = null;
    this.stayed = 0;
    this.pick(creatures);
  }

  pick(from) { this.next = from[Math.floor(this.random() * from.length)]; }

  mayCome(creature) { return !this.out && creature === this.next; }

  // Brings one right away; the one that is here makes room for another
  call() {
    if (this.out) {
      this.out.leapAway();
      this.pick(this.creatures.filter((creature) => creature !== this.out));
    }
    this.next.summon();
  }

  update(dt) {
    if (this.out) {
      this.stayed += dt;
      if (!this.out.position) this.out = null;
      else if (this.stayed > STAY && !this.out.meterShown) this.out.leapAway();
    } else if (this.next.position) {
      this.out = this.next;
      this.stayed = 0;
      this.pick(this.creatures);
    }
  }
}

export { CreaturePicker };
