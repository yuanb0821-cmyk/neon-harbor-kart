// Neon Harbor Kart — the eight racers and their driving personalities.
// Each AI has a top-speed factor, a preferred racing line, and a temper:
// steady drivers hold their line, wild ones weave and drop peels.
export const RACERS = [
  { name: "YOU", color: "#e63946", accent: "#ffd166", helmet: "#f4f1de", isPlayer: true },
  { name: "MIRA", color: "#2a9d8f", accent: "#e9f5db", helmet: "#264653", skill: 0.985, line: -0.35, temper: 0.25 },
  { name: "KOBO", color: "#4361ee", accent: "#caf0f8", helmet: "#ffd166", skill: 0.975, line: 0.4, temper: 0.45 },
  { name: "PIP", color: "#f77f00", accent: "#fff3b0", helmet: "#6a040f", skill: 0.965, line: -0.55, temper: 0.7 },
  { name: "SABLE", color: "#7209b7", accent: "#f72585", helmet: "#f4f1de", skill: 0.955, line: 0.2, temper: 0.35 },
  { name: "JUNIPER", color: "#38b000", accent: "#fefae0", helmet: "#283618", skill: 0.945, line: -0.15, temper: 0.55 },
  { name: "OTTO", color: "#00b4d8", accent: "#03045e", helmet: "#ffffff", skill: 0.935, line: 0.6, temper: 0.3 },
  { name: "ROOK", color: "#495057", accent: "#ffb703", helmet: "#e63946", skill: 0.925, line: 0, temper: 0.85 },
];

export function makeKart(def, gridSlot) {
  return {
    ...def,
    gridSlot,
    distance: -gridSlot * 900,       // total race progress, metres-ish units
    offset: gridSlot % 2 ? 0.45 : -0.45,
    speed: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    spin: 0,                          // seconds of spin-out remaining
    boost: 0,                         // seconds of boost remaining
    shield: 0,
    itemTimer: 6 + gridSlot * 3,      // AI item cadence
    wobble: gridSlot * 1.7,
    place: gridSlot + 1,
  };
}

// Rubber-banding is gentle: leaders ease off a touch, trailers get a
// small tow, so items and drift boosts decide the close finishes.
export function aiTargetSpeed(kart, playerDistance, maxSpeed, curveAhead) {
  const gap = kart.distance - playerDistance;
  let factor = kart.skill;
  if (gap > 9000) factor -= 0.035;
  else if (gap < -9000) factor += 0.04;
  else if (gap < -4500) factor += 0.02;
  const curveBrake = Math.min(0.28, Math.abs(curveAhead) * 0.045 * (1.15 - kart.skill));
  let target = maxSpeed * factor * (1 - curveBrake);
  if (kart.boost > 0) target = maxSpeed * 1.32;
  if (kart.spin > 0) target = maxSpeed * 0.12;
  return target;
}

export function updateAiKart(kart, dt, playerDistance, maxSpeed, curveAhead, time) {
  const target = aiTargetSpeed(kart, playerDistance, maxSpeed, curveAhead);
  const accel = kart.speed < target ? maxSpeed * 0.34 : maxSpeed * 0.9;
  kart.speed += Math.sign(target - kart.speed) * Math.min(Math.abs(target - kart.speed), accel * dt);
  kart.distance += kart.speed * dt;
  // Racing line: drift toward the preferred offset, weave with temper,
  // and lean away from the curve's outside.
  const weave = Math.sin(time * (0.5 + kart.temper) + kart.wobble) * 0.28 * kart.temper;
  const desired = kart.line + weave - curveAhead * 0.05;
  kart.offset += (desired - kart.offset) * Math.min(1, dt * 1.6);
  kart.offset = Math.max(-0.85, Math.min(0.85, kart.offset));
  if (kart.spin > 0) kart.spin -= dt;
  if (kart.boost > 0) kart.boost -= dt;
  if (kart.shield > 0) kart.shield -= dt;
}
