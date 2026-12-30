// White see-through lines that shoot past the edges of the screen during nitro
class SpeedLines {
  constructor() {
    this.strength = { value: 0 };
  }

  update(dt, active) {
    const { strength } = this, wanted = active ? 1 : 0;
    strength.value += (wanted - strength.value) * (1 - Math.exp(-dt * (active ? 9 : 6)));
    if (!active && strength.value < 0.01) strength.value = 0;
  }
}

export { SpeedLines };
