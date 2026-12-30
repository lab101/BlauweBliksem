// Health bars at the top of the screen for the creatures being fought
function createCreatureMeters(container, creatures) {
  const rows = creatures.map((creature) => {
    const row = document.createElement('div');
    row.className = 'creature-meter panel';
    row.dataset.kind = creature.kind.id;
    row.innerHTML = '<span class="creature-name"></span><div class="ability-track"><span class="ability-level"></span></div>';
    row.firstChild.textContent = creature.kind.label;
    container.append(row);
    return { creature, row, bar: row.querySelector('.ability-level'), health: -1 };
  });
  return function update() {
    for (const r of rows) {
      r.row.classList.toggle('is-shown', r.creature.meterShown);
      const { health } = r.creature;
      if (health === r.health) continue;
      if (health < r.health) r.bar.animate([{ filter: 'brightness(1.35)' }, { filter: 'none' }], { duration: 180 });
      r.bar.style.transform = `scaleX(${r.health = health})`;
    }
  };
}

export { createCreatureMeters };
