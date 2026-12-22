// Neon Harbor Kart — race orchestration: countdown on the grid, three
// laps against seven rivals, drift-boosts, items, the pier shortcut,
// and a finish you have to earn. Keyboard + mouse, fully offline.
import { buildTrack, findSegment, increase, overlap, SEG_LEN, ROAD_WIDTH, LAPS, SHORTCUT } from "./track.js";
import { RACERS, makeKart, updateAiKart } from "./karts.js";
import { rollItem } from "./items.js";
import { SoundEngine } from "./audio.js";
import { Input } from "./input.js";
import {
  VIEW_W, VIEW_H, project, drawSky, drawSegment, drawBoostPad, drawItemBox,
  drawPeel, drawOrb, drawKart, drawScenery, drawHud,
} from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const menuEl = document.getElementById("menu");
const resultsEl = document.getElementById("results");

const track = buildTrack();
for (const seg of track.segments) seg.totalSegments = track.total;
const sound = new SoundEngine();

const MAX_SPEED = SEG_LEN * 60;          // 12000 units/s
const CENTRIFUGAL = 0.31;
const CAMERA_HEIGHT = 1180;
const CAMERA_DEPTH = 0.84;
const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
const DRAW_DISTANCE = 96;
const FOG_DENSITY = 4.2;

const state = {
  mode: "menu",            // menu | countdown | racing | finished
  paused: false,
  time: 0,
  raceTime: 0,
  countdown: 0,
  lastCount: 4,
  position: 0,             // camera z along the track (wraps each lap)
  playerX: -0.45,
  speed: 0,
  lap: 1,
  place: 8,
  item: null,
  drift: 0,                // -1 / 0 / 1 while drifting
  driftCharge: 0,
  driftTier: 0,
  shake: 0,
  skyOffset: 0,
  hillOffset: 0,
  message: "",
  subMessage: "",
  messageTimer: 0,
  karts: [],
  player: null,
  peels: [],               // {distance, offset, owner, age}
  orbs: [],                // {distance, offset, target, owner}
  particles: [],
  finishedAt: null,
};

function resetRace() {
  state.karts = RACERS.map((def, i) => makeKart(def, i));
  // Player starts 6th on the grid: two karts behind, five to chase.
  const order = [1, 2, 3, 4, 5, 0, 6, 7];
  order.forEach((kartIndex, slot) => {
    const kart = state.karts[kartIndex];
    kart.gridSlot = slot;
    kart.distance = -slot * 1500;
    kart.offset = slot % 2 ? 0.45 : -0.45;
    kart.place = slot + 1;
  });
  state.player = state.karts[0];
  state.position = increase(0, state.player.distance - PLAYER_Z, track.length);
  state.playerX = state.player.offset;
  state.speed = 0;
  state.lap = 1;
  state.place = 6;
  state.item = null;
  state.raceTime = 0;
  state.drift = 0; state.driftCharge = 0; state.driftTier = 0;
  state.peels = []; state.orbs = []; state.particles = [];
  state.finishedAt = null;
  for (const box of track.itemBoxes) box.cooldown = 0;
  updatePlaces();
}

function startRace() {
  sound.ensure();
  resetRace();
  state.mode = "countdown";
  state.countdown = 3.6;
  state.lastCount = 4;
  state.paused = false;
  menuEl.hidden = true;
  resultsEl.hidden = true;
}

function showMessage(message, sub = "", seconds = 1.8) {
  state.message = message;
  state.subMessage = sub;
  state.messageTimer = seconds;
}

function updatePlaces() {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
  sorted.forEach((kart, i) => { kart.place = i + 1; });
  state.place = state.player.place;
}

function playerDistance() { return state.player.distance; }

function spawnParticles(x, y, count, colors, spread = 1) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 260 * spread,
      vy: -Math.random() * 260 - 40,
      life: 0.5 + Math.random() * 0.7,
      age: 0,
      size: 3 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      gravity: 520,
    });
  }
}

function useItem() {
  if (state.mode !== "racing" || state.paused || !state.item) return;
  const item = state.item;
  state.item = null;
  const player = state.player;
  if (item === "turbo") {
    player.boost = Math.max(player.boost, 2.3);
    sound.boost();
    showMessage("SPARK TURBO!", "", 0.9);
  } else if (item === "shield") {
    player.shield = 9;
    sound.shieldPop();
  } else if (item === "peel") {
    state.peels.push({ distance: player.distance - 500, offset: state.playerX, owner: player, age: 0 });
    sound.pickup();
  } else if (item === "orb") {
    const ahead = state.karts
      .filter((k) => !k.isPlayer && k.distance > player.distance && k.distance - player.distance < 26000)
      .sort((a, b) => a.distance - b.distance)[0];
    state.orbs.push({
      distance: player.distance + 600, offset: state.playerX,
      target: ahead || null, owner: player, speed: MAX_SPEED * 1.45,
    });
    sound.orbLaunch();
  }
}

const input = new Input(canvas, useItem, () => {
  if (state.mode === "racing" || state.mode === "countdown") state.paused = !state.paused;
}, () => sound.toggleMute(), () => {
  if (state.mode === "menu" || state.mode === "finished") startRace();
});
document.getElementById("start-btn").addEventListener("click", startRace);

function hitKart(kart, source) {
  if (kart.shield > 0) {
    kart.shield = 0;
    if (kart.isPlayer) { sound.shieldPop(); showMessage("SHIELD BLOCKED IT!", "", 1.1); }
    return;
  }
  kart.spin = 1.5;
  kart.boost = 0;
  if (kart.isPlayer) {
    state.speed *= 0.32;
    state.shake = 0.7;
    sound.hit();
    showMessage("SPUN OUT!", source === "peel" ? "That peel came from nowhere…" : "The orb found you", 1.3);
  }
}

function updatePlayer(dt) {
  const player = state.player;
  const playerSegment = findSegment(track, state.position + PLAYER_Z);
  const speedRatio = state.speed / MAX_SPEED;
  const dx = dt * 2.1 * Math.min(1, speedRatio + 0.25);
  const startPosition = state.position;
  const steer = input.steer;

  // Steering, with extra bite while drifting.
  const wasDrifting = state.drift !== 0;
  if (input.drift && steer !== 0 && speedRatio > 0.42 && player.spin <= 0) {
    state.drift = Math.sign(steer);
  } else if (!input.drift || speedRatio < 0.3) {
    if (wasDrifting && state.driftTier >= 1) {
      player.boost = Math.max(player.boost, state.driftTier >= 2 ? 1.9 : 1.15);
      sound.driftBoost(state.driftTier);
      spawnParticles(VIEW_W / 2, VIEW_H - 120, 26, ["#ffb703", "#48cae4", "#ffffff"], 1.6);
    }
    state.drift = 0;
    state.driftCharge = 0;
    state.driftTier = 0;
  }
  if (state.drift !== 0) {
    state.driftCharge = Math.min(1, state.driftCharge + dt / 1.5);
    state.driftTier = state.driftCharge >= 0.95 ? 2 : state.driftCharge >= 0.45 ? 1 : 0;
    state.playerX += state.drift * dx * 1.25;
    if (Math.random() < 0.75) {
      spawnParticles(VIEW_W / 2 + (Math.random() - 0.5) * 190, VIEW_H - 92, 2,
        state.driftTier >= 2 ? ["#ff8500", "#ffb703"] : state.driftTier >= 1 ? ["#48cae4", "#caf0f8"] : ["#e8e8e8"], 0.7);
    }
  } else {
    state.playerX += steer * dx;
  }
  state.playerX -= dx * speedRatio * playerSegment.curve * CENTRIFUGAL;

  // Speed: engine, brake, boost, off-road drag (pier deck exempt).
  const segT = playerSegment.index / track.total;
  const onShortcut = segT > SHORTCUT.from && segT < SHORTCUT.to
    && state.playerX > 1.02 && state.playerX < 2.05;
  const offRoad = Math.abs(state.playerX) > 1 && !onShortcut;
  let accel = 0;
  if (player.spin > 0) {
    player.spin -= dt;
    accel = -MAX_SPEED * 0.85;
  } else if (input.accelerate || state.mode === "countdown") {
    accel = MAX_SPEED * (player.boost > 0 ? 0.62 : 0.42);
  } else if (input.brake) {
    accel = -MAX_SPEED * 0.95;
  } else {
    accel = -MAX_SPEED * 0.16;
  }
  const topSpeed = player.boost > 0 ? MAX_SPEED * 1.34 : MAX_SPEED;
  state.speed += accel * dt;
  if (offRoad && state.speed > MAX_SPEED * 0.36) {
    state.speed -= MAX_SPEED * 0.85 * dt;
    state.shake = Math.max(state.shake, 0.16);
    if (Math.random() < 0.5) spawnParticles(VIEW_W / 2 + (Math.random() - 0.5) * 220, VIEW_H - 86, 2, ["#c9a86a", "#8a6d3b"], 0.8);
  }
  state.speed = Math.max(0, Math.min(topSpeed, state.speed));
  if (player.boost > 0) player.boost -= dt;
  if (player.shield > 0) player.shield -= dt;
  state.playerX = Math.max(-2.35, Math.min(2.35, state.playerX));

  // Advance along the track; laps counted on the start line.
  const beforeLap = Math.floor(player.distance / track.length);
  player.distance += state.speed * dt;
  state.position = increase(state.position, state.speed * dt, track.length);
  const afterLap = Math.floor(player.distance / track.length);
  if (afterLap > beforeLap && state.mode === "racing") {
    state.lap = afterLap + 1;
    if (state.lap === LAPS) { showMessage("FINAL LAP!", "Bring it home", 2); sound.lap(); }
    else if (state.lap <= LAPS) { showMessage(`LAP ${state.lap}`, "", 1.4); sound.lap(); }
    if (player.distance >= LAPS * track.length && !player.finished) finishRace();
  }
  player.offset = state.playerX;
  player.speed = state.speed;

  // Parallax from the curve we are in.
  state.skyOffset = increase(state.skyOffset, playerSegment.curve * (state.position - startPosition) / SEG_LEN * 0.0009, 1);
  state.hillOffset = increase(state.hillOffset, playerSegment.curve * (state.position - startPosition) / SEG_LEN * 0.0018, 1);

  // Item boxes.
  for (const box of playerSegment.itemBoxes) {
    if (box.cooldown <= 0 && !state.item && overlap(state.playerX, 0.42, box.offset, 0.4, 1)) {
      box.cooldown = 9;
      state.item = rollItem(state.place);
      sound.pickup();
      spawnParticles(VIEW_W / 2, VIEW_H - 210, 22, ["#48cae4", "#ffffff", "#ffd166"], 1.2);
    }
  }
  // Boost pads.
  for (const pad of playerSegment.boostPads) {
    if (overlap(state.playerX, 0.4, pad.offset, 0.5, 1) && player.boost < 0.55) {
      player.boost = 0.85;
      sound.boost();
    }
  }
  // Rival collisions: a friendly nudge, not a wall.
  for (const kart of state.karts) {
    if (kart.isPlayer) continue;
    const gap = kart.distance - player.distance;
    if (Math.abs(gap) < 420 && overlap(state.playerX, 0.4, kart.offset, 0.4, 0.85)) {
      if (state.speed > kart.speed) {
        state.speed = Math.max(kart.speed * 0.94, state.speed - MAX_SPEED * 0.16);
        kart.speed += MAX_SPEED * 0.05;
        state.shake = Math.max(state.shake, 0.3);
        sound.bump();
      }
      state.playerX += (state.playerX < kart.offset ? -1 : 1) * dt * 1.7;
    }
  }
}

function updateRivals(dt) {
  for (const kart of state.karts) {
    if (kart.isPlayer || kart.finished) continue;
    const seg = findSegment(track, ((kart.distance % track.length) + track.length) % track.length);
    const ahead = track.segments[(seg.index + 9) % track.total];
    updateAiKart(kart, dt, playerDistance(), MAX_SPEED, ahead.curve, state.time);
    if (kart.distance >= LAPS * track.length && !kart.finished) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
    }
    // AI items: leaders drop peels, trailers fire orbs or boost.
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0 && state.mode === "racing") {
      kart.itemTimer = 9 + Math.random() * 9;
      if (kart.place <= 3 && Math.random() < 0.65) {
        state.peels.push({ distance: kart.distance - 500, offset: kart.offset, owner: kart, age: 0 });
      } else if (kart.place >= 6 && Math.random() < 0.5) {
        const aheadKart = state.karts
          .filter((k) => k !== kart && k.distance > kart.distance && k.distance - kart.distance < 20000)
          .sort((a, b) => a.distance - b.distance)[0];
        if (aheadKart) state.orbs.push({ distance: kart.distance + 600, offset: kart.offset, target: aheadKart, owner: kart, speed: MAX_SPEED * 1.45 });
      } else {
        kart.boost = Math.max(kart.boost, 1.6);
      }
    }
    // AI vs peels.
    for (const peel of state.peels) {
      if (peel.owner !== kart && Math.abs(kart.distance - peel.distance) < 380
        && overlap(kart.offset, 0.4, peel.offset, 0.36, 0.9) && kart.spin <= 0) {
        hitKart(kart, "peel");
        peel.age = 999;
      }
    }
  }
}

function updateProjectiles(dt) {
  for (const peel of state.peels) {
    peel.age += dt;
    const player = state.player;
    if (peel.owner !== player && peel.age > 0.4
      && Math.abs(player.distance - peel.distance) < 380
      && overlap(state.playerX, 0.42, peel.offset, 0.36, 0.9) && player.spin <= 0) {
      hitKart(player, "peel");
      peel.age = 999;
    }
  }
  state.peels = state.peels.filter((p) => p.age < 26 && playerDistance() - p.distance < track.length * 0.6);

  for (const orb of state.orbs) {
    orb.distance += orb.speed * dt;
    if (orb.target) {
      orb.offset += (orb.target.offset - orb.offset) * Math.min(1, dt * 3.2);
      if (orb.distance >= orb.target.distance - 240) {
        hitKart(orb.target, "orb");
        if (orb.target.isPlayer) { /* message handled in hitKart */ }
        else if (orb.owner.isPlayer) showMessage(`${orb.target.name} SPUN!`, "Seeker orb connects", 1.2);
        orb.done = true;
      }
    } else if (orb.distance - playerDistance() > 30000) orb.done = true;
  }
  state.orbs = state.orbs.filter((o) => !o.done);
}

function finishRace() {
  const player = state.player;
  player.finished = true;
  player.finishTime = state.raceTime;
  state.mode = "finished";
  state.finishedAt = state.raceTime;
  updatePlaces();
  const won = state.place === 1;
  showMessage(won ? "🏆 YOU WIN!" : "FINISH!", `You placed ${state.place} of 8`, 4);
  sound.finish(won);
  spawnParticles(VIEW_W / 2, VIEW_H * 0.35, 130, ["#e63946", "#ffb703", "#2a9d8f", "#4361ee", "#f72585"], 2.2);
  const rows = [...state.karts].sort((a, b) => a.place - b.place)
    .map((k) => `<tr class="${k.isPlayer ? "me" : ""}"><td>${k.place}</td><td>${k.name}</td><td>${k.finishTime != null ? formatClock(k.finishTime) : "racing…"}</td></tr>`)
    .join("");
  resultsEl.innerHTML = `<h2>${won ? "🏆 Sunset Champion" : "Race Results"}</h2><table>${rows}</table><p>Press Enter to race again</p>`;
  resultsEl.hidden = false;
}

function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function update(dt) {
  state.time += dt;
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) { state.message = ""; state.subMessage = ""; }
  }
  for (const box of track.itemBoxes) if (box.cooldown > 0) box.cooldown -= dt;
  for (const p of state.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.6);
  if (state.paused) return;

  if (state.mode === "countdown") {
    state.countdown -= dt;
    const count = Math.ceil(state.countdown - 0.6);
    if (count !== state.lastCount && count >= 0) {
      state.lastCount = count;
      sound.count(count === 0);
    }
    if (state.countdown <= 0.6) {
      state.mode = "racing";
      showMessage("GO!", "Drift with Shift · items with Space", 1.2);
    }
    sound.setEngine(0.12 + (input.accelerate ? 0.25 : 0), false);
    return;
  }
  if (state.mode === "racing" || state.mode === "finished") {
    if (state.mode === "racing") state.raceTime += dt;
    updatePlayer(dt);
    updateRivals(dt);
    updateProjectiles(dt);
    updatePlaces();
    sound.setEngine(state.speed / (MAX_SPEED * 1.34), state.drift !== 0);
    sound.updateMusic(dt, state.mode === "racing");
  } else {
    sound.setEngine(0, false);
    // Menu backdrop: a slow parade lap behind the title.
    state.position = increase(state.position, MAX_SPEED * 0.32 * dt, track.length);
    const seg = findSegment(track, state.position + PLAYER_Z);
    state.playerX += (Math.sin(state.time * 0.35) * 0.4 - state.playerX) * dt;
    state.skyOffset = increase(state.skyOffset, seg.curve * dt * 0.004, 1);
    state.hillOffset = increase(state.hillOffset, seg.curve * dt * 0.008, 1);
  }
}

function render() {
  const baseSegment = findSegment(track, state.position);
  const basePercent = (state.position % SEG_LEN) / SEG_LEN;
  const playerSegment = findSegment(track, state.position + PLAYER_Z);
  const playerPercent = ((state.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSegment.p1.world.y
    + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
  const maxY = VIEW_H;

  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 16, (Math.random() - 0.5) * state.shake * 11);
  }
  drawSky(ctx, state.skyOffset, state.hillOffset, state.time);

  // Place rivals, peels and orbs into their segments for this frame.
  for (const seg of track.segments) seg.cars = [];
  const placeOnTrack = (distance, obj, kind) => {
    const rel = distance - playerDistance();
    if (rel < -1600 || rel > DRAW_DISTANCE * SEG_LEN) return;
    const z = ((distance % track.length) + track.length) % track.length;
    const seg = findSegment(track, z);
    seg.cars.push({ ...obj, kind, percent: (z % SEG_LEN) / SEG_LEN, ref: obj });
  };
  for (const kart of state.karts) if (!kart.isPlayer) placeOnTrack(kart.distance, kart, "kart");
  for (const peel of state.peels) placeOnTrack(peel.distance, peel, "peel");
  for (const orb of state.orbs) placeOnTrack(orb.distance, orb, "orb");

  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  let clipY = maxY;
  const drawn = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.total];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 2) * (FOG_DENSITY / 5);
    seg.clip = clipY;
    const cameraZ = state.position - (seg.looped ? track.length : 0);
    project(seg.p1, state.playerX * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, cameraZ, CAMERA_DEPTH);
    project(seg.p2, state.playerX * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, cameraZ, CAMERA_DEPTH);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= clipY) {
      drawn.push(null);
      continue;
    }
    drawSegment(ctx, seg, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    clipY = seg.p1.screen.y;
    drawn.push(seg);
  }

  // Sprites and karts, far to near.
  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const seg = drawn[n];
    if (!seg) continue;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, VIEW_W, seg.clip); ctx.clip();
    for (const pad of seg.boostPads) drawBoostPad(ctx, pad, seg);
    for (const sprite of seg.sprites) drawScenery(ctx, sprite, seg, state.time);
    for (const box of seg.itemBoxes) drawItemBox(ctx, box, seg, state.time);
    const cars = [...seg.cars].sort((a, b) => b.percent - a.percent);
    for (const car of cars) {
      if (car.kind === "peel") { drawPeel(ctx, car.ref, seg); continue; }
      if (car.kind === "orb") { drawOrb(ctx, car.ref, seg, state.time); continue; }
      const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * car.percent;
      const roadX = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * car.percent;
      const kartX = roadX + scale * car.offset * ROAD_WIDTH * VIEW_W / 2;
      const kartY = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * car.percent;
      const kartW = scale * 1280 * VIEW_W / 2;
      if (kartW > 4) drawKart(ctx, car.ref, kartX, kartY, kartW, { lean: seg.curve * 0.12 });
    }
    ctx.restore();
  }

  // Player kart, big in the foreground.
  if (state.mode !== "menu") {
    const speedRatio = state.speed / MAX_SPEED;
    const bounce = Math.sin(state.time * 26) * 2.2 * speedRatio
      + (Math.abs(state.playerX) > 1 ? Math.sin(state.time * 55) * 3.4 : 0);
    const kartW = 300 + speedRatio * 26;
    const kartX = VIEW_W / 2 + input.steer * 14 + state.drift * 26;
    const kartY = VIEW_H - 34 + bounce;
    drawKart(ctx, state.player, kartX, kartY, kartW, {
      lean: input.steer + state.drift * 0.9,
      boosting: state.player.boost > 0,
    });
    // Speed lines while boosting.
    if (state.player.boost > 0) {
      ctx.strokeStyle = "rgba(255,255,255,.28)";
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const lx = VIEW_W / 2 + side * (330 + (i * 53) % 260);
        const ly = 140 + ((i * 97 + state.time * 900) % 520);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + side * 26, ly + 74); ctx.stroke();
      }
    }
  }

  // Particles (drift smoke, confetti, pickup sparkles).
  for (const p of state.particles) {
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (state.mode !== "menu") {
    const message = state.mode === "countdown"
      ? (state.countdown > 0.6 ? String(Math.max(1, Math.ceil(state.countdown - 0.6))) : "GO!")
      : state.message;
    drawHud(ctx, {
      player: state.player, lap: state.lap, laps: LAPS, place: state.place,
      raceTime: state.raceTime, item: state.item,
      driftCharge: state.driftCharge, driftTier: state.driftTier,
      message, subMessage: state.mode === "countdown" ? "Hold W… drift with Shift" : state.subMessage,
      karts: state.karts, trackLength: track.length, mode: state.mode,
    });
    if (state.paused) {
      ctx.fillStyle = "rgba(10,10,34,.55)";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = "#fff";
      ctx.font = "900 italic 64px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2);
      ctx.font = "700 22px 'Trebuchet MS', sans-serif";
      ctx.fillText("Press P to resume · M to mute", VIEW_W / 2, VIEW_H / 2 + 44);
    }
  }
}

// Deterministic screenshot staging (?shot=cover|grid|item|finish):
// real game state, posed at the moment each screenshot should show.
function stageShot(name) {
  resetRace();
  menuEl.hidden = true;
  const place = (kart, ahead, offset) => {
    kart.distance = state.player.distance + ahead;
    kart.offset = offset;
    kart.speed = MAX_SPEED * 0.82;
  };
  if (name === "grid") {
    state.mode = "countdown";
    state.countdown = 2.4;
    state.lastCount = 2;
  } else if (name === "cover") {
    state.mode = "racing";
    state.player.distance = track.length * 1.62;
    state.lap = 2; state.raceTime = 74.6;
    state.position = increase(0, state.player.distance - PLAYER_Z, track.length);
    state.playerX = -0.28; state.player.offset = -0.28;
    state.speed = MAX_SPEED * 1.18; state.player.speed = state.speed;
    state.player.boost = 1.6;
    state.drift = 1; state.driftCharge = 0.72; state.driftTier = 1;
    state.item = "turbo";
    place(state.karts[1], 3900, 0.34);
    place(state.karts[2], 7900, -0.42);
    place(state.karts[3], 12400, 0.1);
    place(state.karts[4], -4200, 0.5);
    place(state.karts[5], -8600, -0.5);
    place(state.karts[6], -13000, 0.2);
    place(state.karts[7], -17500, -0.2);
    showMessage("", "", 0);
  } else if (name === "item") {
    state.mode = "racing";
    state.player.distance = track.length * 0.342;
    state.lap = 1; state.raceTime = 38.2;
    state.position = increase(0, state.player.distance - PLAYER_Z, track.length);
    state.playerX = 0.12; state.player.offset = 0.12;
    state.speed = MAX_SPEED * 0.9; state.player.speed = state.speed;
    state.player.shield = 6;
    state.item = "orb";
    place(state.karts[1], 4600, -0.3);
    place(state.karts[2], 9100, 0.45);
    place(state.karts[3], -3800, -0.45);
    place(state.karts[4], -8200, 0.3);
    place(state.karts[5], -12600, -0.1);
    place(state.karts[6], -16800, 0.55);
    place(state.karts[7], -21000, -0.55);
    state.peels.push({ distance: state.player.distance + 3400, offset: 0.42, owner: state.karts[1], age: 2 });
    state.orbs.push({ distance: state.player.distance + 2600, offset: 0.05, target: state.karts[1], owner: state.player, speed: MAX_SPEED * 1.45 });
  } else if (name === "finish") {
    state.mode = "racing";
    state.player.distance = LAPS * track.length - 2600;
    state.lap = 3; state.raceTime = 168.4;
    state.position = increase(0, state.player.distance - PLAYER_Z, track.length);
    state.playerX = 0; state.player.offset = 0;
    state.speed = MAX_SPEED * 1.22; state.player.speed = state.speed;
    state.player.boost = 1.2;
    state.item = "shield";
    place(state.karts[1], -5600, 0.4);
    place(state.karts[2], -10200, -0.4);
    place(state.karts[3], -14900, 0.15);
    place(state.karts[4], -19600, -0.2);
    place(state.karts[5], -24300, 0.5);
    place(state.karts[6], -29000, -0.5);
    place(state.karts[7], -33700, 0.1);
    showMessage("FINAL LAP!", "The finish is right there", 99);
    spawnParticles(VIEW_W / 2, VIEW_H * 0.3, 70, ["#e63946", "#ffb703", "#2a9d8f", "#4361ee"], 2);
  }
  updatePlaces();
  if (name === "cover") state.place = 4;
}

resetRace();
const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!shot) update(dt);
  else { state.time += dt; }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks for the automated playtest loop.
window.render_game_to_text = () => JSON.stringify({
  mode: state.mode, paused: state.paused, lap: state.lap, laps: LAPS,
  place: state.place, raceTime: Math.round(state.raceTime * 10) / 10,
  player: {
    distance: Math.round(state.player.distance), offset: Math.round(state.playerX * 100) / 100,
    speed: Math.round(state.speed), item: state.item,
    boost: Math.round(state.player.boost * 10) / 10, shield: Math.round(state.player.shield * 10) / 10,
    spin: Math.round(state.player.spin * 10) / 10,
  },
  rivals: state.karts.filter((k) => !k.isPlayer)
    .map((k) => ({ name: k.name, place: k.place, gap: Math.round(k.distance - state.player.distance) })),
  peels: state.peels.length, orbs: state.orbs.length,
  note: "distance grows along track; offset -1..1 is road edge to edge",
});
window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) update(1 / 60);
  render();
};
window.__kartState = state;
