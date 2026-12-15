// Distances in metres from the fork outside Vesper's north gate.
export const fork = { x: 0, z: -24 };
export const roadLength = 110;
export const bearings = ['', '← West', '↑ North', 'East →', '↗ Northeast'];
const bend = (t) => 2.5 * Math.sin((t * Math.PI) / 55);
export function roadPoint(id, t, side = 0) {
  if (id === 4) {
    const offset = bend(t) + side;
    return { x: (t + offset) * Math.SQRT1_2, z: fork.z + (-t + offset) * Math.SQRT1_2 };
  }
  return id === 2
    ? { x: bend(t) + side, z: fork.z - t }
    : { x: id === 1 ? -t : t, z: fork.z + bend(t) + side };
}
export function roadAt(x, z) {
  const n = fork.z - z;
  if (Math.max(Math.abs(x), n) < 7) return 0;
  if (x > 0 && n > 0 && Math.min(x, n) > Math.max(x, n) * 0.4142) return 4;
  return n > Math.abs(x) ? 2 : x < 0 ? 1 : 3;
}
export function distanceAlong(id, p) {
  if (id === 4) return (p.x + fork.z - p.z) * Math.SQRT1_2;
  return id === 2 ? fork.z - p.z : Math.abs(p.x);
}
// Older campaigns stored world coordinates on a 550 m road. Preserve
// their progress along the same road without moving saves inside town.
export function restoreRoadPosition(s) {
  const previous = s.roadLength ?? 550;
  const id = s.zone ? 0 : roadAt(s.x, s.z);
  if (id && previous !== roadLength) {
    const fraction = Math.min(1, distanceAlong(id, s) / previous);
    Object.assign(s, roadPoint(id, fraction * roadLength));
  }
  s.roadLength = roadLength;
}
export function verge(x, z) {
  if (z > -16 && Math.abs(x) < 7) return 0;
  const n = fork.z - z;
  const diagonal =
    n > 0 && x > 0 ? Math.abs((x - n) * Math.SQRT1_2 - bend((x + n) * Math.SQRT1_2)) : Infinity;
  return Math.min(diagonal, Math.abs(x - bend(Math.max(0, n))), Math.abs(n + bend(Math.abs(x))));
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function townBound(p) {
  if (p.z > -16.5 && Math.abs(p.x) < 7) {
    p.x = clamp(p.x, -6.3, 6.3);
    p.z = Math.min(p.z, 12);
    return;
  }
  const id = roadAt(p.x, p.z);
  if (!id) return;
  const t = clamp(distanceAlong(id, p), 0, roadLength + 1);
  const mid = roadPoint(id, t);
  const side = id === 4 ? (p.x - mid.x + (p.z - mid.z)) * Math.SQRT1_2 : id === 2 ? p.x - mid.x : p.z - mid.z;
  Object.assign(p, roadPoint(id, t, clamp(side, -4.8, 4.8)));
}
// Only the market needs obstacle search. Long journeys follow the bends
// and pass through the fork when switching between roads.
export function itinerary(start, end, localRoute) {
  const a = roadAt(start.x, start.z),
    b = roadAt(end.x, end.z);
  const points = [];
  function travel(id, from, to) {
    const count = Math.ceil(Math.abs(to - from) / 10);
    for (let i = 1; i <= count; i++) points.push(roadPoint(id, from + ((to - from) * i) / count));
  }
  if (!a && !b) return localRoute(start, end);
  if (a && a === b) travel(a, distanceAlong(a, start), distanceAlong(a, end));
  else {
    if (a) travel(a, distanceAlong(a, start), 0);
    else points.push(...localRoute(start, fork), fork);
    if (b) travel(b, 0, distanceAlong(b, end));
    else return points.concat(localRoute(fork, end));
  }
  points.push(end);
  return points;
}
