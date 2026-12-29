// Stone physics: sliding friction, curl, sweeping and collisions.
import { SHEET, PHYSICS } from "./config.js";

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return { id: nextStoneId++, team, x, y, vx: 0, vy: 0, spin: 0, moving: false,
           removed: false, touched: false, angle: Math.random() * Math.PI * 2 };
}
export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
export function distanceToButton(s) { return Math.hypot(s.x - SHEET.houseX, s.y); }
export function inHouse(s) { return distanceToButton(s) <= SHEET.rings[0] + SHEET.stoneR; }
export function inFreeGuardZone(s) {
  return s.x > SHEET.farHogX && s.x < SHEET.houseX - SHEET.rings[0] && Math.abs(s.y) < SHEET.halfWidth;
}

// Advance every moving stone by dt seconds. `sweeping` applies to the delivered
// stone only: less friction, and the curl is held straighter. Returns collision
// strengths (for sound) that happened this step.
export function stepPhysics(stones, delivered, dt, sweeping) {
  const hits = [];
  const sub = 4, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (s.removed || !s.moving) continue;
      const speed = stoneSpeed(s);
      if (speed <= PHYSICS.stopSpeed) { s.vx = s.vy = 0; s.moving = false; continue; }
      const isDelivered = delivered && s.id === delivered.id;
      const friction = isDelivered && sweeping ? PHYSICS.sweepFriction : PHYSICS.friction;
      // Curl: lateral acceleration perpendicular to travel, stronger as the
      // stone slows (the classic late curl), tamed while sweeping.
      const curlFactor = Math.min(1.6, 7 / Math.max(speed, 2.2));
      const curl = s.spin * PHYSICS.curlAccel * curlFactor * (isDelivered && sweeping ? 0.45 : 1);
      const px = -s.vy / speed, py = s.vx / speed;
      s.vx += px * curl * h; s.vy += py * curl * h;
      const decel = Math.min(speed, friction * h);
      s.vx -= (s.vx / speed) * decel; s.vy -= (s.vy / speed) * decel;
      s.x += s.vx * h; s.y += s.vy * h;
      s.angle += s.spin * h * 1.4;
      if (s.x > SHEET.backX + 1.2 || Math.abs(s.y) > SHEET.halfWidth + 0.4 || s.x < 2) {
        s.removed = true; s.moving = false; s.vx = s.vy = 0;
      }
    }
    // Equal-mass elastic collisions with a little energy loss.
    const live = stones.filter(s => !s.removed);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y, min = SHEET.stoneR * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + PHYSICS.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = b.moving = true; a.touched = b.touched = true;
      if (delivered && (a.id === delivered.id || b.id === delivered.id)) delivered.touched = true;
      hits.push(Math.min(1, rel / 9));
    }
    for (const s of stones) {
      if (s.moving && stoneSpeed(s) <= PHYSICS.stopSpeed) { s.vx = s.vy = 0; s.moving = false; }
    }
  }
  return hits;
}

// Simulate a throw on a copy of the sheet for the dotted aim preview.
export function previewPath(stones, throwSpec) {
  const ghost = makeStone(throwSpec.team, SHEET.hackX, 0);
  ghost.vx = Math.cos(throwSpec.angle) * throwSpec.speed;
  ghost.vy = Math.sin(throwSpec.angle) * throwSpec.speed;
  ghost.spin = throwSpec.curl; ghost.moving = true;
  const copies = stones.filter(s => !s.removed).map(s => ({ ...s, vx: 0, vy: 0, moving: false }));
  const all = [...copies, ghost];
  const points = [{ x: ghost.x, y: ghost.y }];
  for (let t = 0; t < 900 && ghost.moving && !ghost.removed; t++) {
    stepPhysics(all, ghost, 1 / 60, false);
    if (t % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, rest: { x: ghost.x, y: ghost.y }, removed: ghost.removed, touched: ghost.touched };
}
