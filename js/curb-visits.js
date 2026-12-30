// Now and then a car of the traffic parks in an empty stretch along the curb, and drives on after a while
const FAR = [35, 200], AHEAD = [24, 70], STAY = [12, 30], PAUSE = [5, 12]; // m from the player, m to the space, s
const between = ([a, b]) => a + Math.random() * (b - a);

function createCurbVisits({ cars, gaps, player }) {
  const onEdge = new Map();
  for (const gap of gaps) onEdge.has(gap.edge) ? onEdge.get(gap.edge).push(gap) : onEdge.set(gap.edge, [gap]);
  const visits = new Set();
  let wait = 6;

  function start() {
    for (const v of cars) {
      const list = v.edge && onEdge.get(v.edge);
      if (!list || v.conn || v.panic || v.delivery || v.isPolice || v.half > 2.6 || v.lane !== v.edge.lanes.length - 1 || Math.abs(v.dl) > 0.4) continue;
      const far = Math.hypot(v.x - player.x, v.z - player.z);
      if (far < FAR[0] || far > FAR[1]) continue;
      const gap = list.find((one) => !one.used && one.s - v.s > AHEAD[0] && one.s - v.s < AHEAD[1]);
      if (!gap) continue;
      gap.used = true;
      v.delivery = { edge: v.edge, s: gap.s, aside: gap.aside };
      visits.add({ v, gap, stop: v.delivery, left: between(STAY), age: 0 });
      return true;
    }
    return false;
  }

  function update(dt) {
    if ((wait -= dt) < 0) wait = start() ? between(PAUSE) : 1;
    for (const visit of visits) {
      const { v, gap, stop } = visit, there = v.speed < 0.08 && gap.s - v.s < 1.6;
      visit.age += dt;
      if (there) visit.left -= dt;
      if (v.delivery === stop && v.edge === gap.edge && !v.conn && visit.left > 0 && v.s < gap.s + 3 && (there || visit.age < 40)) continue;
      if (v.delivery === stop) v.delivery = null;
      gap.used = false;
      visits.delete(visit);
    }
  }
  return { update, visits };
}

export { createCurbVisits };
