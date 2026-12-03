// One car: arcade physics with a velocity vector, so drifting is real lateral
// slip, not a scripted slide. Grass costs speed, the wall scrapes it away.

import { clamp } from './rng.js';
import { nearestOnTrack } from './track-data.js';

export const CAR_TOP_SPEED = 560; // px/s, about 300 km/h on the HUD scale
export const CAR_ACCEL = 460;
export const CAR_BRAKE = 780;
export const CAR_REVERSE_SPEED = 150;
export const GRASS_TOP_SPEED = 210;

export function createCar(cfg) {
  return {
    name: cfg.name,
    color: cfg.color,
    dark: cfg.dark,
    shape: cfg.shape, // 'wedge' | 'boxy' | 'long' | 'compact' | 'wide'
    number: cfg.number,
    isPlayer: !!cfg.isPlayer,
    x: 0,
    y: 0,
    angle: 0,
    vx: 0,
    vy: 0,
    speed: 0, // forward speed along the heading, px/s
    slip: 0, // lateral slide, px/s — the drift readout
    progress: 0, // arc-length progress this lap, seeded from the grid spot
    lastAlong: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    bestLap: 0,
    offTrack: false,
    scraping: false,
    drifting: false,
    lineOffset: cfg.lineOffset || 0,
    skill: cfg.skill || 1,
    stalled: 0,
  };
}

// Place a car on the grid: two columns behind the start line, on the real
// centreline, progress seeded negative so lap 1 cannot count at GO.
export function placeOnGrid(car, track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const rawAlong = track.startAlong - 46 - row * 72;
  const along = ((rawAlong % track.total) + track.total) % track.total;
  const lateral = col === 0 ? -30 : 30;
  const p = pointOnTrack(track, along, lateral);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.slip = 0;
  // Progress relative to the start line, wrapped into (-total/2, total/2].
  let progress = rawAlong - track.startAlong;
  if (progress > track.total / 2) progress -= track.total;
  if (progress < -track.total / 2) progress += track.total;
  car.progress = progress;
  car.lastAlong = along;
  car.lap = 1;
  car.finished = false;
  car.finishTime = 0;
  car.lapTimes = [];
  car.bestLap = 0;
}

function pointOnTrack(track, along, lateral) {
  // Reuse the sampler from track-data through a local arc lookup.
  const total = track.total;
  let d = ((along % total) + total) % total;
  const cum = track.cum;
  let lo = 0;
  let hi = track.samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid + 1] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = clamp(lo, 0, track.samples.length - 1);
  const a = track.samples[i];
  const b = track.samples[(i + 1) % track.samples.length];
  const segLen = Math.max(0.0001, cum[i + 1] - cum[i]);
  const t = clamp((d - cum[i]) / segLen, 0, 1);
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  return { x: x + nx * lateral, y: y + ny * lateral, angle };
}

// One fixed step. `input` is {throttle 0..1, brake 0..1, steer -1..1,
// handbrake bool}. `fx` collects effect requests (skid, smoke, spark) for the
// caller to draw; it is skipped while fast-forwarding a staged screenshot.
export function updateCarPhysics(car, input, track, dt, fx) {
  const handbrake = !!input.handbrake;
  const oldAngle = car.angle;
  const fwdX0 = Math.cos(car.angle);
  const fwdY0 = Math.sin(car.angle);
  let fwdSpeed0 = car.vx * fwdX0 + car.vy * fwdY0;

  // Steering authority grows with speed, then falls off at the very top so
  // fast corners need a lift — braking early is rewarded.
  const steerRate = 2.5 * clamp(Math.abs(fwdSpeed0) / 130, 0, 1) * (1 - clamp(Math.abs(fwdSpeed0) / 1500, 0, 0.45));
  car.angle += input.steer * steerRate * dt * (fwdSpeed0 >= 0 ? 1 : -1);

  // The velocity follows the heading: most of the turn with grip, only a
  // little with the handbrake — so normal cornering stays planted and only a
  // real slide reads as a drift.
  const dAngle = car.angle - oldAngle;
  const follow = handbrake ? 0.3 : 0.85;
  const cos = Math.cos(dAngle * follow);
  const sin = Math.sin(dAngle * follow);
  const rvx = car.vx * cos - car.vy * sin;
  const rvy = car.vx * sin + car.vy * cos;
  car.vx = rvx;
  car.vy = rvy;

  const fwdX = Math.cos(car.angle);
  const fwdY = Math.sin(car.angle);
  let fwdSpeed = car.vx * fwdX + car.vy * fwdY;
  let latX = car.vx - fwdX * fwdSpeed;
  let latY = car.vy - fwdY * fwdSpeed;

  const near = nearestOnTrack(track, car.x, car.y);
  const offTrack = near.dist > track.halfWidth - 4;
  car.offTrack = offTrack;

  // Engine, brakes and drag. Grass caps the top speed hard: cutting a corner
  // through the run-off never pays.
  const topSpeed = offTrack ? GRASS_TOP_SPEED : CAR_TOP_SPEED * car.skill;
  if (input.throttle > 0 && fwdSpeed < topSpeed) {
    fwdSpeed += CAR_ACCEL * input.throttle * dt * (offTrack ? 0.55 : 1);
  }
  if (input.brake > 0) {
    fwdSpeed -= CAR_BRAKE * input.brake * dt;
    if (fwdSpeed < -CAR_REVERSE_SPEED) fwdSpeed = -CAR_REVERSE_SPEED;
  }
  fwdSpeed -= fwdSpeed * (offTrack ? 0.55 : 0.12) * dt;
  if (Math.abs(fwdSpeed) < 4 && input.throttle === 0 && input.brake === 0) fwdSpeed = 0;
  if (fwdSpeed > topSpeed) fwdSpeed = Math.max(topSpeed, fwdSpeed - 500 * dt);

  // Grip: the handbrake (or a hard steer at speed) lets the tail step out.
  const grip = handbrake ? 1.4 : offTrack ? 4.5 : 8.0;
  const decay = Math.exp(-grip * dt);
  latX *= decay;
  latY *= decay;
  if (handbrake && Math.abs(fwdSpeed) > 120) {
    // The tail steps out: feed a little sideways velocity from the steer.
    const side = -Math.sin(car.angle) * input.steer;
    const sideY = Math.cos(car.angle) * input.steer;
    latX += side * 130 * dt;
    latY += sideY * 130 * dt;
  }

  car.vx = fwdX * fwdSpeed + latX;
  car.vy = fwdY * fwdSpeed + latY;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = fwdSpeed;
  car.slip = Math.hypot(latX, latY);
  car.drifting = car.slip > 55 && Math.abs(fwdSpeed) > 150;

  // Wall: past the run-off the car scrapes along the edge, losing speed and
  // throwing sparks. Never let it leave the world.
  const after = nearestOnTrack(track, car.x, car.y);
  const limit = track.halfWidth + 26;
  car.scraping = false;
  if (after.dist > limit) {
    const a = track.samples[after.index];
    // Pull the car back onto the edge along the line to the centreline point.
    const dx = car.x - a.x;
    const dy = car.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    car.x = a.x + (dx / d) * limit;
    car.y = a.y + (dy / d) * limit;
    // Kill the outward velocity, keep the along-track part.
    const outward = (car.vx * dx + car.vy * dy) / d;
    if (outward > 0) {
      car.vx -= (dx / d) * outward * 1.4;
      car.vy -= (dy / d) * outward * 1.4;
    }
    car.speed *= 0.62;
    car.scraping = true;
    if (fx && Math.abs(car.speed) > 90) fx.spark(car.x, car.y);
  }

  if (fx && car.drifting) fx.skid(car);
  if (fx && car.drifting && Math.abs(fwdSpeed) > 220) fx.smoke(car.x, car.y);
  if (fx && offTrack && Math.abs(fwdSpeed) > 140) fx.dust(car.x, car.y);
}
