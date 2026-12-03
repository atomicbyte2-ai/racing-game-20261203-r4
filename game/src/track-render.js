// Track rendering: the ribbon, kerbs at the corners, the checkered start line,
// the run-off and the scenery that makes each track recognisable at a glance.

import { mulberry32 } from './rng.js';

// Precompute the scenery once per track: trees and bushes placed clear of the
// asphalt, plus sand patches near the sea edge of Sunset Bay.
export function buildScenery(track, seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const trees = [];
  const bushes = [];
  const b = track.bounds;
  const pad = 90;
  for (let i = 0; i < 240; i++) {
    const x = b.minX - pad + rng() * (b.maxX - b.minX + pad * 2);
    const y = b.minY - pad + rng() * (b.maxY - b.minY + pad * 2);
    // Keep scenery off the road and off the run-off.
    let clear = true;
    for (let s = 0; s < track.samples.length; s += 4) {
      const dx = track.samples[s].x - x;
      const dy = track.samples[s].y - y;
      if (dx * dx + dy * dy < (track.halfWidth + 55) * (track.halfWidth + 55)) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    if (rng() < 0.55) trees.push({ x, y, r: 12 + rng() * 14 });
    else bushes.push({ x, y, r: 6 + rng() * 8 });
  }
  return { trees, bushes };
}

export function drawTrack(ctx, track, scenery) {
  const s = track.samples;
  const n = s.length;

  // Run-off: a sand-coloured ribbon under the asphalt.
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d9c08a';
  ctx.lineWidth = track.width + 44;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = s[i % n];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.stroke();

  // Asphalt.
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = track.width;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = s[i % n];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.stroke();

  // Edge lines, so the road reads even where the kerbs stop.
  ctx.strokeStyle = '#f2ede0';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = s[i % n];
      const b = s[(i + 1) % n];
      const tx = b.x - a.x;
      const ty = b.y - a.y;
      const len = Math.hypot(tx, ty) || 1;
      const x = a.x + (-ty / len) * side * (track.halfWidth - 4);
      const y = a.y + (tx / len) * side * (track.halfWidth - 4);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // Kerbs at the corners: red/white blocks along both edges where the
  // curvature bites, so braking zones are visible before you reach them.
  for (let i = 0; i < n; i += 2) {
    if (track.curvature[i] < 0.0016) continue;
    const a = s[i];
    const b = s[(i + 1) % n];
    const tx = b.x - a.x;
    const ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    const ux = tx / len;
    const uy = ty / len;
    const nx = -uy;
    const ny = ux;
    const block = Math.floor(i / 14) % 2 === 0;
    ctx.fillStyle = block ? '#e23b3b' : '#f5f2e8';
    for (const side of [-1, 1]) {
      const cx = a.x + nx * side * (track.halfWidth - 2);
      const cy = a.y + ny * side * (track.halfWidth - 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(uy, ux));
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }
  }

  // Centre dashes.
  ctx.strokeStyle = 'rgba(242, 237, 224, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = s[i % n];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  drawStartLine(ctx, track);
  ctx.restore();

  // Scenery, drawn over the grass but under the cars.
  drawScenery(ctx, scenery);
}

function drawStartLine(ctx, track) {
  const p = track.samples[track.startIndex];
  const q = track.samples[(track.startIndex + 1) % track.samples.length];
  const angle = Math.atan2(q.y - p.y, q.x - p.x);
  const half = track.halfWidth;
  const cols = 8;
  const rows = 2;
  const cellW = (half * 2) / cols;
  const cellH = 11;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#141414' : '#f5f2e8';
      ctx.fillRect(-half + c * cellW, -cellH + r * cellH, cellW, cellH);
    }
  }
  ctx.restore();
}

function drawScenery(ctx, scenery) {
  ctx.save();
  for (const b of scenery.bushes) {
    ctx.fillStyle = '#4c8a3f';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const t of scenery.trees) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.arc(t.x + 5, t.y + 6, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7a2e';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9a3a';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// One car, drawn from its silhouette: each rival is a different shape, so the
// field reads at a glance. Player gets a marker chevron above the roof.
export function drawCar(ctx, car) {
  const L = car.shape === 'long' ? 40 : car.shape === 'compact' ? 30 : 36;
  const W = car.shape === 'wide' ? 24 : car.shape === 'compact' ? 17 : 20;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(3, 4, L / 2 + 3, W / 2 + 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#151515';
  const wheelX = L / 2 - 8;
  const wheelY = W / 2 - 1;
  ctx.fillRect(-wheelX - 5, -wheelY - 3, 10, 5);
  ctx.fillRect(-wheelX - 5, wheelY - 2, 10, 5);
  ctx.fillRect(wheelX - 5, -wheelY - 3, 10, 5);
  ctx.fillRect(wheelX - 5, wheelY - 2, 10, 5);
  // Body: nose taper depends on the silhouette.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  if (car.shape === 'wedge') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 10, -W / 2);
    ctx.lineTo(-L / 2, -W / 2 + 2);
    ctx.lineTo(-L / 2, W / 2 - 2);
    ctx.lineTo(L / 2 - 10, W / 2);
  } else if (car.shape === 'long') {
    ctx.moveTo(L / 2 - 4, -W / 2 + 3);
    ctx.lineTo(L / 2, 0);
    ctx.lineTo(L / 2 - 4, W / 2 - 3);
    ctx.lineTo(-L / 2 + 2, W / 2);
    ctx.lineTo(-L / 2, 0);
    ctx.lineTo(-L / 2 + 2, -W / 2);
  } else {
    const r = 5;
    ctx.moveTo(-L / 2 + r, -W / 2);
    ctx.lineTo(L / 2 - r, -W / 2);
    ctx.quadraticCurveTo(L / 2, -W / 2, L / 2, -W / 2 + r);
    ctx.lineTo(L / 2, W / 2 - r);
    ctx.quadraticCurveTo(L / 2, W / 2, L / 2 - r, W / 2);
    ctx.lineTo(-L / 2 + r, W / 2);
    ctx.quadraticCurveTo(-L / 2, W / 2, -L / 2, W / 2 - r);
    ctx.lineTo(-L / 2, -W / 2 + r);
    ctx.quadraticCurveTo(-L / 2, -W / 2, -L / 2 + r, -W / 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cabin / windshield.
  ctx.fillStyle = '#101826';
  const cabL = L * 0.42;
  const cabW = W * 0.62;
  ctx.beginPath();
  ctx.roundRect(-cabL / 2 + 2, -cabW / 2, cabL, cabW, 4);
  ctx.fill();
  // Number roundel on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141414';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -2, 0.5);
  // Headlights.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(L / 2 - 2, -W / 2 + 3, 2.5, 4);
  ctx.fillRect(L / 2 - 2, W / 2 - 7, 2.5, 4);
  ctx.restore();

  if (car.isPlayer) {
    // Yellow chevron above the player so you never lose your car in the pack.
    ctx.save();
    ctx.translate(car.x, car.y - 30);
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-8, -4);
    ctx.lineTo(8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
