// Neon Harbor Kart — track construction: a sunset harbor circuit with
// market straights, a lighthouse hill, and a pier shortcut on the outside.
export const SEG_LEN = 200;
export const RUMBLE = 3;
export const ROAD_WIDTH = 2200;
export const LAPS = 3;

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const ZONES = [
  { name: "harbor", road: "#5b5f7a", roadAlt: "#565a75", grass: "#3f9e6e", grassAlt: "#37935f", rumble: "#e63946", rumbleAlt: "#f4f1de", lane: "#ffe8a3" },
  { name: "market", road: "#645a7d", roadAlt: "#5f5578", grass: "#e9c46a", grassAlt: "#dfba5e", rumble: "#2a9d8f", rumbleAlt: "#f4f1de", lane: "#ffffff" },
  { name: "hill", road: "#4f5d75", roadAlt: "#4a5870", grass: "#588157", grassAlt: "#4f7a4e", rumble: "#f4f1de", rumbleAlt: "#e63946", lane: "#ffd166" },
  { name: "pier", road: "#6d597a", roadAlt: "#675372", grass: "#277da1", grassAlt: "#237294", rumble: "#ffd166", rumbleAlt: "#355070", lane: "#ffffff" },
];

export function zoneFor(index, total) {
  const t = index / total;
  if (t < 0.3) return ZONES[0];
  if (t < 0.55) return ZONES[1];
  if (t < 0.8) return ZONES[2];
  return ZONES[3];
}

// The pier shortcut: a plank deck outside the road on the final bend.
// Riding it (playerX between 1.05 and 2.0) skips the off-road drag.
export const SHORTCUT = { from: 0.845, to: 0.925 };

export function buildTrack() {
  const segments = [];
  const rand = seededRandom(20261223);
  let y = 0;
  const lastY = () => (segments.length ? segments[segments.length - 1].p2.world.y : 0);

  function addSegment(curve, nextY) {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y: nextY, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], cars: [], fog: 0, clip: 0, looped: false,
    });
  }
  function addRoad(enter, hold, leave, curve, dy) {
    const startY = lastY();
    const endY = startY + dy * SEG_LEN;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(curve * (n / enter), startY + (endY - startY) * easeInOut(n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, startY + (endY - startY) * easeInOut((enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(curve * (1 - n / leave), startY + (endY - startY) * easeInOut((enter + hold + n) / total));
  }
  function easeInOut(t) { return t * t * (3 - 2 * t); }

  // Circuit layout: harbor straight, market esses, lighthouse climb,
  // downhill sweep, pier bend with the shortcut, home straight.
  addRoad(18, 18, 18, 0, 0);          // start / finish straight
  addRoad(14, 16, 14, 2.2, 4);        // harbor right-hander
  addRoad(12, 12, 12, -3.4, -2);      // market left
  addRoad(12, 14, 12, 3.8, 6);        // market right, climbing
  addRoad(16, 18, 16, -2.0, 14);      // lighthouse hill climb
  addRoad(12, 12, 12, 4.6, -6);       // hairpin at the top
  addRoad(16, 20, 16, -3.0, -18);     // downhill sweep
  addRoad(14, 18, 14, 2.6, -2);       // pier bend (shortcut outside)
  addRoad(14, 14, 14, -1.6, 2);       // final kink
  addRoad(10, 10, 10, 0, -lastY() / SEG_LEN); // settle back to start height
  y = lastY();

  const total = segments.length;
  const itemBoxes = [];
  const boostPads = [];

  for (let n = 0; n < total; n++) {
    const seg = segments[n];
    const zone = zoneFor(n, total);
    seg.zone = zone;
    seg.color = Math.floor(n / RUMBLE) % 2 ? "alt" : "main";
    const t = n / total;

    // Roadside scenery, alternating sides, denser in the market.
    const density = zone.name === "market" ? 0.85 : 0.55;
    if (n > 8 && rand() < density) {
      const side = rand() < 0.5 ? -1 : 1;
      const kinds = {
        harbor: ["palm", "lamp", "crate", "mast", "palm"],
        market: ["stall", "lamp", "crate", "flag", "stall"],
        hill: ["pine", "rock", "lamp", "pine", "flag"],
        pier: ["lamp", "crate", "mast", "buoy", "palm"],
      }[zone.name];
      seg.sprites.push({ kind: kinds[Math.floor(rand() * kinds.length)], offset: side * (2.4 + rand() * 2.6), seed: rand() });
    }
    if (n > 8 && rand() < 0.3) {
      seg.sprites.push({ kind: rand() < 0.5 ? "lamp" : "flag", offset: (rand() < 0.5 ? -1 : 1) * 1.55, seed: rand() });
    }
    // The lighthouse watches over the hill climb.
    if (Math.abs(t - 0.62) < 0.5 / total) seg.sprites.push({ kind: "lighthouse", offset: -4.6, seed: 0.5 });
    if (Math.abs(t - 0.6) < 0.5 / total) seg.sprites.push({ kind: "arch", offset: 0, seed: 0.5 });
    if (n === 2) seg.sprites.push({ kind: "gantry", offset: 0, seed: 0.5 });
    if (Math.abs(t - SHORTCUT.from) < 0.5 / total) seg.sprites.push({ kind: "shortcutSign", offset: 2.1, seed: 0.5 });

    // Item box rows: five across the road, four times a lap.
    if ([0.14, 0.38, 0.58, 0.82].some((at) => Math.abs(t - at) < 0.5 / total)) {
      for (const offset of [-0.72, -0.36, 0, 0.36, 0.72]) {
        itemBoxes.push({ segment: n, offset, cooldown: 0, spin: rand() * Math.PI * 2 });
      }
    }
    // Boost pads on straights and down the pier shortcut deck.
    if ([0.24, 0.5, 0.72].some((at) => Math.abs(t - at) < 0.5 / total)) {
      boostPads.push({ segment: n, offset: -0.45 }, { segment: n, offset: 0.45 });
    }
    if (t > SHORTCUT.from + 0.015 && t < SHORTCUT.to - 0.01 && n % 7 === 0) {
      boostPads.push({ segment: n, offset: 1.5 });
    }
    seg.itemBoxes = itemBoxes.filter((b) => b.segment === n);
    seg.boostPads = boostPads.filter((p) => p.segment === n);
  }

  return { segments, itemBoxes, boostPads, length: total * SEG_LEN, total };
}

export function findSegment(track, z) {
  const n = track.segments.length;
  return track.segments[Math.floor(z / SEG_LEN) % n];
}

export function increase(start, increment, max) {
  let result = start + increment;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}

export function overlap(x1, w1, x2, w2, percent = 1) {
  const half = percent / 2;
  const min1 = x1 - w1 * half, max1 = x1 + w1 * half;
  const min2 = x2 - w2 * half, max2 = x2 + w2 * half;
  return !(max1 < min2 || min1 > max2);
}
