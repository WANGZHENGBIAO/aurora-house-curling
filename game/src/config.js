// Aurora House: sheet geometry, teams and tuning constants.
export const SHEET = {
  length: 92, halfWidth: 7.2, hackX: 7, nearHogX: 20, farHogX: 64,
  houseX: 78, backX: 86.5, stoneR: 0.58,
  rings: [3.9, 2.6, 1.35, 0.45],
};
export const TEAMS = [
  { id: 0, name: "Amber", short: "AMB", color: "#ff9f2e", dark: "#b85c00", light: "#ffd29a" },
  { id: 1, name: "Teal", short: "TEA", color: "#12b5a5", dark: "#067267", light: "#9ff0e4" },
];
export const MATCH = { ends: 4, stonesPerEnd: 8 };
export const PHYSICS = {
  friction: 3.55,          // units / s^2, plain ice
  sweepFriction: 2.55,     // sweeping polishes the path: stone travels farther
  curlAccel: 0.46,         // lateral acceleration at full curl, grows as stone slows
  restitution: 0.93,       // stone-on-stone bounce
  stopSpeed: 0.14,
  timeScale: 1.35,
};
// Weight 0..100 maps to release speed. Draw weight stops near the house,
// guard weight stops short of it, takeout weight arrives with pace to spare.
export function weightToSpeed(weight) { return 14.5 + weight * 0.105; }
export function speedToWeight(speed) { return (speed - 14.5) / 0.105; }
export const SHOT_PRESETS = {
  guard:   { label: "Guard",   weight: 65, blurb: "Stop in front of the house" },
  draw:    { label: "Draw",    weight: 76, blurb: "Slide into the house" },
  takeout: { label: "Takeout", weight: 92, blurb: "Hit and remove a stone" },
};
