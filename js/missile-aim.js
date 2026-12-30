// Of every three shots, in random order, one goes for the player and two fly off in a wrong direction
class MissileAim {
  constructor(random = Math.random) {
    this.random = random;
    this.shots = [];
  }

  // The angle (rad) the next shot is off by: 0 when it is meant for the player
  next() {
    const { shots, random } = this;
    if (!shots.length) {
      shots.push(false, false);
      shots.splice(Math.floor(random() * 3), 0, true);
    }
    if (shots.pop()) return 0;
    return (random() < 0.5 ? -1 : 1) * (0.5 + random() * 2.4);
  }
}

export { MissileAim };
