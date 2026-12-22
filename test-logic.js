// Headless checks for Neon Harbor Kart logic (node test-logic.js).
// Imports the pure modules; main.js/render.js need a browser and are
// covered by the playtest screenshots instead.
import { buildTrack, findSegment, increase, overlap, SEG_LEN, LAPS, SHORTCUT } from "./game/js/track.js";
import { RACERS, makeKart, aiTargetSpeed, updateAiKart } from "./game/js/karts.js";
import { ITEMS, rollItem } from "./game/js/items.js";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

let passed = 0, failed = 0;
function check(name, ok) {
  if (ok) { passed++; } else { failed++; console.log("FAIL:", name); }
}

const track = buildTrack();
check("track has segments", track.total > 150);
check("track length matches", track.length === track.total * SEG_LEN);
check("track closes in height", Math.abs(track.segments[track.total - 1].p2.world.y) < SEG_LEN * 2);
check("curves both ways", track.segments.some((s) => s.curve > 3) && track.segments.some((s) => s.curve < -3));
check("item boxes: 4 rows of 5", track.itemBoxes.length === 20);
check("boost pads exist incl. shortcut", track.boostPads.length >= 8
  && track.boostPads.some((p) => p.offset > 1));
check("shortcut window sane", SHORTCUT.from < SHORTCUT.to && SHORTCUT.to < 1);
check("gantry + lighthouse + sign placed",
  track.segments.some((s) => s.sprites.some((sp) => sp.kind === "gantry"))
  && track.segments.some((s) => s.sprites.some((sp) => sp.kind === "lighthouse"))
  && track.segments.some((s) => s.sprites.some((sp) => sp.kind === "shortcutSign")));
check("findSegment wraps", findSegment(track, track.length + 10).index === 0);
check("increase wraps", increase(track.length - 10, 30, track.length) === 20);
check("overlap basics", overlap(0, 0.4, 0.2, 0.4) && !overlap(0, 0.4, 0.9, 0.4));
check("laps is 3", LAPS === 3);

check("eight racers, one player", RACERS.length === 8 && RACERS.filter((r) => r.isPlayer).length === 1);
check("distinct kart colours", new Set(RACERS.map((r) => r.color)).size === 8);
const MAX = SEG_LEN * 60;
const leader = makeKart(RACERS[1], 0); leader.distance = 20000;
const trailer = makeKart(RACERS[1], 0); trailer.distance = -20000;
check("rubber-band helps trailers",
  aiTargetSpeed(trailer, 0, MAX, 0) > aiTargetSpeed(leader, 0, MAX, 0));
const spinner = makeKart(RACERS[2], 1); spinner.spin = 1;
check("spin slows AI hard", aiTargetSpeed(spinner, 0, MAX, 0) < MAX * 0.2);
const booster = makeKart(RACERS[2], 1); booster.boost = 1;
check("boost exceeds top speed", aiTargetSpeed(booster, 0, MAX, 0) > MAX);
const ai = makeKart(RACERS[3], 2);
for (let i = 0; i < 600; i++) updateAiKart(ai, 1 / 60, 0, MAX, 2, i / 60);
check("AI drives forward and stays on road", ai.distance > 5000 && Math.abs(ai.offset) <= 0.85);

// Item weighting: leaders never roll orbs, trailers often roll turbo/orb.
let leaderOrbs = 0, trailerStrong = 0;
let seed = 42;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
for (let i = 0; i < 4000; i++) {
  if (rollItem(1, rand) === "orb") leaderOrbs++;
  const item = rollItem(8, rand);
  if (item === "turbo" || item === "orb") trailerStrong++;
}
check("leaders get no orbs", leaderOrbs === 0);
check("trailers mostly get comebacks", trailerStrong / 4000 > 0.75);
check("four items defined", Object.keys(ITEMS).length === 4);

// Offline guarantee: no network references in game sources.
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}
const gameFiles = walk(new URL("./game", import.meta.url).pathname);
check("game files present", gameFiles.length >= 8);
for (const file of gameFiles) {
  const text = readFileSync(file, "utf8");
  check(`no network refs in ${file.split("/").pop()}`,
    !/https?:\/\//.test(text) && !/fetch\s*\(/.test(text));
}

console.log(`${passed} passed / ${failed} failed`);
process.exit(failed ? 1 : 0);
