// Scoring, hammer logic and the computer skip's shot selection.
import { SHEET, weightToSpeed } from "./config.js";
import { distanceToButton, inHouse, inFreeGuardZone } from "./physics.js";

// Only the team with the stone closest to the button scores: one point for
// each of its stones nearer than the opponent's best.
export function scoreEnd(stones) {
  const live = stones.filter(s => !s.removed && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const team = live[0].team, counting = [];
  for (const s of live) { if (s.team !== team) break; counting.push(s); }
  return { team, points: counting.length, counting };
}
// The team that did not score takes the hammer; a blank end keeps it.
export function nextHammer(scorer, hammer) { return scorer === -1 ? hammer : 1 - scorer; }

// Choose a shot for the AI (team 1): guard early, draw behind cover, take out
// a counting stone late, with human-sized error so both shots stay worthwhile.
export function chooseAiShot(state) {
  const stones = state.stones.filter(s => !s.removed);
  const mine = stones.filter(s => s.team === 1), theirs = stones.filter(s => s.team === 0);
  const thrown = state.thrown[1];
  const counting = scoreEnd(stones);
  const jitter = (amount) => (Math.random() * 2 - 1) * amount;
  let kind = "draw", target = { x: SHEET.houseX - 0.6, y: jitter(1.4) }, weight = 76;

  const enemyBest = theirs.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const myGuard = mine.some(inFreeGuardZone);
  if (thrown < 2 && !myGuard && Math.random() < 0.75) {
    kind = "guard"; target = { x: SHEET.houseX - 6.4, y: jitter(1.1) }; weight = 66;
  } else if (enemyBest && counting.team === 0 && thrown >= 3 && Math.random() < 0.8) {
    kind = "takeout"; target = { x: enemyBest.x, y: enemyBest.y }; weight = 92;
  } else if (counting.team === 1 && counting.points >= 1 && thrown >= 5 && Math.random() < 0.6) {
    kind = "guard"; target = { x: SHEET.houseX - 5.6, y: jitter(0.8) }; weight = 66;
  } else if (enemyBest && Math.random() < 0.35) {
    kind = "freeze"; target = { x: enemyBest.x - 1.35, y: enemyBest.y + jitter(0.4) }; weight = 74;
  }
  const curl = target.y >= 0 ? 1 : -1;
  // Aim off to the side opposite the curl so the stone bends onto the target.
  const aimY = target.y - curl * (kind === "takeout" ? 1.1 : 2.3);
  const angle = Math.atan2(aimY, target.x - SHEET.hackX) + jitter(0.0016);
  const speed = weightToSpeed(weight + jitter(kind === "takeout" ? 2.2 : 1.7));
  return { kind, angle, speed, curl, label: { guard: "Guard", draw: "Draw", takeout: "Takeout", freeze: "Freeze" }[kind] };
}
