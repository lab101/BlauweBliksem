const SLOW = 4; // m/s: below this the player is boxed in instead of chased
const CLOSE = 38; // m

// Where police car number `i` wants to be around the player, and how fast it goes there. player: { x, z, sin, cos, speed, vx, vz }
function tactic(i, car, player, top) {
  const { sin, cos } = player;
  const dx = car.x - player.x, dz = car.z - player.z, far = Math.hypot(dx, dz);
  const along = dx * sin + dz * cos, across = dx * cos - dz * sin;
  const spot = (ahead, left, lead = 0) => ({ x: player.x + player.vx * lead + sin * ahead + cos * left, z: player.z + player.vz * lead + cos * ahead - sin * left });
  const place = i % 4, side = place === 1 ? Math.sign(across) || 1 : place === 2 ? 1 : -1;

  if (Math.abs(player.speed) < SLOW) {
    const goal = place === 0 ? spot(-5.4, 0) : place === 1 ? (along < 2.5 ? spot(6, side * 3.6) : spot(5.4, 0)) : spot(0, side * (i > 3 ? 5.6 : 3));
    const left = Math.hypot(goal.x - car.x, goal.z - car.z);
    return { ...goal, speed: left < 1.6 || (far < 5.6 && place !== 1) ? 0 : Math.min(top, 2 + left * 1.3) };
  }
  const lead = Math.min(1.1, far / (car.speed + 6));
  if (place === 0) return { ...spot(0, 0, lead), speed: top };
  if (place === 1) {
    // Past the player first, then in front and on the brakes
    if (along < 5) return { ...spot(9, side * 3.4, lead), speed: top };
    return { ...spot(Math.max(12, along + 8), 0, lead * 0.5), speed: along > 9 ? player.speed * 0.6 : player.speed * 0.8 };
  }
  // Beside the player, pushing in
  return { ...spot(4, side * (Math.abs(along) < 4 ? 1.2 : 3.2), lead), speed: top };
}

export { tactic, CLOSE };
