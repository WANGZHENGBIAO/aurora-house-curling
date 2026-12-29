// Aurora House curling: match flow, input, AI turns and demo screenshot states.
import { SHEET, TEAMS, MATCH, PHYSICS, SHOT_PRESETS, weightToSpeed } from "./config.js";
import { makeStone, stepPhysics, previewPath, stoneSpeed, inFreeGuardZone } from "./physics.js";
import { scoreEnd, nextHammer, chooseAiShot } from "./ai.js";
import { draw, VIEW, BUTTONS, WEIGHT_BAR, screenToWorld } from "./render.js";
import { ensureAudio, setSlideLevel, clack, chime, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);
const demoShot = params.get("shot");

const state = {
  phase: "title", stones: [], delivered: null, trail: [], particles: [],
  score: [0, 0], end: 1, hammer: 0, thrown: [0, 0], turnTeam: 0,
  sweeping: false, message: "Welcome to Aurora House.", lastResult: null,
  time: 0, cameraX: 44, aiTimer: 0, aiShot: null, snapshot: null, thrownBefore: 0, fast: false,
};
const ui = { weight: SHOT_PRESETS.draw.weight, curl: 1, preset: "draw",
             aimY: -2.2, preview: null, muted: false };
let pointerDown = false, spaceDown = false, lastFrame = performance.now();

function say(message) { state.message = message; statusEl.textContent = message; }
function firstThrower() { return 1 - state.hammer; }
function resetMatch() {
  state.score = [0, 0]; state.end = 1; state.hammer = 0; state.lastResult = null;
  startEnd();
  say("New match. You hold the hammer in end 1 — Teal throws first.");
}
function startEnd() {
  state.stones = []; state.delivered = null; state.trail = []; state.particles = [];
  state.thrown = [0, 0]; state.turnTeam = firstThrower();
  state.phase = state.turnTeam === 0 ? "aim" : "aiThink";
  state.aiTimer = 1100;
  refreshPreview();
}
function aimAngle() { return Math.atan2(ui.aimY, SHEET.houseX - SHEET.hackX); }
function refreshPreview() {
  ui.preview = state.phase === "aim" && state.turnTeam === 0
    ? previewPath(state.stones, { team: 0, angle: aimAngle(), speed: weightToSpeed(ui.weight), curl: ui.curl })
    : null;
}
function throwStone(team, angle, speed, curl, label) {
  state.snapshot = new Map(state.stones.map(s => [s.id, { x: s.x, y: s.y, removed: s.removed }]));
  state.thrownBefore = state.thrown[0] + state.thrown[1];
  const stone = makeStone(team, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * speed; stone.vy = Math.sin(angle) * speed;
  stone.spin = curl; stone.moving = true;
  state.stones.push(stone); state.delivered = stone;
  state.thrown[team]++; state.trail = []; state.phase = "sliding";
  say(`${TEAMS[team].name} throws ${label ? "a " + label.toLowerCase() : ""} — ${team === 0 ? "hold to sweep!" : "watch the curl…"}`);
  ensureAudio();
}
function playerThrow() {
  if (state.phase !== "aim" || state.turnTeam !== 0) return;
  throwStone(0, aimAngle(), weightToSpeed(ui.weight), ui.curl, SHOT_PRESETS[ui.preset].label);
}
function settleThrow() {
  const stone = state.delivered;
  state.sweeping = false; setSlideLevel(0, false);
  // Free-guard rule: in the first four stones, an opponent guard in the free
  // guard zone may not be removed — restore the sheet and remove the throw.
  let foul = false;
  if (state.thrownBefore < 4 && state.snapshot) {
    for (const s of state.stones) {
      const before = state.snapshot.get(s.id);
      if (before && !before.removed && s.removed && s.team !== stone.team &&
          inFreeGuardZone({ x: before.x, y: before.y })) foul = true;
    }
  }
  if (foul) {
    for (const s of state.stones) {
      const before = state.snapshot.get(s.id);
      if (before) { s.x = before.x; s.y = before.y; s.removed = before.removed; s.vx = s.vy = 0; s.moving = false; }
    }
    stone.removed = true;
    say("Free-guard foul! Guards are protected early — stones restored, throw removed.");
  } else if (!stone.removed && !stone.touched && stone.x < SHEET.farHogX) {
    stone.removed = true;
    say("Hogged! The stone never crossed the far hog line, so it comes off.");
  } else if (stone.removed) {
    say("That one slid out of play.");
  } else {
    const counting = scoreEnd(state.stones);
    say(counting.points ? `${TEAMS[counting.team].name} is counting ${counting.points}.`
                        : "No stone counting yet — the house is open.");
  }
  state.delivered = null;
  if (state.thrown[0] >= MATCH.stonesPerEnd && state.thrown[1] >= MATCH.stonesPerEnd) {
    finishEnd(); return;
  }
  state.turnTeam = 1 - state.turnTeam;
  if (state.turnTeam === 1) { state.phase = "aiThink"; state.aiTimer = 1000; }
  else { state.phase = "aim"; refreshPreview(); }
}
function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastResult = result;
  if (result.points) state.score[result.team] += result.points;
  state.hammer = nextHammer(result.team, state.hammer);
  chime(result.team === 0);
  if (state.end >= MATCH.ends) {
    state.phase = "matchOver";
    say(`Match over: Amber ${state.score[0]}, Teal ${state.score[1]}.`);
  } else {
    state.end++; state.phase = "endSummary";
    say(result.points ? `${TEAMS[result.team].name} scores ${result.points}. Hammer to ${TEAMS[state.hammer].name}.`
                      : `Blank end. ${TEAMS[state.hammer].name} keeps the hammer.`);
  }
}
function advance() {
  if (state.phase === "title") { resetMatch(); }
  else if (state.phase === "endSummary") { startEnd(); say(`End ${state.end}. ${TEAMS[firstThrower()].name} throws first; hammer with ${TEAMS[state.hammer].name}.`); }
  else if (state.phase === "matchOver") { resetMatch(); }
}

// ---- Input ---------------------------------------------------------------
function toView(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  const ox = (rect.width - VIEW.w * scale) / 2, oy = (rect.height - VIEW.h * scale) / 2;
  return { x: (event.clientX - rect.left - ox) / scale, y: (event.clientY - rect.top - oy) / scale };
}
function hitButton(p) {
  return BUTTONS.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
}
function setPreset(id) {
  ui.preset = id; ui.weight = SHOT_PRESETS[id].weight; refreshPreview();
  say(`${SHOT_PRESETS[id].label}: ${SHOT_PRESETS[id].blurb}. Adjust weight and aim, then throw.`);
}
canvas.addEventListener("pointermove", (event) => {
  const p = toView(event);
  if (state.phase === "aim" && p.x < 900) {
    const world = screenToWorld(p.x, p.y);
    ui.aimY = Math.max(-6.5, Math.min(6.5, world.y));
    refreshPreview();
  }
  if (pointerDown && p.x >= WEIGHT_BAR.x && p.x <= WEIGHT_BAR.x + WEIGHT_BAR.w &&
      p.y >= WEIGHT_BAR.y - 12 && p.y <= WEIGHT_BAR.y + WEIGHT_BAR.h + 12) {
    ui.weight = Math.max(30, Math.min(100, (p.x - WEIGHT_BAR.x) / WEIGHT_BAR.w * 100));
    refreshPreview();
  }
});
canvas.addEventListener("pointerdown", (event) => {
  ensureAudio(); pointerDown = true;
  const p = toView(event), btn = hitButton(p);
  if (state.phase === "title" || state.phase === "endSummary" || state.phase === "matchOver") {
    if (!btn || btn.id === "restart") { advance(); return; }
  }
  if (!btn) {
    if (p.x >= WEIGHT_BAR.x && p.x <= WEIGHT_BAR.x + WEIGHT_BAR.w &&
        p.y >= WEIGHT_BAR.y - 12 && p.y <= WEIGHT_BAR.y + WEIGHT_BAR.h + 12) {
      ui.weight = Math.max(30, Math.min(100, (p.x - WEIGHT_BAR.x) / WEIGHT_BAR.w * 100));
      refreshPreview();
    }
    return;
  }
  if (btn.id in SHOT_PRESETS) setPreset(btn.id);
  else if (btn.id === "curlLeft") { ui.curl = -1; refreshPreview(); }
  else if (btn.id === "curlRight") { ui.curl = 1; refreshPreview(); }
  else if (btn.id === "throw") playerThrow();
  else if (btn.id === "restart") resetMatch();
  else if (btn.id === "mute") { ui.muted = toggleMute(); }
});
addEventListener("pointerup", () => { pointerDown = false; });
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  ui.weight = Math.max(30, Math.min(100, ui.weight - Math.sign(event.deltaY) * 1.5));
  refreshPreview();
}, { passive: false });
addEventListener("keydown", (event) => {
  if (event.repeat) return;
  ensureAudio();
  const key = event.key.toLowerCase();
  if (key === " ") {
    event.preventDefault(); spaceDown = true;
    if (state.phase === "aim") playerThrow();
    else advance();
  } else if (key === "arrowleft" || key === "a") { ui.curl = -1; refreshPreview(); }
  else if (key === "arrowright" || key === "d") { ui.curl = 1; refreshPreview(); }
  else if (key === "arrowup" || key === "w") { ui.weight = Math.min(100, ui.weight + 1.5); refreshPreview(); }
  else if (key === "arrowdown" || key === "s") { ui.weight = Math.max(30, ui.weight - 1.5); refreshPreview(); }
  else if (key === "1") setPreset("guard");
  else if (key === "2") setPreset("draw");
  else if (key === "3") setPreset("takeout");
  else if (key === "f") { state.fast = !state.fast; say(state.fast ? "Fast-forward on." : "Normal speed."); }
  else if (key === "m") { ui.muted = toggleMute(); }
  else if (key === "r") resetMatch();
});
addEventListener("keyup", (event) => { if (event.key === " ") spaceDown = false; });

// ---- Demo states for screenshots (real renders of this same code) --------
function place(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y); s.angle = angle; state.stones.push(s); return s;
}
function demoSetup(kind) {
  state.score = [4, 3]; state.end = 3; state.hammer = 0;
  state.thrown = [5, 6]; state.turnTeam = 0;
  place(1, SHEET.houseX - 5.8, -0.9, 2.1);            // Teal guard
  place(0, SHEET.houseX - 1.1, 0.75, 0.4);            // Amber counting
  place(1, SHEET.houseX + 1.7, -1.5, 1.2);            // Teal in house
  place(0, SHEET.houseX + 0.9, 1.45, 2.8);             // Amber in house
  place(1, SHEET.houseX - 3.1, 2.6, 0.9);
  place(0, SHEET.houseX - 6.9, 1.6, 1.7);             // Amber guard
  state.trail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    state.trail.push({ x: 34 + t * 34, y: -2.6 + Math.sin(t * 2.4) * 1.5 + t * 2.2 });
  }
  if (kind === "aim") {
    state.phase = "aim"; ui.preset = "draw"; ui.weight = 77; ui.curl = 1; ui.aimY = -1.9;
    say("End 3, you hold the hammer. Draw around the guard — the dotted line shows the curl.");
    refreshPreview();
  } else if (kind === "sweep") {
    state.phase = "sliding"; state.sweeping = true; state.turnTeam = 0;
    const s = place(0, 62, -0.7, 0.8); s.moving = true; s.vx = 6; s.spin = 1;
    state.delivered = s; state.thrown = [6, 6];
    say("Sweeping hard — the brush trail polishes the ice so the stone runs farther and straighter.");
  } else if (kind === "end") {
    state.phase = "endSummary"; state.end = 4; state.score = [6, 3]; state.hammer = 1;
    state.thrown = [8, 8]; state.lastResult = { team: 0, points: 2 };
    say("Amber scores 2. Hammer passes to Teal for the final end.");
  } else {
    state.phase = "title"; state.score = [0, 0]; state.end = 1; state.thrown = [0, 0];
    say("Welcome to Aurora House.");
  }
}
if (demoShot) demoSetup(demoShot);

// ---- Main loop -------------------------------------------------------------
function frame(now) {
  const rawDt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now; state.time = now;
  const frozen = Boolean(demoShot);
  // Camera: house end while aiming, following the stone while it slides.
  const cameraTarget = state.phase === "sliding" && state.delivered
    ? Math.max(0, Math.min(44, state.delivered.x - 16)) : 44;
  state.cameraX += (cameraTarget - state.cameraX) * Math.min(1, rawDt * (frozen ? 100 : 2.2));
  if (!frozen) {
    if (state.phase === "aiThink") {
      state.aiTimer -= rawDt * 1000;
      if (state.aiTimer <= 0) {
        const shot = chooseAiShot(state);
        state.aiShot = shot;
        throwStone(1, shot.angle, shot.speed, shot.curl, shot.label);
      }
    } else if (state.phase === "sliding" && state.delivered) {
      const aiSweep = state.delivered.team === 1 && state.aiShot &&
        (state.aiShot.kind === "draw" || state.aiShot.kind === "guard" || state.aiShot.kind === "freeze") &&
        state.delivered.x > 52 && stoneSpeed(state.delivered) < 7 && !state.delivered.touched;
      state.sweeping = state.delivered.team === 0 ? (pointerDown || spaceDown) : aiSweep;
      const dt = rawDt * PHYSICS.timeScale * (state.fast ? 2.1 : 1);
      const hits = stepPhysics(state.stones, state.delivered, dt, state.sweeping);
      hits.forEach(clack);
      setSlideLevel(stoneSpeed(state.delivered) / 22, state.sweeping);
      if (state.sweeping && !state.delivered.removed) {
        const last = state.trail[state.trail.length - 1];
        if (!last || Math.hypot(last.x - state.delivered.x, last.y - state.delivered.y) > 0.7) {
          state.trail.push({ x: state.delivered.x, y: state.delivered.y });
        }
        for (let i = 0; i < 3; i++) {
          state.particles.push({ x: state.delivered.x + (Math.random() - 0.5) * 2,
            y: state.delivered.y + (Math.random() - 0.5) * 2.4,
            life: 0.9, size: 1.5 + Math.random() * 2.5 });
        }
      }
      if (!state.stones.some(s => s.moving && !s.removed)) settleThrow();
    }
    state.particles = state.particles.filter(p => (p.life -= rawDt * 1.4) > 0);
  }
  // Fit the 1280x800 stage into the window, letterboxed.
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = innerWidth, h = innerHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const scale = Math.min(w / VIEW.w, h / VIEW.h) * dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#071522"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  draw(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
