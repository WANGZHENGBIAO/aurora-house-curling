// All drawing: aurora backdrop, perspective sheet, house, stones, brush
// trail, aim preview, scoreboard (end / hammer / score) and control panel.
import { SHEET, TEAMS, MATCH, SHOT_PRESETS } from "./config.js";
import { scoreEnd } from "./ai.js";

export const VIEW = { w: 1280, h: 800 };
const SHEET_BOX = { x0: 46, x1: 892, cy: 362, half: 132 };
const VIEW_SPAN = 50; // world units across the main (house-end) view
let cameraX = 44; // left edge of the main view, follows the delivered stone
export const BUTTONS = [
  { id: "guard", x: 928, y: 300, w: 100, h: 44 },
  { id: "draw", x: 1038, y: 300, w: 100, h: 44 },
  { id: "takeout", x: 1148, y: 300, w: 104, h: 44 },
  { id: "curlLeft", x: 928, y: 452, w: 158, h: 42 },
  { id: "curlRight", x: 1094, y: 452, w: 158, h: 42 },
  { id: "throw", x: 928, y: 512, w: 324, h: 58 },
  { id: "restart", x: 928, y: 716, w: 158, h: 40 },
  { id: "mute", x: 1094, y: 716, w: 158, h: 40 },
];
export const WEIGHT_BAR = { x: 928, y: 398, w: 324, h: 18 };

export function worldToScreen(x, y) {
  return { x: SHEET_BOX.x0 + (x - cameraX) / VIEW_SPAN * (SHEET_BOX.x1 - SHEET_BOX.x0),
           y: SHEET_BOX.cy + (y / SHEET.halfWidth) * SHEET_BOX.half, half: SHEET_BOX.half };
}
export function screenToWorld(sx, sy) {
  return { x: cameraX + (sx - SHEET_BOX.x0) / (SHEET_BOX.x1 - SHEET_BOX.x0) * VIEW_SPAN,
           y: ((sy - SHEET_BOX.cy) / SHEET_BOX.half) * SHEET.halfWidth };
}
function stoneRadii() { return { rx: 16, ry: 14 }; }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

function drawBackdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, "#06182b"); g.addColorStop(0.55, "#0a2a44"); g.addColorStop(1, "#071522");
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Aurora ribbons and stars over the rink.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 16) {
      const y = 34 + band * 26 + Math.sin(x / 210 + time / 2600 + band * 1.7) * 17;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ["rgba(64,255,190,0.20)", "rgba(80,180,255,0.16)", "rgba(190,120,255,0.12)"][band];
    ctx.lineWidth = 22 - band * 5; ctx.lineCap = "round"; ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % VIEW.w, y = (i * 67.7) % 150;
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 16; ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function sheetPolygon(ctx) {
  const a = worldToScreen(cameraX, -SHEET.halfWidth), b = worldToScreen(cameraX + VIEW_SPAN, -SHEET.halfWidth);
  const c = worldToScreen(cameraX + VIEW_SPAN, SHEET.halfWidth), d = worldToScreen(cameraX, SHEET.halfWidth);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
}
function verticalLine(ctx, worldX, color, width) {
  const top = worldToScreen(worldX, -SHEET.halfWidth), bot = worldToScreen(worldX, SHEET.halfWidth);
  ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(bot.x, bot.y);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}
function drawSheet(ctx) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 28; ctx.shadowOffsetY = 10;
  sheetPolygon(ctx);
  const g = ctx.createLinearGradient(SHEET_BOX.x0, 0, SHEET_BOX.x1, 0);
  g.addColorStop(0, "#cfe6f2"); g.addColorStop(0.5, "#eaf6fc"); g.addColorStop(1, "#d8edf8");
  ctx.fillStyle = g; ctx.fill(); ctx.restore();
  ctx.save(); sheetPolygon(ctx); ctx.clip();
  // Pebbled ice speckle (deterministic so it never shimmers).
  ctx.fillStyle = "rgba(120,170,200,0.20)";
  for (let i = 0; i < 700; i++) {
    const x = SHEET_BOX.x0 + ((i * 389.7) % (SHEET_BOX.x1 - SHEET_BOX.x0));
    const y = 232 + ((i * 211.3) % 262);
    ctx.fillRect(x, y, 2.2, 1.4);
  }
  // House rings, drawn as perspective ellipses.
  const centre = worldToScreen(SHEET.houseX, 0);
  const ringColors = ["#1d4e9e", "#ffffff", "#d63a4e", "#ffffff"];
  SHEET.rings.forEach((ring, i) => {
    const rx = ring * (SHEET_BOX.x1 - SHEET_BOX.x0) / VIEW_SPAN;
    const ry = ring / SHEET.halfWidth * centre.half;
    ctx.beginPath(); ctx.ellipse(centre.x, centre.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i]; ctx.fill();
    ctx.strokeStyle = "rgba(20,60,100,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  });
  // Centre line, hog lines, tee and back lines, hacks.
  const cl0 = worldToScreen(0, 0), cl1 = worldToScreen(SHEET.length, 0);
  ctx.beginPath(); ctx.moveTo(cl0.x, cl0.y); ctx.lineTo(cl1.x, cl1.y);
  ctx.strokeStyle = "rgba(29,78,158,0.45)"; ctx.lineWidth = 2; ctx.stroke();
  verticalLine(ctx, SHEET.nearHogX, "rgba(214,58,78,0.75)", 5);
  verticalLine(ctx, SHEET.farHogX, "rgba(214,58,78,0.85)", 6);
  verticalLine(ctx, SHEET.houseX, "rgba(29,78,158,0.55)", 2);
  verticalLine(ctx, SHEET.backX, "rgba(29,78,158,0.7)", 3);
  text(ctx, "HOG LINE", worldToScreen(SHEET.farHogX, 0).x, worldToScreen(SHEET.farHogX, -SHEET.halfWidth).y - 12, 12, "#ffd7dd", "center", 800);
  text(ctx, "THE HOUSE", centre.x, centre.y - SHEET.rings[0] / SHEET.halfWidth * centre.half - 16, 13, "#1d4e9e", "center", 900);
  for (const side of [-1, 1]) {
    const hack = worldToScreen(SHEET.hackX, side * 0.85);
    ctx.fillStyle = "#274b63"; roundRect(ctx, hack.x - 12, hack.y - 4, 24, 8, 3); ctx.fill();
  }
  ctx.restore();
  sheetPolygon(ctx); ctx.strokeStyle = "rgba(160,215,245,0.8)"; ctx.lineWidth = 3; ctx.stroke();
}

function drawStone(ctx, stone, counting) {
  const p = worldToScreen(stone.x, stone.y), { rx, ry } = stoneRadii(stone.x);
  const team = TEAMS[stone.team];
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + ry * 0.55, rx, ry * 0.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(30,70,100,0.30)"; ctx.fill();
  if (counting) {
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx + 6, ry + 5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 3.5; ctx.stroke();
  }
  const g = ctx.createRadialGradient(p.x - rx * 0.35, p.y - ry * 0.4, 2, p.x, p.y, rx);
  g.addColorStop(0, "#fdfdfd"); g.addColorStop(0.55, "#c9d4da"); g.addColorStop(1, "#77858e");
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "#4c5a63"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(90,110,122,0.55)"; ctx.lineWidth = 2; ctx.stroke();
  // Coloured handle, rotated by the stone's spin.
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(stone.angle); ctx.scale(1, 0.72);
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.52, Math.PI * 0.95, Math.PI * 2.05);
  ctx.strokeStyle = team.color; ctx.lineWidth = rx * 0.34; ctx.lineCap = "round"; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.20, 0, Math.PI * 2); ctx.fillStyle = team.dark; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(p.x - rx * 0.38, p.y - ry * 0.42, rx * 0.22, ry * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fill();
}

function drawBrushTrail(ctx, state) {
  ctx.save(); sheetPolygon(ctx); ctx.clip();
  if (state.trail.length > 1) {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const [width, style] of [[17, "rgba(255,255,255,0.30)"], [9, "rgba(255,255,255,0.55)"]]) {
      ctx.beginPath();
      state.trail.forEach((pt, i) => {
        const p = worldToScreen(pt.x, pt.y);
        i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke();
    }
  }
  for (const particle of state.particles) {
    const p = worldToScreen(particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, particle.size, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Two sweepers with brushes flanking the delivered stone while sweeping.
  if (state.sweeping && state.delivered && !state.delivered.removed) {
    const s = state.delivered;
    for (const side of [-1, 1]) {
      const base = worldToScreen(s.x + 1.5, s.y + side * 1.25);
      const sway = Math.sin(state.time / 55 + side) * 7;
      ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(base.x + sway, base.y - 34); ctx.lineTo(base.x, base.y); ctx.stroke();
      ctx.fillStyle = side < 0 ? TEAMS[s.team].color : TEAMS[s.team].dark;
      roundRect(ctx, base.x - 13, base.y - 3, 26, 9, 3); ctx.fill();
      ctx.beginPath(); ctx.arc(base.x + sway, base.y - 42, 8, 0, Math.PI * 2);
      ctx.fillStyle = "#f2c79b"; ctx.fill();
      ctx.beginPath(); ctx.arc(base.x + sway, base.y - 46, 8, Math.PI, Math.PI * 2);
      ctx.fillStyle = TEAMS[s.team].dark; ctx.fill();
    }
    const label = worldToScreen(s.x, s.y);
    text(ctx, "SWEEPING!", label.x, label.y - 58, 17, "#0a4d8f", "center", 900);
  }
}

function drawPreview(ctx, state, ui) {
  if (!ui.preview || state.phase !== "aim") return;
  ctx.save(); sheetPolygon(ctx); ctx.clip();
  ctx.fillStyle = "rgba(10,60,100,0.85)";
  ui.preview.points.forEach((pt, i) => {
    if (i % 2) return;
    const p = worldToScreen(pt.x, pt.y);
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
  });
  const rest = worldToScreen(ui.preview.rest.x, ui.preview.rest.y);
  ctx.beginPath(); ctx.ellipse(rest.x, rest.y, 17, 12, 0, 0, Math.PI * 2);
  ctx.strokeStyle = ui.preview.removed ? "#d63a4e" : "#0a7a4d"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, ui.preview.removed ? "OUT" : "RESTS HERE", rest.x - 44, rest.y - 30, 12,
       ui.preview.removed ? "#a1122a" : "#063d28", "center", 900);
  ctx.restore();
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = "rgba(4,22,38,0.88)"; roundRect(ctx, 24, 18, 1232, 76, 16); ctx.fill();
  ctx.strokeStyle = "rgba(120,220,255,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, "AURORA HOUSE", 48, 48, 27, "#ffffff", "left", 900);
  text(ctx, "C U R L I N G", 50, 76, 13, "#8fd8ff", "left", 800);
  // Score, end and hammer — always on screen.
  const cx = 640;
  text(ctx, TEAMS[0].name.toUpperCase(), cx - 150, 42, 16, TEAMS[0].light, "center", 900);
  text(ctx, TEAMS[1].name.toUpperCase(), cx + 150, 42, 16, TEAMS[1].light, "center", 900);
  text(ctx, String(state.score[0]), cx - 150, 72, 34, "#ffffff", "center", 900);
  text(ctx, "—", cx, 72, 26, "#8fd8ff", "center", 900);
  text(ctx, String(state.score[1]), cx + 150, 72, 34, "#ffffff", "center", 900);
  for (const team of [0, 1]) {
    const x = cx + (team === 0 ? -150 : 150);
    ctx.beginPath(); ctx.arc(x - 62, 42, 9, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[team].color; ctx.fill();
    if (state.hammer === team) text(ctx, "HAMMER", x, 90, 11, "#ffd23e", "center", 900);
  }
  text(ctx, `END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, 1010, 44, 21, "#ffffff", "center", 900);
  const counting = scoreEnd(state.stones);
  const countLabel = counting.points
    ? `Counting: ${TEAMS[counting.team].name} × ${counting.points}` : "Counting: none yet";
  text(ctx, countLabel, 1010, 74, 15, "#bfe2ff", "center", 700);
}

function drawPanel(ctx, state, ui) {
  ctx.fillStyle = "rgba(4,22,38,0.88)"; roundRect(ctx, 908, 112, 348, 664, 16); ctx.fill();
  ctx.strokeStyle = "rgba(120,220,255,0.30)"; ctx.lineWidth = 1.5; ctx.stroke();
  const turn = state.turnTeam;
  text(ctx, state.phase === "aim" ? (turn === 0 ? "YOUR THROW" : "TEAL TO THROW")
       : state.phase === "sliding" ? (state.sweeping ? "SWEEP!" : "STONE SLIDING…")
       : state.phase === "aiThink" ? "TEAL SKIP THINKING…" : "AURORA HOUSE",
       1082, 142, 21, turn === 0 ? TEAMS[0].light : TEAMS[1].light, "center", 900);
  // Stones remaining this end, per team.
  TEAMS.forEach((team, t) => {
    const y = 182 + t * 34;
    text(ctx, team.short, 936, y, 14, team.light, "left", 900);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.beginPath(); ctx.arc(992 + i * 31, y, 10, 0, Math.PI * 2);
      ctx.fillStyle = i < MATCH.stonesPerEnd - state.thrown[t] ? team.color : "rgba(255,255,255,0.14)";
      ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1; ctx.stroke();
    }
  });
  text(ctx, "SHOT TYPE", 928, 272, 13, "#8fd8ff", "left", 900);
  for (const btn of BUTTONS.slice(0, 3)) {
    const preset = SHOT_PRESETS[btn.id], active = ui.preset === btn.id;
    ctx.fillStyle = active ? "#ff9f2e" : "rgba(255,255,255,0.10)";
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.fill();
    text(ctx, preset.label, btn.x + btn.w / 2, btn.y + btn.h / 2, 16, active ? "#231300" : "#ffffff", "center", 900);
  }
  text(ctx, SHOT_PRESETS[ui.preset].blurb, 1082, 362, 14, "#bfe2ff", "center", 600);
  // Weight bar with preset markers.
  text(ctx, `WEIGHT  ${Math.round(ui.weight)}`, 928, 384, 13, "#8fd8ff", "left", 900);
  ctx.fillStyle = "rgba(255,255,255,0.14)"; roundRect(ctx, WEIGHT_BAR.x, WEIGHT_BAR.y, WEIGHT_BAR.w, WEIGHT_BAR.h, 9); ctx.fill();
  const grad = ctx.createLinearGradient(WEIGHT_BAR.x, 0, WEIGHT_BAR.x + WEIGHT_BAR.w, 0);
  grad.addColorStop(0, "#12b5a5"); grad.addColorStop(0.65, "#ffd23e"); grad.addColorStop(1, "#d63a4e");
  ctx.fillStyle = grad;
  roundRect(ctx, WEIGHT_BAR.x, WEIGHT_BAR.y, WEIGHT_BAR.w * ui.weight / 100, WEIGHT_BAR.h, 9); ctx.fill();
  for (const preset of Object.values(SHOT_PRESETS)) {
    const x = WEIGHT_BAR.x + WEIGHT_BAR.w * preset.weight / 100;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 1, WEIGHT_BAR.y - 4, 2, WEIGHT_BAR.h + 8);
  }
  text(ctx, "CURL  (A / D or ← →)", 928, 436, 13, "#8fd8ff", "left", 900);
  const curlBtns = [[BUTTONS[3], "◀  Curls left", ui.curl < 0], [BUTTONS[4], "Curls right  ▶", ui.curl > 0]];
  for (const [btn, label, active] of curlBtns) {
    ctx.fillStyle = active ? "#12b5a5" : "rgba(255,255,255,0.10)";
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.fill();
    text(ctx, label, btn.x + btn.w / 2, btn.y + btn.h / 2, 15, active ? "#02251f" : "#ffffff", "center", 900);
  }
  const throwBtn = BUTTONS[5], canThrow = state.phase === "aim" && turn === 0;
  ctx.fillStyle = canThrow ? "#ffd23e" : "rgba(255,255,255,0.12)";
  roundRect(ctx, throwBtn.x, throwBtn.y, throwBtn.w, throwBtn.h, 14); ctx.fill();
  text(ctx, canThrow ? "THROW  (Space)" : state.phase === "sliding" ? "HOLD TO SWEEP" : "WAIT…",
       throwBtn.x + throwBtn.w / 2, throwBtn.y + throwBtn.h / 2, 20,
       canThrow ? "#231300" : "#9db8c9", "center", 900);
  // Message and controls.
  ctx.fillStyle = "rgba(255,255,255,0.07)"; roundRect(ctx, 928, 588, 324, 64, 10); ctx.fill();
  wrapText(ctx, state.message, 942, 606, 296, 15, "#e8f6ff");
  text(ctx, "Mouse aim · wheel / W S weight", 928, 676, 13.5, "#9db8c9", "left", 600);
  text(ctx, "Hold mouse / Space to sweep · F fast", 928, 698, 13.5, "#9db8c9", "left", 600);
  for (const [btn, label] of [[BUTTONS[6], "↻  New match"], [BUTTONS[7], ui.muted ? "Sound: off" : "Sound: on"]]) {
    ctx.fillStyle = "rgba(255,255,255,0.10)"; roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.fill();
    text(ctx, label, btn.x + btn.w / 2, btn.y + btn.h / 2, 15, "#ffffff", "center", 800);
  }
}
function wrapText(ctx, str, x, y, maxWidth, size, color) {
  ctx.font = `600 ${size}px system-ui, sans-serif`; ctx.fillStyle = color;
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  const words = String(str).split(" "); let line = "", lines = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * 19); line = ""; lines++;
      if (lines > 2) return;
    }
    line += word + " ";
  }
  if (line) ctx.fillText(line, x, y + lines * 19);
}

function drawOverlay(ctx, state) {
  if (state.phase === "title") {
    ctx.fillStyle = "rgba(4,22,38,0.82)"; roundRect(ctx, 120, 210, 640, 420, 22); ctx.fill();
    ctx.strokeStyle = "rgba(120,220,255,0.5)"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, "AURORA HOUSE", 440, 272, 52, "#ffffff", "center", 900);
    text(ctx, "A curling match under the northern lights", 440, 316, 19, "#8fd8ff", "center", 700);
    const lines = [
      "You are Amber. Teal's skip throws against you.",
      `${MATCH.ends} ends · ${MATCH.stonesPerEnd} stones each per end · last stone is the hammer.`,
      "Aim with the mouse — the dotted line shows the curl.",
      "Pick Guard, Draw or Takeout, set the weight, throw with Space.",
      "Hold to sweep: the stone runs farther and straighter.",
      "Closest stone to the button scores. Good curling!",
    ];
    lines.forEach((line, i) => text(ctx, line, 440, 366 + i * 30, 17, "#e8f6ff", "center", 600));
    ctx.fillStyle = "#ffd23e"; roundRect(ctx, 320, 552, 240, 54, 14); ctx.fill();
    text(ctx, "▶  START MATCH", 440, 580, 20, "#231300", "center", 900);
  } else if (state.phase === "endSummary" || state.phase === "matchOver") {
    ctx.fillStyle = "rgba(4,22,38,0.86)"; roundRect(ctx, 190, 250, 520, 300, 22); ctx.fill();
    ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 2; ctx.stroke();
    const r = state.lastResult;
    if (state.phase === "matchOver") {
      const winner = state.score[0] === state.score[1] ? -1 : state.score[0] > state.score[1] ? 0 : 1;
      text(ctx, winner === -1 ? "MATCH TIED" : `${TEAMS[winner].name.toUpperCase()} WINS!`,
           450, 330, 42, "#ffffff", "center", 900);
      text(ctx, `Final score  Amber ${state.score[0]} — ${state.score[1]} Teal`, 450, 386, 22, "#bfe2ff", "center", 800);
      text(ctx, "Click or press Space for a new match", 450, 452, 17, "#ffd23e", "center", 800);
    } else {
      text(ctx, `END ${state.end - 1} COMPLETE`, 450, 316, 34, "#ffffff", "center", 900);
      text(ctx, r && r.points ? `${TEAMS[r.team].name} scores ${r.points}` : "Blank end — no score",
           450, 370, 24, "#ffd23e", "center", 900);
      text(ctx, `Amber ${state.score[0]} — ${state.score[1]} Teal · Hammer: ${TEAMS[state.hammer].name}`,
           450, 416, 19, "#bfe2ff", "center", 800);
      text(ctx, "Click or press Space for the next end", 450, 472, 17, "#ffffff", "center", 700);
    }
  }
}

function drawMinimap(ctx, state) {
  // Full-sheet strip: hack to house, so the whole sheet is always visible
  // while the main view stays zoomed on the house end.
  const x0 = 46, x1 = 892, y0 = 592, y1 = 676;
  ctx.fillStyle = "rgba(4,22,38,0.85)"; roundRect(ctx, x0 - 8, y0 - 30, x1 - x0 + 16, y1 - y0 + 44, 14); ctx.fill();
  text(ctx, "FULL SHEET", x0, y0 - 15, 12, "#8fd8ff", "left", 900);
  text(ctx, "hack → hog line → house", x1, y0 - 15, 12, "#9db8c9", "right", 600);
  const mx = (wx) => x0 + wx / SHEET.length * (x1 - x0);
  const my = (wy) => (y0 + y1) / 2 + wy / SHEET.halfWidth * (y1 - y0) / 2;
  ctx.fillStyle = "#dceef8"; roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 8); ctx.fill();
  ctx.strokeStyle = "rgba(214,58,78,0.8)"; ctx.lineWidth = 3;
  for (const hx of [SHEET.nearHogX, SHEET.farHogX]) {
    ctx.beginPath(); ctx.moveTo(mx(hx), y0); ctx.lineTo(mx(hx), y1); ctx.stroke();
  }
  SHEET.rings.forEach((ring, i) => {
    ctx.beginPath();
    ctx.ellipse(mx(SHEET.houseX), my(0), ring / SHEET.length * (x1 - x0), ring / SHEET.halfWidth * (y1 - y0) / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = ["#1d4e9e", "#ffffff", "#d63a4e", "#ffffff"][i]; ctx.fill();
  });
  ctx.strokeStyle = "rgba(255,210,62,0.9)"; ctx.lineWidth = 2;
  ctx.strokeRect(mx(cameraX), y0 + 2, Math.min(x1, mx(cameraX + VIEW_SPAN)) - mx(cameraX), y1 - y0 - 4);
  for (const s of state.stones) {
    if (s.removed) continue;
    ctx.beginPath(); ctx.arc(mx(s.x), my(s.y), state.delivered && s.id === state.delivered.id ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[s.team].color; ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.stroke();
  }
}

export function draw(ctx, state, ui) {
  cameraX = state.cameraX ?? 44;
  drawBackdrop(ctx, state.time);
  drawSheet(ctx);
  drawBrushTrail(ctx, state);
  drawPreview(ctx, state, ui);
  const countingIds = new Set(scoreEnd(state.stones).counting.map(s => s.id));
  const sorted = [...state.stones].filter(s => !s.removed).sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, countingIds.has(stone.id));
  // Throwing stone waiting at the hack while aiming.
  if (state.phase === "aim") {
    drawStone(ctx, { x: SHEET.hackX, y: 0, team: state.turnTeam, angle: ui.curl * 0.6 }, false);
  }
  drawMinimap(ctx, state);
  drawTopBar(ctx, state);
  drawPanel(ctx, state, ui);
  drawOverlay(ctx, state);
  text(ctx, "Gold ring = currently counting stone", 46, 762, 14, "#9db8c9", "left", 600);
}
