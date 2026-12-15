// Depth is measured north from the entrance. Each side trail leaves the main
// road, skirts a landmark and returns to the road before the next junction.
const depths = [0, 86, 102, 120, 138];
const bends = [0, 3, 5, -4, 4.6];
let district = -1,
  districtZone = 0;
const crossings = [];
export function openCrossing(z) {
  if (crossings.includes(z)) return false;
  crossings.push(z);
  return true;
}
export function crossingAt(z) {
  return crossings.some((depth) => Math.abs(z - depth) < 1.35);
}
const stretches = [168, 158, 142];
export const length = (zone) =>
  district >= 0 && zone === districtZone
    ? district === 2 && zone === 4
      ? 104
      : stretches[district]
    : depths[zone];
export const originalDepth = (zone) => 48 + 12 * zone;
export const path = (zone, z) =>
  district >= 0 && zone === districtZone
    ? Math.sin(z * (0.047 + 0.009 * district)) * (district === 1 ? -5 : 4) + Math.sin(z * 0.12) * 1.4
    : Math.sin(z * 0.105) * bends[zone];
const sanctuaryForks = [
  [],
  [
    [12, 44, -15],
    [45, 77, 15],
  ],
  [
    [14, 52, 16],
    [54, 93, -16],
  ],
  [
    [14, 60, -17],
    [65, 111, 17],
  ],
  [
    [12, 48, 15],
    [51, 90, -17],
    [94, 132, 16],
  ],
];
export let forks = sanctuaryForks;
export function selectDistrict(zone, index = -1) {
  crossings.length = 0;
  districtZone = zone;
  district = index;
  forks = sanctuaryForks.slice();
  if (index < 0) return;
  const sign = (index + zone) % 2 ? -1 : 1;
  const span = length(zone);
  forks[zone] = [
    [10, span * 0.49, sign * 16],
    [span * 0.5, span - 9, -sign * 17],
  ];
}
export const roadRadius = 5.75;
export const trailRadius = 3.55;

export function spur(zone, z) {
  for (const [start, end, width] of forks[zone]) {
    if (-z <= start || -z >= end) continue;
    const phase = (-z - start) / (end - start);
    return width * Math.sin(Math.PI * phase) ** 2;
  }
  return 0;
}

export function trailDistance(zone, x, z) {
  const across = x - path(zone, z);
  const offset = spur(zone, z);
  if (crossingAt(z) && across >= Math.min(0, offset) && across <= Math.max(0, offset)) return 0;
  return Math.min(Math.abs(across), Math.abs(across - spur(zone, z)) + roadRadius - trailRadius);
}

export function trailEdge(zone, z, side) {
  const offset = Math.max(0, side * spur(zone, z) + trailRadius - roadRadius);
  return path(zone, z) + side * offset;
}

export function confine(zone, p) {
  p.z = Math.max(-length(zone) - 1, Math.min(2.2, p.z));
  const mid = path(zone, p.z),
    branch = mid + spur(zone, p.z);
  if (crossingAt(p.z) && p.x >= Math.min(mid, branch) && p.x <= Math.max(mid, branch)) return;
  const clamp = (x, radius) => Math.max(x - radius, Math.min(x + radius, p.x));
  const a = clamp(mid, roadRadius), b = clamp(branch, trailRadius);
  p.x = Math.abs(a - p.x) <= Math.abs(b - p.x) ? a : b;
}

// Bake the same terrain and prop collisions used by manual movement into a
// half-metre grid once per visit. Journal routes can then cross an entire land.
export function makeHuntNavigator(zone, bound) {
  const halfWidth = 28;
  const cols = 4 * halfWidth + 1;
  const rows = 2 * (length(zone) + 6) + 1;
  const walkable = new Uint8Array(cols * rows);
  const parent = new Int32Array(walkable.length), queue = new Int32Array(walkable.length);
  const point = (i) => ({ x: (i % cols - 2 * halfWidth) / 2, z: 3 - Math.floor(i / cols) / 2 });
  const cell = (p) => Math.max(0, Math.min(rows - 1, Math.round((3 - p.z) * 2))) * cols +
    Math.max(0, Math.min(cols - 1, Math.round(p.x * 2) + 2 * halfWidth));
  const footprint = [[0, 0], [-0.45, 0], [0.45, 0], [0, -0.45], [0, 0.45]];
  for (let i = 0; i < walkable.length; i++) {
    const p = point(i);
    // Leave room for turning between cells and for the arrival tolerance at a bend.
    walkable[i] = footprint.every(([dx, dz]) => {
      const x = p.x + dx, z = p.z + dz, test = { x, z };
      bound(test);
      return Math.abs(test.x - x) + Math.abs(test.z - z) < 0.01;
    });
  }
  function closest(p) {
    const i = cell(p);
    if (walkable[i]) return i;
    let best = -1, distance = Infinity;
    for (let j = 0; j < walkable.length; j++) {
      if (!walkable[j]) continue;
      const q = point(j), d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (d < distance) { best = j; distance = d; }
    }
    return best;
  }
  const directions = [-cols, cols, 1, -1, -cols + 1, -cols - 1, cols + 1, cols - 1];
  return (from, to) => {
    const start = closest(from), end = closest(to);
    if (start < 0 || end < 0) return [];
    queue[0] = start;
    parent.fill(-1);
    parent[start] = start;
    let tail = 1;
    for (let head = 0; head < tail && parent[end] < 0; head++) {
      const at = queue[head];
      for (const delta of directions) {
        const next = at + delta;
        if (!walkable[next] || parent[next] >= 0) continue;
        if (Math.abs(delta) > 1 && Math.abs(delta) !== cols) {
          const vertical = Math.sign(delta) * cols;
          if (!walkable[at + vertical] || !walkable[next - vertical]) continue;
        }
        queue[tail++] = next;
        parent[next] = at;
      }
    }
    if (parent[end] < 0) return [];
    const route = [];
    let direction = 0;
    for (let i = end; i !== start; i = parent[i]) {
      const step = i - parent[i];
      if (step !== direction) route.push(point(i));
      direction = step;
    }
    const entry = point(start);
    if (Math.hypot(entry.x - from.x, entry.z - from.z) > 0.31) route.push(entry);
    return route.reverse();
  };
}
