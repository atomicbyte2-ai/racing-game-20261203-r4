// The HUD lives off the road: corners and edges of the screen, big enough to
// read when the screenshot is shrunk to 300 px wide.

import { formatTime, LAPS_TOTAL, racePositions } from './race-rules.js';
import { CAR_TOP_SPEED } from './car-physics.js';
import { clamp } from './rng.js';

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 16, 24, 0.82)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function kmh(speedPx) {
  return Math.round(Math.abs(speedPx) * 0.54);
}

export function drawHud(ctx, W, H, race, player) {
  const positions = racePositions(race);
  const pos = positions.indexOf(player) + 1;
  const total = race.cars.length;

  // Top-left: lap and position.
  panel(ctx, 14, 14, 208, 86);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, LAPS_TOTAL)}/${LAPS_TOTAL}`, 28, 48);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`POS ${pos}/${total}`, 28, 80);

  // Top-right: speed readout with a gauge arc.
  panel(ctx, W - 222, 14, 208, 86);
  const speed = kmh(player.speed);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${speed}`, W - 78, 58);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText('km/h', W - 30, 58);
  const frac = clamp(Math.abs(player.speed) / CAR_TOP_SPEED, 0, 1);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(W - 178, 58, 26, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  ctx.strokeStyle = frac > 0.85 ? '#ff5a3c' : '#37d67a';
  ctx.beginPath();
  ctx.arc(W - 178, 58, 26, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * frac));
  ctx.stroke();
  ctx.fillStyle = player.offTrack ? '#ffb03a' : '#37d67a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.offTrack ? 'OFF TRACK' : player.drifting ? 'DRIFT!' : player.scraping ? 'WALL!' : 'ON TRACK', W - 208, 88);

  // Top-centre: race clock and best lap.
  panel(ctx, W / 2 - 130, 14, 260, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatTime(race.time), W / 2, 42);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText(`BEST LAP ${player.bestLap > 0 ? formatTime(player.bestLap) : '--:--.---'}`, W / 2, 64);

  // Bottom-left: last lap + controls hint, small.
  panel(ctx, 14, H - 64, 300, 50);
  ctx.fillStyle = '#cdd8e4';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'left';
  const last = player.lapTimes.length > 0 ? player.lapTimes[player.lapTimes.length - 1] : 0;
  ctx.fillText(`LAST LAP ${last > 0 ? formatTime(last) : '--:--.---'}`, 28, H - 42);
  ctx.fillStyle = '#8fa3b5';
  ctx.font = '13px sans-serif';
  ctx.fillText('WASD / arrows drive · SPACE handbrake', 28, H - 24);

  drawMinimap(ctx, W, H, race);
}

export function drawMinimap(ctx, W, H, race) {
  const track = race.track;
  const b = track.bounds;
  const mw = 210;
  const mh = 132;
  const mx = W - mw - 14;
  const my = H - mh - 14;
  panel(ctx, mx - 8, my - 8, mw + 16, mh + 16);
  const sx = mw / (b.maxX - b.minX);
  const sy = mh / (b.maxY - b.minY);
  const scale = Math.min(sx, sy) * 0.92;
  const ox = mx + (mw - (b.maxX - b.minX) * scale) / 2;
  const oy = my + (mh - (b.maxY - b.minY) * scale) / 2;
  const X = (x) => ox + (x - b.minX) * scale;
  const Y = (y) => oy + (y - b.minY) * scale;
  ctx.save();
  ctx.strokeStyle = '#8fa3b5';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    if (i === 0) ctx.moveTo(X(p.x), Y(p.y));
    else ctx.lineTo(X(p.x), Y(p.y));
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#e8eef4';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffd23e' : car.color;
    ctx.beginPath();
    ctx.arc(X(car.x), Y(car.y), car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Countdown lights: three red lamps, then GO in green.
export function drawCountdown(ctx, W, H, race) {
  const t = race.countdown;
  const lit = t > 2.6 ? 0 : t > 1.6 ? 1 : t > 0.6 ? 2 : 3;
  const cx = W / 2;
  const cy = 128;
  ctx.save();
  ctx.fillStyle = 'rgba(12, 16, 24, 0.85)';
  ctx.beginPath();
  ctx.roundRect(cx - 108, cy - 34, 216, 68, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const x = cx - 66 + i * 66;
    const on = i < lit;
    ctx.fillStyle = on ? '#ff3b30' : 'rgba(255,59,48,0.25)';
    ctx.beginPath();
    ctx.arc(x, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (lit === 3) {
    ctx.fillStyle = '#37d67a';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', cx, cy + 92);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${3 - lit}`, cx, cy + 76);
  }
  ctx.restore();
}

