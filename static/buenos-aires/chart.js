// Schematic pilot's chart. Positions identify reaches; distances are compressed in play.
import { legs, scenes } from './story.js';
const oceanTrack = [
  [-6.35, 36.78],
  [-16, 27],
  [-25, 14],
  [-31, -1],
  [-38, -13],
  [-43, -23],
  [-48, -28],
  [-52, -33],
  [-57, -35],
];
const riverTrack = [
  [-57.63, -25.27],
  [-58.05, -26.18],
  [-57.75, -27.25],
  [-58.62, -27.45],
  [-59.54, -29.14],
  [-59.79, -30.51],
  [-60.65, -31.62],
  [-60.72, -32.82],
  [-59.48, -33.7],
  [-58.58, -34.26],
  [-58.37, -34.6],
];
function line(ctx, pts, project, stroke, width = 1) {
  ctx.beginPath();
  pts.forEach((ll, i) => {
    const p = project(ll);
    if (i) ctx.lineTo(...p);
    else ctx.moveTo(...p);
  });
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}
export function drawChart(canvas, s) {
  const W = 840,
    H = 338;
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d'),
    ocean = s.stage === 'ocean';
  const track = ocean ? oceanTrack : riverTrack;
  const bounds = ocean ? [-74, 7, -45, 45] : [-66.5, -52.5, -37, -23.2];
  const p = ([x, y]) => [
    ((x - bounds[0]) / (bounds[1] - bounds[0])) * W,
    ((bounds[3] - y) / (bounds[3] - bounds[2])) * H,
  ];
  c.fillStyle = '#c6d6c7';
  c.fillRect(0, 0, W, H);
  const polygon = (pts) => {
    c.beginPath();
    pts.map(p).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = '#e8dfc3';
    c.fill();
    c.strokeStyle = '#9ca58c';
    c.lineWidth = 2;
    c.stroke();
  };
  if (ocean) {
    polygon([
      [-74, 13],
      [-64, 10],
      [-61, 8],
      [-58, 7],
      [-51, 1],
      [-49, -1],
      [-44, -2],
      [-35, -5],
      [-35, -9],
      [-39, -16],
      [-40, -21],
      [-44, -23],
      [-48, -25],
      [-49, -29],
      [-52, -32],
      [-54, -34],
      [-57, -35],
      [-57, -38],
      [-61, -39],
      [-65, -44],
      [-74, -45],
    ]);
    polygon([
      [-10, 45],
      [-9, 42],
      [-9.5, 39],
      [-8.8, 37],
      [-6.3, 36.8],
      [-5.5, 36.1],
      [-3, 36.7],
      [1, 41],
      [7, 43],
      [7, 45],
    ]);
    polygon([
      [-5.5, 35.8],
      [-7, 33.5],
      [-10, 30],
      [-13, 27],
      [-16.8, 21],
      [-17.4, 15],
      [-16, 12],
      [-14, 10],
      [-10, 7],
      [-6, 5],
      [1, 6],
      [7, 5],
      [7, 36],
    ]);
  } else {
    c.fillStyle = '#e8dfc3';
    c.fillRect(0, 0, W, H);
    polygon([
      [-58.58, -34.25],
      [-57.3, -34.1],
      [-56, -34.7],
      [-54.4, -34.9],
      [-52.5, -33.5],
      [-52.5, -37],
      [-56.4, -37],
      [-57, -35.8],
      [-58.37, -34.6],
    ]);
    c.fillStyle = '#c6d6c7';
    c.fill();
    line(c, riverTrack, p, '#739c94', 5);
    line(
      c,
      [[-54.6, -24], [-54.6, -25.6], [-55.6, -27.3], [-57, -27.49], riverTrack[3]],
      p,
      '#9ab9a6',
      3,
    );
  }
  c.strokeStyle = '#7d8c731f';
  c.lineWidth = 1;
  for (let x = 0; x < W; x += 60) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  for (let y = 0; y < H; y += 45) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  c.setLineDash([6, 6]);
  line(c, track, p, '#966645', 2.3);
  c.setLineDash([]);
  const labels = ocean
    ? [
        ['Sanlúcar', oceanTrack[0], -84, 21],
        ['Río de la Plata', oceanTrack.at(-1), 12, 1],
      ]
    : [
        ['Asunción', riverTrack[0], 13, -1],
        ['Paraná', riverTrack[5], -73, 2],
        ['Río de la Plata', riverTrack[9], 22, -9],
        ['Buenos Aires', riverTrack.at(-1), 12, 21],
      ];
  c.font = 'italic 20px Georgia';
  for (const [name, coords, dx, dy] of labels) {
    const [x, y] = p(coords);
    c.fillStyle = '#3b615c';
    c.beginPath();
    c.arc(x, y, 3.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#394b42';
    c.fillText(name, x + dx, y + dy);
  }
  const distance = s.nav.s / (legs[s.stage]?.at(-1)[0] || 1);
  const fraction = ocean
    ? distance
    : s.stage === 'downriver'
      ? distance
      : s.stage === 'escape'
        ? 1 - distance
        : s.stage === 'timber'
          ? 1 - 0.18 * distance
          : s.stage === 'return'
            ? 0.82 + 0.18 * distance
            : 1;
  const along = Math.min(track.length - 1, Math.max(0, fraction * (track.length - 1))),
    i = Math.floor(along),
    t = along - i;
  const a = p(track[i]),
    b = p(track[Math.min(track.length - 1, i + 1)]),
    x = a[0] + (b[0] - a[0]) * t,
    y = a[1] + (b[1] - a[1]) * t;
  c.strokeStyle = '#a34931';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(x, y, 8, 0, 7);
  c.stroke();
  c.fillStyle = '#a34931';
  c.beginPath();
  c.arc(x, y, 3.4, 0, 7);
  c.fill();
  c.fillStyle = '#3a5249';
  c.font = '16px monospace';
  c.fillText('N', W - 35, 26);
  c.beginPath();
  c.moveTo(W - 31, 34);
  c.lineTo(W - 35, 53);
  c.lineTo(W - 31, 49);
  c.lineTo(W - 27, 53);
  c.fill();
  canvas.setAttribute(
    'aria-label',
    (ocean ? 'Atlantic' : 'Paraguay–Paraná') + ' route chart. Current passage: ' + scenes[s.stage][2],
  );
}

export function drawSoundings(canvas, s, stage) {
  const reaches = legs[stage];
  if (!reaches) return;
  const width = 840,
    height = 255,
    margin = 38,
    length = reaches.at(-1)[0] + 10;
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  const X = (d) => margin + Math.max(0, Math.min(1, d / length)) * (width - margin * 2);
  const Y = (d) =>
    height * 0.5 + (stage === 'ocean' ? 0 : Math.sin(d * 0.022) * 18 + Math.sin(d * 0.046 + 0.6) * 8);
  c.fillStyle = '#e6dcc0';
  c.fillRect(0, 0, width, height);
  c.beginPath();
  for (let d = 0; d <= length; d += 2) c.lineTo(X(d), Y(d) - 37);
  for (let d = length; d >= 0; d -= 2) c.lineTo(X(d), Y(d) + 37);
  c.closePath();
  c.fillStyle = '#b4c9b9';
  c.fill();
  c.strokeStyle = '#92a48b';
  c.lineWidth = 1.5;
  c.stroke();
  c.setLineDash([5, 6]);
  c.beginPath();
  for (let d = 0; d <= length; d += 2) c.lineTo(X(d), Y(d));
  c.strokeStyle = '#6b9187';
  c.stroke();
  c.setLineDash([]);
  const points = s.soundings.filter((a) => a.stage === stage);
  c.font = '18px Georgia';
  for (const [i, reach] of reaches.entries()) {
    const x = X(reach[0]),
      y = Y(reach[0]);
    c.fillStyle = '#6c745a';
    c.fillRect(x - 1, y - 40, 2, 16);
    const label = reach[2];
    c.textAlign = x > width * 0.75 ? 'right' : 'center';
    c.fillText(label, x, Math.max(22, y - 45 - (i % 2) * 18));
  }
  for (const point of points) {
    const at = point.at ?? reaches.find((leg) => leg[2] === point.label)?.[0];
    if (at === undefined) continue;
    const x = X(at),
      y = Y(at) + (point.cross ?? 0) * 0.68;
    c.fillStyle = '#924e33';
    c.beginPath();
    c.arc(x, y, 4, 0, Math.PI * 2);
    c.fill();
    c.textAlign = x > width * 0.8 ? 'right' : 'left';
    c.fillText(point.depth + ' m', x, y + 22);
  }
  c.textAlign = 'left';
  c.fillStyle = '#405a52';
  c.font = '17px monospace';
  c.fillText(points.length + ' recorded soundings', margin, height - 16);
  canvas.setAttribute(
    'aria-label',
    'Sounding sketch for ' + scenes[stage][2] + ', ' + points.length + ' depth readings',
  );
}
