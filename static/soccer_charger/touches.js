// Positions are in pitch-map coordinates; distances around a boot are metres.
export function ballAtFoot(s) {
  const facing = s.charge !== null ? -Math.PI / 2 : s.facing;
  const touch = s.moving ? (1 - Math.cos(s.stride * 3.6)) * 0.5 : 0;
  const forward = 0.34 + touch * 0.3;
  const side = 0.095 * Math.sin(s.stride * 1.8);
  return {
    x: s.x + (-Math.sin(facing) * forward + Math.cos(facing) * side) / 0.045,
    y: s.y + (-Math.cos(facing) * forward - Math.sin(facing) * side) / 0.078,
    height: 0.185 + touch * 0.065,
  };
}
