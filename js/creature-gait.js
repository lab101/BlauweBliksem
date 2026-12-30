// How a leg stands at `phase` of the walk: hip and knee angles, and how far the foot is below and ahead of the hip.
// A negative rest and lift bend the knee backwards, like a bird's.
function legPose(phase, { thigh, shin, swing, rest, lift }) {
  const hip = Math.sin(phase) * swing + Math.max(0, Math.cos(phase)) * (lift < 0 ? lift * 0.45 : 0);
  const knee = rest + Math.max(0, Math.cos(phase)) * lift;
  return {
    hip, knee,
    down: Math.cos(hip) * thigh + Math.cos(hip - knee) * shin,
    ahead: Math.sin(hip) * thigh + Math.sin(hip - knee) * shin
  };
}

export { legPose };
