import { ballAtFoot } from "./touches.js";
import { scenes } from "./story.js";
import { createField } from "./field.js";
import { clamp, shotSpec } from "../soccer/logic.js";

const $ = (id) => document.getElementById(id);
const shootButton = document.querySelector('#pad [data-key="Space"]');
const keys = new Set(),
  saveKey = "eastchester-chargers-v1";
const music = new Audio("/games-3d/sounds/music/soccer/kickoff.mp3");
music.loop = true;
music.volume = 0.16;
let muted = false,
  audio;
try {
  muted = localStorage.getItem("chargers-muted") === "true";
} catch {}
music.muted = muted;
$("mute").textContent = muted ? "Sound off" : "Sound on";
const dialogue = new Audio();
dialogue.preload = "none";
let voices = true;
try {
  voices = localStorage.getItem("chargers-voices") !== "off";
} catch {}
function stopLine() {
  dialogue.pause();
  dialogue.currentTime = 0;
}
function readLine() {
  if (muted || !voices || s.phase !== "intro") return;
  const take = s.index === 7 && s.choice === "gloves" ? 9 : s.index + 1;
  dialogue.src = "/games-3d/static/soccer_charger/audio/chapter-" + take + ".mp3";
  dialogue.volume = 0.84;
  dialogue.play().catch(() => {}); // Captions and field controls remain available.
}
function voiceSetting() {
  $("voices").textContent = voices ? "Voices on" : "Voices off";
  $("voices").setAttribute("aria-pressed", String(voices));
}
voiceSetting();
$("voices").onclick = () => {
  voices = !voices;
  try {
    localStorage.setItem("chargers-voices", voices ? "on" : "off");
  } catch {}
  voiceSetting();
  if (s.phase === "intro") panel();
  if (voices) readLine();
  else stopLine();
};
addEventListener("pagehide", stopLine);
function note(freq, end, duration) {
  if (muted || !audio) return;
  const o = audio.createOscillator(),
    v = audio.createGain(),
    t = audio.currentTime;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  v.gain.setValueAtTime(0.09, t);
  v.gain.exponentialRampToValueAtTime(0.001, t + duration);
  o.connect(v).connect(audio.destination);
  o.start(t);
  o.stop(t + duration);
}
function soundStart() {
  if (muted) return;
  audio ||= new AudioContext();
  audio.resume().catch(() => {});
  music.volume = scene().team === "Metrostarts" ? 0.085 : 0.16;
  music.play().catch(() => {});
}
let stored;
try {
  stored = JSON.parse(localStorage.getItem(saveKey));
} catch {}
const s = {
  index: Number.isInteger(stored?.index)
    ? clamp(stored.index, 0, scenes.length)
    : 0,
  choice: stored?.choice === "gloves" ? "gloves" : "bench",
  phase: "intro",
  time: 0,
  goals: 0,
};
const savedScene = scenes[s.index];
if (savedScene && ["play", "after"].includes(stored?.phase)) {
  s.phase = stored.phase;
  s.goals = Number.isInteger(stored.goals)
    ? clamp(stored.goals, 0, savedScene.goals || 1)
    : 0;
}
const scene = () => scenes[Math.min(s.index, scenes.length - 1)];
function save(phase = s.phase) {
  try {
    localStorage.setItem(
      saveKey,
      JSON.stringify({
        index: s.index,
        choice: s.choice,
        phase,
        goals: s.goals,
        gate: s.index === 0 && s.phase === "play" && s.gate,
      }),
    );
  } catch {}
}
function resetRun() {
  Object.assign(s, {
    x: 455,
    y: 255,
    keeper: 255,
    outcome: null,
    keeperRead: 0,
    wrongFoot: 0,
    defX: 628,
    defY: 255,
    receiver: finisher() || (scene().team === "Thunder" ? "Sami" : "Liv"),
    mateX: 610,
    mateY: 205,
    mateVX: 0,
    mateVY: 0,
    charge: null,
    aimY: 255,
    ball: null,
    pass: 0,
    chaseReturn: false,
    linked: false,
    gate: false,
    boostUsed: false,
    boost: 0,
    moving: false,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    stride: 0,
  });
}
function button(text, fn) {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  if (fn === readLine) b.dataset.replay = "true";
  $("actions").append(b);
}
function controls(text) {
  if ($("hint").textContent !== text) $("hint").textContent = text;
}
function finisher() {
  const c = scene();
  if (c.team === "Metrostarts" || (c.team === "Storm" && s.goals === 2))
    return "Sami";
  if (c.team === "Storm" && s.goals === 1) return "Liv";
  return null;
}
function objective() {
  if (scene().mode === "gate" && !s.gate)
    return "Dribble right between the orange cones.";
  if (scene().mode === "pass")
    return "Press E to pass to Liv and follow the return.";
  if (scene().mode === "duel")
    return "Dodge Liv and reach the box on the right. Run over the yellow bolt for three seconds of speed.";
  if (scene().team && s.x < 670)
    return "Shoot now with Space, or carry past the dashed line for a closer shot. E plays a one-two.";
  if (finisher())
    return (
      "Find " +
      finisher() +
      " in the upper channel. Dribble above the middle of the goal, then press E for the cross."
    );
  return "Line up with the right goal. Hold Space, aim with ↑ or ↓, then release to shoot.";
}
function pitchHud() {
  const c = scene();
  $("board").textContent = c.team
    ? "Chargers " + (c.start + s.goals) + " – " + c.away + " " + c.team
    : "Eastchester Chargers";
  $("location").textContent = c.label;
}
function panel() {
  document.body.dataset.phase = s.index === scenes.length ? "end" : s.phase;
  document.body.dataset.opening = String(s.index === 0);
  stopLine();
  music.volume = 0.16;
  keys.clear();
  s.charge = null;
  $("pad").hidden = s.phase !== "play";
  $("actions").replaceChildren();
  pitchHud();
  const c = scene();
  $("speaker").textContent =
    c.who + "  /  " + (c.who === "Matias" ? "Coach & Dad" : "Chargers");
  $("title").textContent = c.title;
  $("status").textContent = "FIELD NOTES";
  $("results").hidden = s.index !== scenes.length;
  if (s.index === scenes.length) {
    s.phase = "end";
    $("location").textContent = "Tournament record";
    $("board").textContent = "Eastchester · Full time";
    $("speaker").textContent = "Thomas · After the handshakes";
    $("title").textContent = "Same field next Saturday?";
    $("line").textContent =
      "Dad folds the little goals. Thomas spots Sami still wearing one glove. “Keep it on,” he says, rolling him the last orange. Sami catches it one-handed.";
    $("results").replaceChildren(
      ...scenes
        .filter((match) => match.team)
        .map((match) => {
          const row = document.createElement("li");
          const score = match.start + match.goals;
          const name = document.createElement("span");
          name.textContent = match.team;
          const result = document.createElement("strong");
          result.textContent =
            score + "–" + match.away + "  " + (score > match.away ? "W" : "L");
          row.append(name, result);
          return row;
        }),
    );
    controls("Tournament complete · 2 wins, 2 losses");
    music.pause();
    button("Play again", () => {
      s.index = 0;
      s.goals = 0;
      s.choice = "bench";
      s.phase = "intro";
      resetRun();
      save();
      panel();
    });
    return;
  }
  if (s.phase === "intro") {
    $("line").textContent =
      c.team === "Thunder" && s.choice === "gloves"
        ? "Thomas! Still want my lucky glove? Come on. One more run."
        : c.line;
    controls(
      c.mode === "choice"
        ? "↑ / ↓ choose · E to speak"
        : "Chapter " + (s.index + 1) + " of " + scenes.length,
    );
    if (c.mode === "choice") {
      button("Sit with Sami", () => choose("bench"));
      button("Ask about his gloves", () => choose("gloves"));
    } else button("Take the field  →", start);
    if (voices && !muted) button("Hear " + c.who, readLine);
  } else if (s.phase === "after") {
    $("speaker").textContent = "Touchline · " + c.label;
    $("line").textContent =
      c.mode === "choice"
        ? s.choice === "gloves"
          ? "“Can I try one?” Thomas asks. Sami hands over a glove. It smells so bad they both start laughing."
          : "Thomas sits beside him. For a while neither talks. Then Sami leans his shoulder into Thomas’s and says, “Save me a spot up front.”"
        : c.end;
    controls("Moment complete");
    button("Continue  →", advance);
  } else {
    $("status").textContent = "LIVE PLAY";
    button("Pause", togglePause);
    $("line").textContent = objective();
    controls(
      c.mode === "duel"
        ? "Beat Liv to the white line."
        : c.mode === "pass"
          ? "Find the green shirt on the wing."
          : "Arrows move and aim. The dotted line shows your shot.",
    );
  }
}
function start() {
  soundStart();
  s.phase = "play";
  resetRun();
  save();
  panel();
}
function choose(choice) {
  s.choice = choice;
  s.phase = "after";
  soundStart();
  music.pause();
  save();
  panel();
}
function advance() {
  s.index++;
  s.goals = 0;
  s.phase = "intro";
  resetRun();
  save();
  panel();
  if (s.phase === "intro") readLine();
}
function finish() {
  music.pause();
  s.phase = "after";
  s.moving = false;
  save();
  const loss = scene().team && scene().start + s.goals < scene().away;
  note(loss ? 510 : 460, loss ? 330 : 920, 0.26);
  panel();
}
function playPass(from, toX, toY, leg) {
  const metres = Math.hypot((toX - from.x) * 0.045, (toY - from.y) * 0.078);
  s.pass = leg;
  s.ball = {
    kind: "pass",
    x: from.x,
    y: from.y,
    ox: from.x,
    oy: from.y,
    toX,
    toY,
    duration: clamp(metres / (leg === 3 ? 18 : 16), 0.19, 0.76),
    elapsed: 0,
  };
}
function give() {
  if (s.ball?.kind === "loose") {
    s.chaseReturn = true;
    controls("Thomas is running onto the return.");
    return;
  }
  if (s.ball || s.pass || scene().mode === "duel") return;
  const crossing = finisher() && s.x >= 670;
  if (crossing && s.y > 249) {
    controls("Carry into the upper channel to open the cross.");
    return;
  }
  const foot = ballAtFoot(s);
  s.charge = null;
  playPass(
    foot,
    s.mateX + s.mateVX * 0.14,
    s.mateY + s.mateVY * 0.14,
    crossing ? 3 : 1,
  );
  controls(
    crossing
      ? "Cross to " + finisher() + "!"
      : "Give and go · keep running for the return.",
  );
  note(230, 120, 0.1);
}
function kick() {
  if (s.charge === null || s.ball) return;
  const contact = ballAtFoot(s);
  const power = s.charge;
  s.charge = null;
  const mode = scene().mode;
  const drill =
    (mode === "gate" && !s.gate) || mode === "duel" || mode === "pass";
  s.ball = {
    ...contact,
    kind: "shot",
    drill,
    hot: s.linked,
    power,
    fromX: contact.x,
    fromY: contact.y,
    targetY: s.aimY,
    speed: shotSpec(power).speed * (s.linked ? 25 : 19),
  };
  note(s.linked ? 650 : 200, 75, 0.18);
  controls(s.linked ? "LIGHTNING DRIVE!" : "Shot away!");
}
function retry(message) {
  const gateCleared = s.gate;
  resetRun();
  if (gateCleared) {
    s.gate = true;
    s.x = 559;
  }
  $("line").textContent = objective();
  controls(message);
}
function scored() {
  if (s.goals >= (scene().goals || 1)) {
    finish();
    return;
  }
  resetRun();
  save();
  $("line").textContent = objective();
  controls("Goal! Take the next attack.");
  note(440, 880, 0.22);
}
function update(dt) {
  if (s.phase === "paused") return;
  s.time += dt;
  if (s.phase !== "play") return;
  const c = scene();
  if (s.outcome) {
    const r = s.outcome;
    r.elapsed += dt;
    if (r.elapsed >= 0.6) {
      s.outcome = null;
      if (s.ball?.drill) {
        const result =
          r.kind === "goal"
            ? "In the net!"
            : r.kind === "save"
              ? "Saved."
              : "Just wide.";
        const next =
          c.mode === "gate"
            ? "Dribble through the gate, then shoot to finish practice."
            : objective();
        retry(result + " " + next);
      } else if (r.kind === "goal") scored();
      else
        retry(
          r.kind === "save"
            ? "Keeper save! Try the far corner or a one-two."
            : "Wide of the posts. Move up or down to aim.",
        );
    }
    return;
  }
  if (s.ball?.kind === "shot") {
    s.keeperRead += dt;
    if (s.keeperRead > 0.2) {
      const target = clamp(s.ball.targetY ?? s.ball.y, 225, 283);
      s.keeper += clamp(target - s.keeper, -18 * dt, 18 * dt);
    }
  } else {
    s.keeperRead = 0;
    const patrol = 254 + Math.sin(s.time * 1.55) * 27;
    s.keeper += clamp(patrol - s.keeper, -45 * dt, 45 * dt);
  }
  const patrolY =
    248 + Math.sin(s.time * (c.team === "Thunder" ? 2.1 : 1.45)) * 38;
  s.wrongFoot = Math.max(0, s.wrongFoot - dt);
  if (c.team) {
    // The defender closes on the carrier, then follows the outbound pass.
    const followsWing = s.pass === 1 || s.wrongFoot > 0;
    const pressing =
      s.x > (c.team === "Metrostarts" ? 508 : 535) &&
      s.x < 702 &&
      s.x < s.defX + 18;
    const closeSpeed = c.team === "Thunder" ? 61 : c.team === "Storm" ? 36 : 47;
    // Bite sideways on the pass. Chasing the winger all the way toward
    // goal would put the beaten defender ahead of the returning runner.
    const markX = followsWing
      ? Math.min(643, s.mateX - 18)
      : pressing
        ? s.x + 9
        : 628;
    const markY = followsWing ? s.mateY : pressing ? s.y : patrolY;
    s.defX += clamp(markX - s.defX, -dt * closeSpeed, dt * closeSpeed);
    s.defY += clamp(markY - s.defY, -dt * 37, dt * 37);
  } else s.defY = patrolY;
  let dx = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft")),
    dy = Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp"));

  if (dx || dy) s.chaseReturn = false;
  if (s.chaseReturn && s.ball?.kind === "loose") {
    const mx = (s.ball.x - s.x) * 0.045,
      mz = (s.ball.y - s.y) * 0.078;
    const length = Math.max(0.01, Math.hypot(mx, mz));
    dx = mx / length;
    dy = mz / length;
  }
  if (c.mode === "duel") {
    // Liv reads a run in her channel. An early cut leaves time to escape.
    const pressing = Math.abs(s.x - 628) < 75;
    s.defX += clamp((pressing ? s.x : 628) - s.defX, -dt * 48, dt * 48);
  }
  s.receiver = finisher() || (c.team === "Thunder" ? "Sami" : "Liv");
  if (c.team || c.mode === "pass") {
    const receiving = s.ball?.kind === "pass" && s.pass !== 2;
    const targetX = receiving
      ? s.ball.toX
      : finisher()
        ? 747 + Math.sin(s.time * 1.1) * 16
        : clamp(s.x + 128, 540, 806);
    const targetY = receiving
      ? s.ball.toY
      : finisher()
        ? 230 + Math.sin(s.time * 1.3) * 10
        : clamp(s.y - 51, 185, 280);
    s.mateVX = clamp((targetX - s.mateX) * 3, -99, 99);
    s.mateVY = clamp((targetY - s.mateY) * 3, -52, 52);
    s.mateX += s.mateVX * dt;
    s.mateY += s.mateVY * dt;
  }
  const wasOutside = s.x < 670;
  // Integrate in pitch metres so a diagonal cut and a touchline run have
  // the same top speed, despite the two different map scales.
  const free = s.charge === null && s.ball?.kind !== "shot";
  const speed = (s.boost > 0 ? 10.6 : 7.35) / Math.max(1, Math.hypot(dx, dy));
  const targetX = free ? dx * speed : 0,
    targetZ = free ? dy * speed : 0;
  const response = 1 - Math.exp(-dt * (dx || dy ? 17 : 28));
  s.vx = free ? s.vx + (targetX - s.vx) * response : 0;
  s.vy = free ? s.vy + (targetZ - s.vy) * response : 0;
  const oldX = s.x,
    oldY = s.y;
  s.x = clamp(s.x + (s.vx * dt) / 0.045, 65, 840);
  s.y = clamp(s.y + (s.vy * dt) / 0.078, 172, 350);
  const travelX = (s.x - oldX) * 0.045,
    travelZ = (s.y - oldY) * 0.078;
  const travel = Math.hypot(travelX, travelZ);
  s.moving = travel > dt * 0.2;
  if (s.moving) {
    s.facing = Math.atan2(-travelX, -travelZ);
    s.stride += travel;
  }
  if (c.team && wasOutside !== s.x < 670) $("line").textContent = objective();
  if (!s.boostUsed && Math.hypot(s.x - 635, s.y - 227) < 20) {
    s.boostUsed = true;
    s.boost = 3;
    controls("BOLT BOOTS · Burst of speed!");
    note(300, 900, 0.2);
  }
  s.boost = Math.max(0, s.boost - dt);
  if (
    c.mode === "gate" &&
    !s.gate &&
    Math.abs(s.x - 536) < 12 &&
    s.y > 230 &&
    s.y < 281
  ) {
    s.gate = true;
    save();
    $("line").textContent = objective();
    note(270, 520, 0.14);
  }
  if (
    (c.mode === "duel" || c.mode === "match") &&
    !s.ball &&
    s.wrongFoot === 0 &&
    Math.hypot(s.x - s.defX, s.y - s.defY) < 17
  ) {
    retry((c.team || "Liv") + " won the ball. Try the other side.");
    return;
  }
  if (c.mode === "duel" && s.x >= 790) {
    finish();
    return;
  }
  if (s.charge !== null) {
    s.charge = Math.min(1, s.charge + dt / 1.05);
    s.aimY = clamp(s.aimY + dy * dt * 83, 166, 351);
    $("power").value = s.charge;
    const placement =
      s.aimY < 211 || s.aimY > 296
        ? "Outside the post"
        : s.aimY < 235 || s.aimY > 272
          ? "Inside the corner"
          : "Center of goal";
    controls(
      (s.charge >= 1 ? "Full power" : "↑ ↓ aim") +
        " · " +
        placement +
        " · release to shoot",
    );
  }
  const b = s.ball;
  if (!b) return;
  if (b.kind === "pass") {
    b.elapsed += dt;
    const t = Math.min(1, b.elapsed / b.duration);
    b.x = b.ox + (b.toX - b.ox) * t;
    b.y = b.oy + (b.toY - b.oy) * t;
    if (t < 1) return;
    if (s.pass === 3) {
      s.pass = 0;
      s.ball = { x: b.x, y: b.y, kind: "shot", speed: 720, volley: true };
      controls(finisher() + " hits it first time!");
      note(350, 110, 0.12);
    } else if (s.pass === 1) {
      const seconds = clamp(
        Math.hypot((s.x - b.x) * 0.045, (s.y - b.y) * 0.078) / 16,
        0.19,
        0.68,
      );
      playPass(
        b,
        clamp(s.x + 7 + (s.vx * seconds) / 0.045, 65, 847),
        clamp(s.y + (s.vy * seconds) / 0.078, 172, 350),
        2,
      );
      note(300, 180, 0.08);
    } else {
      b.kind = "loose";
      s.pass = 0;
      controls(
        "Loose return · move to the marked ball or press E to run onto it.",
      );
    }
  } else if (b.kind === "loose") {
    if (Math.hypot((s.x - b.x) * 0.045, (s.y - b.y) * 0.078) < 0.88) {
      s.ball = null;
      s.chaseReturn = false;
      s.linked = true;
      s.wrongFoot = 3;
      controls("ONE–TWO · Lightning Drive ready!");
      if (c.mode === "pass") finish();
    }
  } else {
    const previousX = b.x;
    b.x += b.speed * dt;
    if (b.targetY !== undefined) {
      const t = clamp((b.x - b.fromX) / (887 - b.fromX), 0, 1);
      b.y = b.fromY + (b.targetY - b.fromY) * t;
    }
    const keeperPlane = 859;
    const crossingKeeper = previousX < keeperPlane && b.x >= keeperPlane;
    const gloveY =
      b.targetY === undefined
        ? b.y
        : b.fromY +
          ((b.targetY - b.fromY) * (keeperPlane - b.fromX)) / (887 - b.fromX);
    const saved =
      crossingKeeper &&
      Math.abs(gloveY - s.keeper) < (b.volley ? 5 : b.hot ? 6 : 13);
    if (saved || b.x >= 887) {
      b.x = saved ? keeperPlane : 887;
      if (saved) b.y = gloveY;
      const wide = !saved && (b.y < 211 || b.y > 296);
      const kind = wide ? "wide" : saved ? "save" : "goal";
      s.outcome = { kind, elapsed: 0 };
      s.moving = false;
      controls(
        kind === "goal"
          ? "GOAL · " + (b.volley ? finisher() : "Thomas")
          : kind === "save"
            ? "SAVED · the keeper gets a glove to it"
            : "WIDE · outside the post",
      );
      if (kind === "goal" && !b.drill) {
        s.goals++;
        pitchHud();
        // Reload at the whistle resumes the awarded possession or result card.
        save(s.goals >= (c.goals || 1) ? "after" : "play");
      }
      note(kind === "goal" ? 490 : 220, kind === "goal" ? 960 : 110, 0.23);
    }
  }
}
function togglePause() {
  if (s.phase === "play") {
    s.phase = "paused";
    document.body.dataset.phase = s.phase;
    keys.clear();
    s.charge = null;
    s.moving = false;
    s.vx = 0;
    s.vy = 0;
    music.pause();
    $("pad").hidden = true;
    $("status").textContent = "PAUSED";
    controls("E to return to the ball.");
    $("actions").replaceChildren();
    button("Resume", togglePause);
  } else if (s.phase === "paused") {
    s.phase = "play";
    soundStart();
    panel();
  }
}
function action(code, down) {
  if (!fieldReady) return;
  if (code === "Escape" && down) {
    togglePause();
    return;
  }
  if (code === "KeyE" && down) {
    if (s.phase === "play") {
      if (s.charge === null) give();
    } else
      (
        $("actions").querySelector("button:focus:not([data-replay])") ||
        $("actions").querySelector("button")
      )?.click();
    return;
  }
  if (
    s.phase === "intro" &&
    scene().mode === "choice" &&
    down &&
    ["ArrowDown", "ArrowUp"].includes(code)
  ) {
    const buttons = [...$("actions").querySelectorAll("button")];
    buttons[code === "ArrowDown" ? 1 : 0].focus();
    return;
  }
  if (s.phase !== "play") return;
  if (down && music.paused && !muted) soundStart();
  if (code === "Space") {
    if (down) {
      if (!s.ball) {
        s.charge = 0;
        s.aimY = s.y;
      }
    } else kick();
  }
  if (down) keys.add(code);
  else keys.delete(code);
}
function fieldKey(e) {
  return e.key === " " || e.key === "Spacebar" ? "Space" : e.code;
}
addEventListener("keydown", (e) => {
  const code = fieldKey(e);
  if (
    code === "Space" &&
    s.phase !== "play" &&
    e.target instanceof Element &&
    e.target.closest("button")
  )
    return;
  if (
    [
      "Space",
      "KeyE",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Escape",
    ].includes(code)
  ) {
    e.preventDefault();
    if (!e.repeat) action(code, true);
  }
});
addEventListener("keyup", (e) => action(fieldKey(e), false));
function suspendField() {
  keys.clear();
  stopLine();
  if (s.phase === "play" && fieldReady) togglePause();
}
addEventListener("blur", suspendField);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) suspendField();
});
for (const btn of $("pad").querySelectorAll("button")) {
  btn.onpointerdown = (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    action(btn.dataset.key, true);
  };
  btn.onpointerup = () => action(btn.dataset.key, false);
  btn.onpointercancel = () => {
    keys.delete(btn.dataset.key);
    if (btn.dataset.key === "Space") s.charge = null;
  };
}
$("mute").onclick = () => {
  muted = !muted;
  try {
    localStorage.setItem("chargers-muted", String(muted));
  } catch {}
  music.muted = muted;
  if (muted) stopLine();
  $("mute").textContent = muted ? "Sound off" : "Sound on";
  if (!muted && s.phase === "play") soundStart();
  if (s.phase === "intro") panel();
};
$("expand").hidden = !document.fullscreenEnabled;
$("expand").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    controls("Fullscreen is unavailable in this window.");
  }
};
document.addEventListener("fullscreenchange", () => {
  $("expand").setAttribute(
    "aria-label",
    document.fullscreenElement ? "Exit fullscreen" : "Enter fullscreen",
  );
});
let fieldReady = false;
async function boot() {
  try {
    const draw = await createField();
    fieldReady = true;
    resetRun();
    if (s.index === 0 && s.phase === "play" && stored?.gate === true) {
      s.gate = true;
      s.x = 559;
    }
    panel();
    let previous = performance.now();
    function frame(now) {
      const dt = Math.min(0.16, (now - previous) / 1000);
      previous = now;
      // A slower display still gets small collision and possession steps.
      let remaining = dt;
      while (remaining > 0) {
        const step = Math.min(remaining, 1 / 60);
        update(step);
        remaining -= step;
      }
      const charging = s.charge !== null;
      if (shootButton.getAttribute("aria-pressed") !== String(charging)) {
        shootButton.setAttribute("aria-pressed", String(charging));
        shootButton.textContent = charging ? "Release" : "Shoot";
      }
      $("power").hidden = !charging;
      draw(s, scene(), dt);
      requestAnimationFrame(frame);
    }
    frame(previous);
  } catch (error) {
    console.error(error);
    $("title").textContent = "The 3D field couldn't open";
    $("line").textContent = "Check that WebGL is enabled and reload the field.";
    button("Reload field", () => location.reload());
  }
}
boot();
