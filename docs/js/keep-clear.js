// Moves someone small out of the way of the player's vehicle, to its nearest side. player: see traffic.js
function keepClear(one, player, margin = 0.45) {
  if (!player.active) return;
  const dx = one.x - player.x, dz = one.z - player.z, ahead = dx * player.fx + dz * player.fz, across = dx * player.fz - dz * player.fx, room = player.halfW + margin;
  if (Math.abs(ahead) > player.halfL + margin + 0.25 || Math.abs(across) > room) return;
  const push = (across < 0 ? -room : room) - across;
  one.x += player.fz * push;
  one.z -= player.fx * push;
}

export { keepClear };
