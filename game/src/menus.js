// Title, track select and results screens. Buttons are canvas rects the mouse
// can click and keys can trigger; the same actions run from either.

import { formatTime, LAPS_TOTAL, racePositions } from './race-rules.js';
import { TRACKS } from './track-data.js';

export function drawTitle(ctx, W, H, selectedTrack) {
  ctx.save();
  // Sunset backdrop bands.
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1b2a4a');
  grad.addColorStop(0.55, '#c65a3c');
  grad.addColorStop(1, '#f2a65a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f7d774';
  ctx.beginPath();
  ctx.arc(W - 168, 148, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('NEON COAST GP', W / 2, 130);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Top-down arcade racing · 6 cars · 3 laps · brake early, drift late', W / 2, 168);

  // Track cards: click one or press 1 / 2.
  const cardW = 420;
  const cardH = 240;
  const gap = 60;
  const x0 = W / 2 - cardW - gap / 2;
  const y0 = 300;
  const cards = [];
  TRACKS.forEach((t, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = i === selectedTrack;
    ctx.fillStyle = selected ? 'rgba(255, 210, 62, 0.95)' : 'rgba(12, 16, 24, 0.82)';
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.beginPath();
    ctx.roundRect(x, y0, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();
    // Mini track shape.
    ctx.save();
    ctx.strokeStyle = selected ? '#141414' : '#e8eef4';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const b = trackMiniBounds(t);
    t.points.forEach((p, j) => {
      const px = x + 30 + ((p.x - b.minX) / (b.maxX - b.minX)) * (cardW - 60);
      const py = y0 + 66 + ((p.y - b.minY) / (b.maxY - b.minY)) * 110;
      if (j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = selected ? '#141414' : '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${i + 1}. ${t.name}`, x + cardW / 2, y0 + 44);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = selected ? '#3a3a3a' : '#cdd8e4';
    ctx.fillText(t.tag, x + cardW / 2, y0 + 206);
    cards.push({ x, y: y0, w: cardW, h: cardH, track: i });
  });

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Click a track, or press 1 / 2, then ENTER to race', W / 2, 600);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Arrows / WASD drive · SPACE handbrake · R restart · ESC title', W / 2, 634);
  ctx.fillStyle = '#cdd8e4';
  ctx.font = '15px sans-serif';
  ctx.fillText('Original game — no real circuits, no licensed cars. Built for make.fun.', W / 2, 668);
  ctx.restore();
  return cards;
}

function trackMiniBounds(t) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of t.points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

// Results table after the finish: positions, total times, best laps.
export function drawResults(ctx, W, H, race, player) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
  ctx.fillRect(0, 0, W, H);
  const positions = racePositions(race);
  const playerPos = positions.indexOf(player) + 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = playerPos === 1 ? '#ffd23e' : '#ffffff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(playerPos === 1 ? 'YOU WIN!' : `P${playerPos} — RACE OVER`, W / 2, 96);
  ctx.fillStyle = '#cdd8e4';
  ctx.font = '20px sans-serif';
  ctx.fillText(`${race.track.def.name} · ${LAPS_TOTAL} laps · ${race.cars.length} cars`, W / 2, 132);

  const tableW = 760;
  const tableX = W / 2 - tableW / 2;
  const rowH = 52;
  const y0 = 176;
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa3b5';
  ctx.fillText('POS', tableX + 16, y0 - 8);
  ctx.fillText('DRIVER', tableX + 90, y0 - 8);
  ctx.fillText('TOTAL', tableX + 420, y0 - 8);
  ctx.fillText('BEST LAP', tableX + 580, y0 - 8);
  positions.forEach((car, i) => {
    const y = y0 + i * rowH;
    const isPlayer = car === player;
    ctx.fillStyle = isPlayer ? 'rgba(255, 210, 62, 0.22)' : i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
    ctx.beginPath();
    ctx.roundRect(tableX, y, tableW, rowH - 6, 8);
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(tableX + 52, y + (rowH - 6) / 2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141414';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(car.number), tableX + 52, y + (rowH - 6) / 2 + 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}`, tableX + 16, y + 32);
    ctx.fillText(`${car.name}${isPlayer ? '  (YOU)' : ''}`, tableX + 90, y + 32);
    ctx.font = '19px sans-serif';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : 'DNF', tableX + 420, y + 32);
    ctx.fillText(formatTime(car.bestLap), tableX + 580, y + 32);
  });

  // Buttons: replay, next track, title.
  const buttons = [];
  const labels = [
    { label: 'REPLAY  (R)', action: 'replay' },
    { label: 'NEXT TRACK  (N)', action: 'next' },
    { label: 'TITLE  (ESC)', action: 'title' },
  ];
  const bw = 220;
  const bh = 54;
  const totalW = labels.length * bw + (labels.length - 1) * 24;
  let bx = W / 2 - totalW / 2;
  const by = y0 + positions.length * rowH + 36;
  labels.forEach((b) => {
    ctx.fillStyle = 'rgba(255, 210, 62, 0.95)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#141414';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, bx + bw / 2, by + 34);
    buttons.push({ x: bx, y: by, w: bw, h: bh, action: b.action });
    bx += bw + 24;
  });
  ctx.restore();
  return buttons;
}

export function insideButton(b, x, y) {
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}
