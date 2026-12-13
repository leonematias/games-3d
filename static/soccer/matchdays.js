import { createMatch, PITCH, placeDribble, stepMatch, yawToward } from './logic.js';

export const MATCHDAYS = [
  { number: 1, title: 'The breakaway', seconds: 50, score: [0, 0], objective: 'Score one goal', goalTarget: 1, tier: 0,
    owner: 'ren', spots: { ren: [4, -19], jun: [13, -10], kei: [-10, -8], kai: [-4, 8], riku: [-13, 5], daichi: [13, 8] } },
  { number: 2, title: 'Protect the lead', seconds: 60, score: [1, 0], objective: 'Finish ahead', tier: 0,
    owner: 'kai', spots: { ren: [1, 9], kai: [2, 2], riku: [-10, 6], jun: [8, 8] } },
  { number: 3, title: 'Under pressure', seconds: 75, score: [1, 1], objective: 'Hold the draw or win', allowDraw: true, tier: 1,
    owner: 'riku', spots: { ren: [-6, 17], riku: [-10, 12], kai: [2, 9], kei: [-12, 5] } },
  { number: 4, title: 'Find the equaliser', seconds: 90, score: [0, 1], objective: 'Draw or better', allowDraw: true, tier: 1,
    owner: 'jun', spots: { ren: [1, -5], jun: [12, -8], kai: [4, 3], daichi: [8, -14] } },
  { number: 5, title: 'Turn it around', seconds: 105, score: [1, 2], objective: 'Come back and win', tier: 2,
    owner: 'ren', spots: { ren: [-11, 8], kei: [-13, -1], jun: [6, -3] } },
  { number: 6, title: 'The decider', seconds: 150, score: [0, 0], objective: 'Win the final match', tier: 2,
    owner: 'ren', spots: {} },
];

const CUP_IDS = ['harbor-friendly', 'rival-cup', 'sky-final'];
const SAVE_KEY = 'soccer-matchdays-completed-v1';

export function createMatchday(day, cups) {
  const base = cups.find(cup => cup.id === CUP_IDS[day.tier]);
  const match = createMatch({ ...base, challenge: true, firstTo: Infinity }, day.number);
  match.matchday = day;
  match.remaining = day.seconds;
  match.phase = 'play';
  match.phaseTime = 0;
  [match.scoreHome, match.scoreAway] = day.score;
  for (const player of match.players) {
    const spot = day.spots[player.id];
    if (spot) [player.x, player.z] = spot;
  }
  const holder = match.players.find(p => p.id === day.owner);
  const ren = match.players.find(p => p.human);
  holder.yaw = yawToward(holder, { x: -2.4, z: holder.team === 'home' ? -PITCH.halfL : PITCH.halfL });
  if (holder !== ren) ren.yaw = yawToward(ren, holder);
  match.ball.owner = holder.id;
  placeDribble(match, holder);
  return match;
}

// Match physics accepts at most 50 ms per step. Share the subdivision with the
// live loop so a save or goal can start a replay between two physics steps.
export function* matchdaySteps(elapsed) {
  if (!Number.isFinite(elapsed)) return;
  while (elapsed > 1e-9) {
    const step = Math.min(0.05, elapsed);
    yield step;
    elapsed -= step;
  }
}

export function stepMatchday(match, input, dt, replaying = false) {
  let controls = input;
  for (const slice of matchdaySteps(dt)) {
    if (match.phase === 'end' || (replaying && match.phase === 'play')) break;
    const playing = match.phase === 'play';
    const step = playing ? Math.min(slice, match.remaining) : slice;
    stepMatch(match, controls, step);
    if (playing) {
      match.remaining -= step;
      // Count any goal from the final physics step before resolving the objective.
      const goalTarget = match.matchday.goalTarget;
      const targetMet = goalTarget !== undefined && match.scoreHome >= goalTarget;
      const expired = match.remaining < 1e-8;
      if (expired) match.remaining = 0;
      if (targetMet && match.phase === 'goal' && !expired) {
        match.pendingEnd = 'home';
      } else if (expired || targetMet) {
        match.phase = 'end';
        match.winner = targetMet || match.scoreHome > match.scoreAway ? 'home'
          : match.scoreHome < match.scoreAway ? 'away' : 'draw';
      }
    }
    if (controls === input && input && dt > slice) {
      // Held controls persist. Press and release edges belong to the first step.
      controls = { forward: input.forward, turn: input.turn, sprint: input.sprint, shootHeld: input.shootHeld };
    }
  }
  return match;
}

export function clearedMatchday(match) {
  return match.phase === 'end' && (match.winner === 'home' || (match.winner === 'draw' && !!match.matchday.allowDraw));
}

export function loadCompleted() {
  try {
    const count = Number(localStorage.getItem(SAVE_KEY));
    return Number.isInteger(count) && count >= 0 && count <= MATCHDAYS.length ? count : 0;
  } catch { return 0; }
}

export function saveCompleted(count) {
  const completed = Math.max(count, loadCompleted());
  try { localStorage.setItem(SAVE_KEY, String(completed)); } catch { /* Keep session progress in memory. */ }
  return completed;
}
