// Neon Harbor Kart — item system. Boxes hand out stronger comebacks the
// further back you are, so a race is never decided on lap one.
export const ITEMS = {
  turbo: { name: "SPARK TURBO", icon: "⚡", color: "#ffb703", blurb: "Big boost, right now" },
  shield: { name: "BUBBLE SHIELD", icon: "◯", color: "#48cae4", blurb: "Blocks one hit" },
  peel: { name: "HARBOR PEEL", icon: "🍌", color: "#ffe45e", blurb: "Drop it behind you" },
  orb: { name: "SEEKER ORB", icon: "◎", color: "#f72585", blurb: "Hunts the kart ahead" },
};

export function rollItem(place, rand = Math.random) {
  // place: 1 (leading) .. 8 (last). Leaders defend, trailers attack.
  const table = place <= 2
    ? [["peel", 0.45], ["shield", 0.35], ["turbo", 0.2]]
    : place <= 5
      ? [["turbo", 0.35], ["orb", 0.25], ["shield", 0.2], ["peel", 0.2]]
      : [["turbo", 0.45], ["orb", 0.4], ["shield", 0.15]];
  let roll = rand();
  for (const [item, weight] of table) {
    roll -= weight;
    if (roll <= 0) return item;
  }
  return "turbo";
}

export function drawItemIcon(ctx, itemKey, x, y, size) {
  const item = ITEMS[itemKey];
  if (!item) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = item.color;
  ctx.strokeStyle = "rgba(20,16,48,.85)";
  ctx.lineWidth = Math.max(2, size * 0.07);
  if (itemKey === "turbo") {
    ctx.beginPath();
    ctx.moveTo(size * 0.12, -size * 0.5); ctx.lineTo(-size * 0.34, size * 0.12);
    ctx.lineTo(-size * 0.02, size * 0.12); ctx.lineTo(-size * 0.14, size * 0.5);
    ctx.lineTo(size * 0.36, -size * 0.14); ctx.lineTo(size * 0.02, -size * 0.14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (itemKey === "shield") {
    ctx.beginPath(); ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
    ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(-size * 0.15, -size * 0.16, size * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fill();
  } else if (itemKey === "peel") {
    ctx.beginPath();
    ctx.arc(0, size * 0.05, size * 0.42, Math.PI * 0.15, Math.PI * 1.05);
    ctx.arc(size * 0.08, -size * 0.12, size * 0.34, Math.PI * 1.02, Math.PI * 0.2, true);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#6a994e"; ctx.fillRect(-size * 0.05, -size * 0.52, size * 0.1, size * 0.18);
  } else if (itemKey === "orb") {
    ctx.beginPath(); ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.09, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
