const OPEN = 20, CLOSED = 40; // s
const MOVE = 0.6; // s for the blades to turn

// All portals share one rhythm. left: 1 to 0 while open, and 0 to 1 while charging for the next time.
function portalClock(time) {
  const t = time % (OPEN + CLOSED) - CLOSED;
  const open = t >= 0;
  return {
    open,
    left: open ? 1 - t / OPEN : 1 + t / CLOSED,
    blades: Math.max(0, Math.min(1, open ? Math.min(t, OPEN - t) / MOVE : 0))
  };
}

export { CLOSED, OPEN, portalClock };
