// Neon Harbor Kart — all drawing: sunset sky, pseudo-3D road, vector
// karts and roadside scenery, particles, and the race HUD.
import { ROAD_WIDTH, SHORTCUT } from "./track.js";
import { ITEMS, drawItemIcon } from "./items.js";

export const VIEW_W = 1280;
export const VIEW_H = 800;

export function project(p, cameraX, cameraY, cameraZ, cameraDepth) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = cameraDepth / p.camera.z;
  p.screen.x = Math.round(VIEW_W / 2 + p.screen.scale * p.camera.x * VIEW_W / 2);
  p.screen.y = Math.round(VIEW_H / 2 - p.screen.scale * p.camera.y * VIEW_H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * VIEW_W / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

export function drawSky(ctx, skyOffset, hillOffset, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, "#2b2a63");
  grad.addColorStop(0.38, "#7b4b94");
  grad.addColorStop(0.66, "#e76f51");
  grad.addColorStop(0.88, "#f4a261");
  grad.addColorStop(1, "#ffd9a0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars fading into the dusk at the top.
  ctx.fillStyle = "rgba(255,255,255,.75)";
  for (let i = 0; i < 70; i++) {
    const x = ((i * 173.3) % VIEW_W);
    const y = ((i * 97.7) % 210);
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.3 + i));
    ctx.globalAlpha = tw * (1 - y / 240);
    ctx.fillRect(x, y, 2.2, 2.2);
  }
  ctx.globalAlpha = 1;

  // Low sun with a glow, drifting against the curves.
  const sunX = VIEW_W * 0.68 - skyOffset * 900;
  const sunY = VIEW_H * 0.4;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, "rgba(255,214,140,.95)");
  glow.addColorStop(0.25, "rgba(255,160,90,.55)");
  glow.addColorStop(1, "rgba(255,140,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = "#ffe8b3";
  ctx.beginPath(); ctx.arc(sunX, sunY, 54, 0, Math.PI * 2); ctx.fill();

  // Clouds.
  ctx.fillStyle = "rgba(255,205,190,.8)";
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 331 + time * (4 + i)) % (VIEW_W + 320)) - 160 - skyOffset * 500;
    const cy = 70 + (i % 4) * 52;
    const s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44 * s, cy + 6, 52 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48 * s, cy + 7, 46 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far headland, then the harbor skyline with lit windows.
  drawSilhouette(ctx, hillOffset * 1400, VIEW_H * 0.52, "#4a3a6b", 90, 7);
  drawSilhouette(ctx, skyOffset * 2200, VIEW_H * 0.565, "#2e2450", 56, 13, true);
  // Sea band under the skyline.
  const sea = ctx.createLinearGradient(0, VIEW_H * 0.55, 0, VIEW_H * 0.72);
  sea.addColorStop(0, "#e98a63");
  sea.addColorStop(1, "#277da1");
  ctx.fillStyle = sea;
  ctx.fillRect(0, VIEW_H * 0.55, VIEW_W, VIEW_H * 0.2);
  ctx.fillStyle = "rgba(255,230,180,.55)";
  for (let i = 0; i < 26; i++) {
    const x = ((i * 211 + Math.sin(time * 2 + i) * 14) % VIEW_W);
    ctx.fillRect(x, VIEW_H * 0.565 + (i % 5) * 13, 34 + (i % 3) * 22, 2.4);
  }
}

function drawSilhouette(ctx, offset, baseY, color, amp, peaks, windows = false) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let i = 0; i <= peaks; i++) {
    const x = (i / peaks) * VIEW_W;
    const h = amp * (0.35 + 0.65 * Math.abs(Math.sin(i * 2.7 + offset * 0.004)));
    ctx.lineTo(x, baseY - h);
    if (windows) {
      ctx.fillStyle = "rgba(255,214,140,.9)";
      for (let wnd = 0; wnd < 4; wnd++) {
        ctx.fillRect(x + 8 + wnd * 13, baseY - h + 12 + (wnd % 2) * 16, 5, 7);
      }
      ctx.fillStyle = color;
    }
    ctx.lineTo(x + VIEW_W / peaks / 2, baseY - h * 0.45);
  }
  ctx.lineTo(VIEW_W, baseY);
  ctx.closePath(); ctx.fill();
}

export function drawSegment(ctx, seg, x1, y1, w1, x2, y2, w2) {
  const zone = seg.zone;
  const alt = seg.color === "alt";
  const grass = alt ? zone.grassAlt : zone.grass;
  const rumble = alt ? zone.rumbleAlt : zone.rumble;
  const road = alt ? zone.roadAlt : zone.road;
  const r1 = w1 / 6.5, r2 = w2 / 6.5;
  const l1 = w1 / 36, l2 = w2 / 36;

  ctx.fillStyle = grass;
  ctx.fillRect(0, y2, VIEW_W, y1 - y2);

  // Pier shortcut deck: warm planks outside the right edge.
  const t = seg.index / seg.totalSegments;
  if (t > SHORTCUT.from && t < SHORTCUT.to) {
    polygon(ctx, x1 + w1 + r1, y1, x1 + w1 * 2.05, y1, x2 + w2 * 2.05, y2, x2 + w2 + r2, y2, alt ? "#b07d4f" : "#a9713f");
    ctx.strokeStyle = "rgba(70,42,18,.5)";
    ctx.lineWidth = Math.max(1, w1 / 220);
    ctx.beginPath();
    ctx.moveTo(x1 + w1 * 1.5, y1); ctx.lineTo(x2 + w2 * 1.5, y2);
    ctx.stroke();
  }

  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rumble);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rumble);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, road);

  if (alt) {
    // Lane dashes at thirds.
    for (const laneX of [-0.34, 0.34]) {
      polygon(ctx,
        x1 + w1 * laneX - l1 / 2, y1, x1 + w1 * laneX + l1 / 2, y1,
        x2 + w2 * laneX + l2 / 2, y2, x2 + w2 * laneX - l2 / 2, y2, zone.lane);
    }
  }
  // Start / finish checker strip.
  if (seg.index < 3) {
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const fx1 = x1 - w1 + (2 * w1 * i) / cells, fx2 = x1 - w1 + (2 * w1 * (i + 1)) / cells;
      const gx1 = x2 - w2 + (2 * w2 * i) / cells, gx2 = x2 - w2 + (2 * w2 * (i + 1)) / cells;
      polygon(ctx, fx1, y1, fx2, y1, gx2, y2, gx1, y2, (i + seg.index) % 2 ? "#14142b" : "#f8f9fa");
    }
  }
  // Fog toward the horizon.
  if (seg.fog > 0.02) {
    ctx.globalAlpha = Math.min(0.82, seg.fog);
    ctx.fillStyle = "#e88f67";
    ctx.fillRect(0, y2, VIEW_W, y1 - y2);
    ctx.globalAlpha = 1;
  }
}

export function drawBoostPad(ctx, pad, seg, percent) {
  const scale = seg.p1.screen.scale;
  const roadW = seg.p1.screen.w;
  const x = seg.p1.screen.x + scale * pad.offset * ROAD_WIDTH * VIEW_W / 2;
  const y = seg.p1.screen.y;
  const w = roadW * 0.34, h = Math.max(2, roadW * 0.075);
  if (w < 4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#ffb703";
  ctx.strokeStyle = "#7f4f00";
  ctx.lineWidth = Math.max(1, w / 40);
  for (let i = 0; i < 2; i++) {
    const yy = -i * h * 1.15;
    ctx.beginPath();
    ctx.moveTo(-w / 2, yy); ctx.lineTo(0, yy - h); ctx.lineTo(w / 2, yy);
    ctx.lineTo(w / 2, yy - h * 0.45); ctx.lineTo(0, yy - h * 1.45); ctx.lineTo(-w / 2, yy - h * 0.45);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function drawItemBox(ctx, box, seg, time) {
  if (box.cooldown > 0) return;
  const scale = seg.p1.screen.scale;
  const x = seg.p1.screen.x + scale * box.offset * ROAD_WIDTH * VIEW_W / 2;
  const bob = Math.sin(time * 3.2 + box.spin) * 0.06;
  const y = seg.p1.screen.y - scale * (760 + bob * 700) * VIEW_H / 2;
  const size = scale * 540 * VIEW_W / 2;
  if (size < 3) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 2.4 + box.spin) * 0.16);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, "#a8ecff"); grad.addColorStop(0.5, "#48cae4"); grad.addColorStop(1, "#4361ee");
  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(255,255,255,.95)";
  ctx.lineWidth = Math.max(1.5, size * 0.06);
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${size * 0.72}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", 0, size * 0.04);
  ctx.restore();
}

export function drawPeel(ctx, peel, seg) {
  const scale = seg.p1.screen.scale;
  const x = seg.p1.screen.x + scale * peel.offset * ROAD_WIDTH * VIEW_W / 2;
  const y = seg.p1.screen.y;
  const size = scale * 620 * VIEW_W / 2;
  if (size < 3) return;
  drawItemIcon(ctx, "peel", x, y - size * 0.32, size);
}

export function drawOrb(ctx, orb, seg, time) {
  const scale = seg.p1.screen.scale;
  const x = seg.p1.screen.x + scale * orb.offset * ROAD_WIDTH * VIEW_W / 2;
  const y = seg.p1.screen.y - scale * 800 * VIEW_H / 2;
  const size = scale * 700 * VIEW_W / 2;
  if (size < 3) return;
  const pulse = 1 + Math.sin(time * 14) * 0.12;
  drawItemIcon(ctx, "orb", x, y, size * pulse);
}

// A kart seen from behind-three-quarter: wide rear tyres, spoiler,
// driver with a striped helmet, exhausts that flame on boost.
export function drawKart(ctx, kart, x, y, width, opts = {}) {
  const w = width, h = width * 0.72;
  const lean = opts.lean || 0;
  const spinAngle = kart.spin > 0 ? Math.sin(kart.spin * 16) * 0.9 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean * 0.06 + spinAngle);
  // Shadow
  ctx.fillStyle = "rgba(10,10,30,.35)";
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.09, 0, 0, Math.PI * 2); ctx.fill();

  const tyre = (tx, tw, th) => {
    ctx.fillStyle = "#191924";
    roundRect(ctx, tx - tw / 2, -th, tw, th, tw * 0.32); ctx.fill();
    ctx.fillStyle = "#3d405b";
    roundRect(ctx, tx - tw * 0.3, -th * 0.82, tw * 0.6, th * 0.6, tw * 0.2); ctx.fill();
    ctx.fillStyle = kart.accent;
    ctx.beginPath(); ctx.arc(tx, -th * 0.5, tw * 0.16, 0, Math.PI * 2); ctx.fill();
  };
  tyre(-w * 0.42, w * 0.21, h * 0.42);
  tyre(w * 0.42, w * 0.21, h * 0.42);
  tyre(-w * 0.3, w * 0.13, h * 0.3);
  tyre(w * 0.3, w * 0.13, h * 0.3);

  // Boost flames
  if (kart.boost > 0 || opts.boosting) {
    for (const fx of [-w * 0.16, w * 0.16]) {
      const flame = h * (0.34 + Math.random() * 0.22);
      const grad = ctx.createLinearGradient(0, -h * 0.14, 0, -h * 0.14 + flame);
      grad.addColorStop(0, "#fff3b0"); grad.addColorStop(0.4, "#ffb703"); grad.addColorStop(1, "rgba(230,57,70,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.055, -h * 0.16); ctx.lineTo(fx + w * 0.055, -h * 0.16);
      ctx.lineTo(fx, -h * 0.16 + flame); ctx.closePath(); ctx.fill();
    }
  }

  // Bodywork
  ctx.fillStyle = kart.color;
  roundRect(ctx, -w * 0.4, -h * 0.46, w * 0.8, h * 0.34, w * 0.09); ctx.fill();
  ctx.fillStyle = kart.accent;
  roundRect(ctx, -w * 0.4, -h * 0.46, w * 0.8, h * 0.1, w * 0.05); ctx.fill();
  // Nose cone peeking ahead
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.17, -h * 0.44); ctx.lineTo(w * 0.17, -h * 0.44);
  ctx.lineTo(w * 0.09, -h * 0.62); ctx.lineTo(-w * 0.09, -h * 0.62);
  ctx.closePath(); ctx.fill();
  // Seat + driver suit
  ctx.fillStyle = "#23233a";
  roundRect(ctx, -w * 0.19, -h * 0.66, w * 0.38, h * 0.3, w * 0.07); ctx.fill();
  ctx.fillStyle = kart.color;
  roundRect(ctx, -w * 0.15, -h * 0.72, w * 0.3, h * 0.3, w * 0.08); ctx.fill();
  // Arms to the wheel
  ctx.strokeStyle = kart.color;
  ctx.lineWidth = w * 0.075; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-w * 0.14, -h * 0.64); ctx.lineTo(-w * 0.24, -h * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.14, -h * 0.64); ctx.lineTo(w * 0.24, -h * 0.5); ctx.stroke();
  // Helmet with stripe and visor hint
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.82, w * 0.135, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(0, -h * 0.82, w * 0.135, Math.PI * 1.15, Math.PI * 1.85); ctx.lineTo(0, -h * 0.82); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.beginPath(); ctx.ellipse(-w * 0.055, -h * 0.88, w * 0.045, w * 0.028, -0.5, 0, Math.PI * 2); ctx.fill();
  // Spoiler
  ctx.fillStyle = "#23233a";
  ctx.fillRect(-w * 0.34, -h * 0.62, w * 0.06, h * 0.18);
  ctx.fillRect(w * 0.28, -h * 0.62, w * 0.06, h * 0.18);
  ctx.fillStyle = kart.accent;
  roundRect(ctx, -w * 0.41, -h * 0.7, w * 0.82, h * 0.09, w * 0.04); ctx.fill();
  // Exhausts
  ctx.fillStyle = "#8d99ae";
  for (const fx of [-w * 0.16, w * 0.16]) {
    ctx.beginPath(); ctx.arc(fx, -h * 0.17, w * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2b2d42";
    ctx.beginPath(); ctx.arc(fx, -h * 0.17, w * 0.028, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8d99ae";
  }
  // Shield bubble
  if (kart.shield > 0) {
    ctx.strokeStyle = "rgba(120,225,255,.95)";
    ctx.fillStyle = "rgba(120,225,255,.16)";
    ctx.lineWidth = Math.max(2, w * 0.018);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.48, w * 0.58, h * 0.56, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.beginPath(); ctx.ellipse(-w * 0.3, -h * 0.8, w * 0.1, h * 0.05, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Name plate for rivals (readable in screenshots, fades when tiny)
  if (!kart.isPlayer && width > 64 && width < 300) {
    ctx.save();
    ctx.font = `800 ${Math.min(21, Math.max(11, width * 0.13))}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = "center";
    const label = `${kart.place} ${kart.name}`;
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = "rgba(15,17,48,.72)";
    roundRect(ctx, x - tw / 2, y - h - width * 0.2, tw, Math.max(17, width * 0.19), 8);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(label, x, y - h - width * 0.2 + Math.max(13, width * 0.145));
    ctx.restore();
  }
}

export function drawScenery(ctx, sprite, seg, time) {
  const scale = seg.p1.screen.scale;
  const x = seg.p1.screen.x + scale * sprite.offset * ROAD_WIDTH * VIEW_W / 2;
  const y = seg.p1.screen.y;
  const unit = scale * VIEW_W / 2;
  if (unit < 0.004) return;
  const s = sprite.seed;
  ctx.save();
  ctx.translate(x, y);
  switch (sprite.kind) {
    case "palm": {
      const hgt = 2600 * unit;
      ctx.strokeStyle = "#7f5539"; ctx.lineWidth = Math.max(1, 90 * unit); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(220 * unit, -hgt * 0.6, 420 * unit, -hgt); ctx.stroke();
      ctx.strokeStyle = "#2d6a4f"; ctx.lineWidth = Math.max(1, 70 * unit);
      for (let i = 0; i < 6; i++) {
        const a = -0.3 - i * 0.5 + Math.sin(time * 1.4 + s * 9) * 0.04;
        ctx.beginPath(); ctx.moveTo(420 * unit, -hgt);
        ctx.quadraticCurveTo(420 * unit + Math.cos(a) * 700 * unit, -hgt + Math.sin(a) * 500 * unit - 260 * unit,
          420 * unit + Math.cos(a) * 1150 * unit, -hgt + Math.sin(a) * 700 * unit + 180 * unit);
        ctx.stroke();
      }
      break;
    }
    case "pine": {
      const hgt = 3000 * unit;
      ctx.fillStyle = "#5f4632"; ctx.fillRect(-60 * unit, -500 * unit, 120 * unit, 500 * unit);
      ctx.fillStyle = "#1b4332";
      for (let i = 0; i < 3; i++) {
        const wdt = (1500 - i * 380) * unit, base = -400 * unit - i * hgt * 0.24;
        ctx.beginPath(); ctx.moveTo(-wdt / 2, base); ctx.lineTo(wdt / 2, base); ctx.lineTo(0, base - hgt * 0.42); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case "lamp": {
      const hgt = 2400 * unit;
      ctx.strokeStyle = "#2b2d42"; ctx.lineWidth = Math.max(1, 70 * unit);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -hgt); ctx.lineTo((sprite.offset > 0 ? -1 : 1) * 520 * unit, -hgt); ctx.stroke();
      const lx = (sprite.offset > 0 ? -1 : 1) * 520 * unit;
      const glow = ctx.createRadialGradient(lx, -hgt, 2, lx, -hgt, 380 * unit);
      glow.addColorStop(0, "rgba(255,224,150,.95)"); glow.addColorStop(1, "rgba(255,200,100,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, -hgt, 380 * unit, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe8a3";
      ctx.beginPath(); ctx.arc(lx, -hgt, 110 * unit, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "crate": {
      const size = 780 * unit;
      ctx.fillStyle = "#b07d4f"; ctx.fillRect(-size / 2, -size, size, size);
      ctx.fillStyle = "#96683d"; ctx.fillRect(-size / 2, -size * 1.72, size * 0.78, size * 0.72);
      ctx.strokeStyle = "rgba(70,42,18,.65)"; ctx.lineWidth = Math.max(1, 36 * unit);
      ctx.strokeRect(-size / 2, -size, size, size);
      ctx.beginPath(); ctx.moveTo(-size / 2, -size); ctx.lineTo(size / 2, 0); ctx.moveTo(size / 2, -size); ctx.lineTo(-size / 2, 0); ctx.stroke();
      break;
    }
    case "stall": {
      const wdt = 1480 * unit, hgt = 1180 * unit;
      ctx.fillStyle = "#8a5a3b"; ctx.fillRect(-wdt / 2, -hgt * 0.62, wdt, hgt * 0.62);
      const awning = ["#e63946", "#2a9d8f", "#f77f00", "#4361ee"][Math.floor(s * 4)];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? "#f4f1de" : awning;
        ctx.beginPath();
        ctx.moveTo(-wdt * 0.58 + (wdt * 1.16 * i) / 6, -hgt * 0.62);
        ctx.lineTo(-wdt * 0.58 + (wdt * 1.16 * (i + 1)) / 6, -hgt * 0.62);
        ctx.lineTo(-wdt * 0.42 + (wdt * 0.84 * (i + 1)) / 6, -hgt);
        ctx.lineTo(-wdt * 0.42 + (wdt * 0.84 * i) / 6, -hgt);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#ffd166";
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-wdt * 0.36 + i * wdt * 0.18, -hgt * 0.5, 95 * unit, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case "mast": {
      const hgt = 3400 * unit;
      ctx.strokeStyle = "#5f4632"; ctx.lineWidth = Math.max(1, 60 * unit);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -hgt); ctx.stroke();
      ctx.fillStyle = "rgba(244,241,222,.92)";
      ctx.beginPath(); ctx.moveTo(0, -hgt); ctx.lineTo(0, -hgt * 0.25); ctx.lineTo(950 * unit, -hgt * 0.3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#6d597a";
      ctx.beginPath(); ctx.moveTo(-800 * unit, 0); ctx.lineTo(900 * unit, 0); ctx.lineTo(620 * unit, -330 * unit); ctx.lineTo(-520 * unit, -330 * unit); ctx.closePath(); ctx.fill();
      break;
    }
    case "flag": {
      const hgt = 2100 * unit;
      ctx.strokeStyle = "#2b2d42"; ctx.lineWidth = Math.max(1, 45 * unit);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -hgt); ctx.stroke();
      const wave = Math.sin(time * 5 + s * 12) * 90 * unit;
      ctx.fillStyle = ["#e63946", "#ffb703", "#2a9d8f", "#4361ee"][Math.floor(s * 4)];
      ctx.beginPath();
      ctx.moveTo(0, -hgt); ctx.lineTo(760 * unit, -hgt + 170 * unit + wave);
      ctx.lineTo(0, -hgt + 420 * unit); ctx.closePath(); ctx.fill();
      break;
    }
    case "rock": {
      ctx.fillStyle = "#6c757d";
      ctx.beginPath();
      ctx.moveTo(-700 * unit, 0); ctx.lineTo(-380 * unit, -760 * unit); ctx.lineTo(180 * unit, -980 * unit);
      ctx.lineTo(720 * unit, -420 * unit); ctx.lineTo(760 * unit, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.25)";
      ctx.beginPath(); ctx.moveTo(-380 * unit, -760 * unit); ctx.lineTo(180 * unit, -980 * unit); ctx.lineTo(300 * unit, -500 * unit); ctx.closePath(); ctx.fill();
      break;
    }
    case "buoy": {
      ctx.fillStyle = "#e63946";
      ctx.beginPath(); ctx.arc(0, -260 * unit, 300 * unit, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f4f1de"; ctx.fillRect(-300 * unit, -330 * unit, 600 * unit, 140 * unit);
      break;
    }
    case "lighthouse": {
      const hgt = 5600 * unit, wdt = 950 * unit;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? "#e63946" : "#f4f1de";
        const bw = wdt * (1 - i * 0.09), tw = wdt * (1 - (i + 1) * 0.09);
        const y0 = -hgt * (i / 5), y1 = -hgt * ((i + 1) / 5);
        ctx.beginPath(); ctx.moveTo(-bw / 2, y0); ctx.lineTo(bw / 2, y0); ctx.lineTo(tw / 2, y1); ctx.lineTo(-tw / 2, y1); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#23233a"; ctx.fillRect(-wdt * 0.34, -hgt * 1.12, wdt * 0.68, hgt * 0.12);
      const beamA = Math.sin(time * 0.7) * 0.5;
      const grad = ctx.createLinearGradient(0, -hgt * 1.06, Math.cos(beamA) * 5200 * unit, -hgt * 1.06 + Math.sin(beamA) * 1600 * unit);
      grad.addColorStop(0, "rgba(255,240,180,.75)"); grad.addColorStop(1, "rgba(255,240,180,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -hgt * 1.06);
      ctx.lineTo(Math.cos(beamA) * 5200 * unit, -hgt * 1.06 + Math.sin(beamA) * 1600 * unit - 420 * unit);
      ctx.lineTo(Math.cos(beamA) * 5200 * unit, -hgt * 1.06 + Math.sin(beamA) * 1600 * unit + 420 * unit);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffe8a3";
      ctx.beginPath(); ctx.arc(0, -hgt * 1.06, 170 * unit, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "gantry": case "arch": {
      const roadHalf = seg.p1.screen.w;
      const postX = roadHalf * 1.22;
      const topY = -2650 * unit;
      ctx.fillStyle = "#23233a";
      ctx.fillRect(-postX - 90 * unit, topY, 180 * unit, -topY);
      ctx.fillRect(postX - 90 * unit, topY, 180 * unit, -topY);
      const bannerH = 560 * unit;
      ctx.fillStyle = sprite.kind === "gantry" ? "#14142b" : "#355070";
      roundRect(ctx, -postX - 160 * unit, topY - bannerH, (postX + 160 * unit) * 2, bannerH, 90 * unit);
      ctx.fill();
      if (sprite.kind === "gantry") {
        const cells = 16;
        for (let i = 0; i < cells; i++) {
          ctx.fillStyle = i % 2 ? "#f8f9fa" : "#14142b";
          ctx.fillRect(-postX - 160 * unit + ((postX + 160 * unit) * 2 * i) / cells, topY - bannerH, ((postX + 160 * unit) * 2) / cells, bannerH * 0.32);
        }
      }
      ctx.fillStyle = "#ffd166";
      ctx.font = `900 italic ${Math.max(6, 340 * unit)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(sprite.kind === "gantry" ? "NEON HARBOR GRAND PRIX" : "LIGHTHOUSE HILL", 0, topY - bannerH * 0.38);
      break;
    }
    case "shortcutSign": {
      const hgt = 1900 * unit;
      ctx.fillStyle = "#5f4632"; ctx.fillRect(-60 * unit, -hgt, 120 * unit, hgt);
      ctx.fillStyle = "#ffb703";
      roundRect(ctx, -950 * unit, -hgt - 620 * unit, 1900 * unit, 620 * unit, 110 * unit); ctx.fill();
      ctx.fillStyle = "#221133";
      ctx.font = `900 ${Math.max(6, 300 * unit)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("PIER SHORTCUT →", 0, -hgt - 310 * unit);
      break;
    }
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(15,17,48,.78)";
  ctx.strokeStyle = "rgba(255,209,102,.65)";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill(); ctx.stroke();
}

export function formatTime(seconds) {
  if (seconds == null) return "--:--.-";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

const PLACE_WORDS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

export function drawHud(ctx, state) {
  const { player, lap, laps, place, raceTime, item, driftCharge, driftTier, message, subMessage, karts, trackLength } = state;
  ctx.save();
  ctx.textBaseline = "alphabetic";

  // Lap + position, top-left.
  hudPanel(ctx, 22, 20, 252, 96);
  ctx.fillStyle = "#ffd166";
  ctx.font = "900 italic 44px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(PLACE_WORDS[place - 1], 40, 72);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 25px 'Trebuchet MS', sans-serif";
  ctx.fillText(`LAP ${Math.min(lap, laps)}/${laps}`, 142, 56);
  ctx.font = "700 19px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#c9d8ff";
  ctx.fillText(formatTime(raceTime), 142, 86);
  if (lap === laps && state.mode === "racing") {
    ctx.fillStyle = "#ff8fa3";
    ctx.font = "900 17px 'Trebuchet MS', sans-serif";
    ctx.fillText("FINAL LAP!", 40, 104);
  }

  // Standings tower, top-right.
  hudPanel(ctx, VIEW_W - 218, 20, 196, 34 + karts.length * 27);
  ctx.font = "900 17px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#ffd166";
  ctx.fillText("STANDINGS", VIEW_W - 200, 46);
  const sorted = [...karts].sort((a, b) => a.place - b.place);
  sorted.forEach((kart, i) => {
    const y = 74 + i * 27;
    ctx.fillStyle = kart.color;
    roundRect(ctx, VIEW_W - 200, y - 15, 20, 18, 5); ctx.fill();
    ctx.font = kart.isPlayer ? "900 18px 'Trebuchet MS', sans-serif" : "700 17px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = kart.isPlayer ? "#ffd166" : "#eef4ff";
    ctx.fillText(`${kart.place}. ${kart.name}`, VIEW_W - 172, y);
  });

  // Minimap: a stylised harbor loop with every kart as a dot.
  const mapX = VIEW_W / 2, mapY = 92, mapR = 62;
  ctx.fillStyle = "rgba(15,17,48,.62)";
  ctx.beginPath(); ctx.arc(mapX, mapY, mapR + 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const r = mapR * (0.78 + 0.22 * Math.sin(a * 3 + 1.2));
    const px = mapX + Math.cos(a) * r, py = mapY + Math.sin(a) * r * 0.82;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  for (const kart of karts) {
    const frac = ((kart.distance % trackLength) + trackLength) % trackLength / trackLength;
    const a = frac * Math.PI * 2 - Math.PI / 2;
    const r = mapR * (0.78 + 0.22 * Math.sin(a * 3 + 1.2));
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = "#fff"; ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(mapX + Math.cos(a) * r, mapY + Math.sin(a) * r * 0.82, kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }

  // Item slot, bottom-left.
  hudPanel(ctx, 22, VIEW_H - 128, 196, 106);
  ctx.font = "900 15px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#ffd166";
  ctx.fillText("ITEM  [SPACE]", 38, VIEW_H - 102);
  if (item) {
    drawItemIcon(ctx, item, 72, VIEW_H - 62, 58);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 19px 'Trebuchet MS', sans-serif";
    const words = ITEMS[item].name.split(" ");
    ctx.fillText(words[0], 112, VIEW_H - 72);
    ctx.fillText(words.slice(1).join(" "), 112, VIEW_H - 48);
  } else {
    ctx.fillStyle = "rgba(255,255,255,.45)";
    ctx.font = "800 20px 'Trebuchet MS', sans-serif";
    ctx.fillText("— empty —", 52, VIEW_H - 58);
    ctx.font = "700 14px 'Trebuchet MS', sans-serif";
    ctx.fillText("hit a ? box", 58, VIEW_H - 36);
  }

  // Speed + drift meter, bottom-right.
  hudPanel(ctx, VIEW_W - 248, VIEW_H - 128, 226, 106);
  const kmh = Math.round(Math.abs(player.speed) / 12000 * 168);
  ctx.textAlign = "right";
  ctx.fillStyle = player.boost > 0 ? "#ffb703" : "#ffffff";
  ctx.font = "900 italic 52px 'Trebuchet MS', sans-serif";
  ctx.fillText(String(kmh), VIEW_W - 96, VIEW_H - 66);
  ctx.font = "800 18px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#c9d8ff";
  ctx.fillText("km/h", VIEW_W - 40, VIEW_H - 66);
  ctx.textAlign = "left";
  ctx.font = "900 14px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#ffd166";
  ctx.fillText("DRIFT", VIEW_W - 230, VIEW_H - 40);
  ctx.fillStyle = "rgba(255,255,255,.18)";
  roundRect(ctx, VIEW_W - 168, VIEW_H - 52, 128, 14, 7); ctx.fill();
  if (driftCharge > 0) {
    ctx.fillStyle = driftTier >= 2 ? "#ff8500" : driftTier >= 1 ? "#48cae4" : "#90e0a8";
    roundRect(ctx, VIEW_W - 168, VIEW_H - 52, 128 * Math.min(1, driftCharge), 14, 7); ctx.fill();
  }

  // Centre message (countdown, final lap, finish...).
  if (message) {
    ctx.textAlign = "center";
    ctx.font = "900 italic 92px 'Trebuchet MS', sans-serif";
    ctx.lineWidth = 12; ctx.strokeStyle = "rgba(20,16,48,.85)";
    ctx.strokeText(message, VIEW_W / 2, VIEW_H * 0.4);
    ctx.fillStyle = "#ffd166";
    ctx.fillText(message, VIEW_W / 2, VIEW_H * 0.4);
    if (subMessage) {
      ctx.font = "800 28px 'Trebuchet MS', sans-serif";
      ctx.lineWidth = 7;
      ctx.strokeText(subMessage, VIEW_W / 2, VIEW_H * 0.4 + 48);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(subMessage, VIEW_W / 2, VIEW_H * 0.4 + 48);
    }
  }
  ctx.restore();
}
