// AI rivals: follow a racing line offset from the centreline, choose a corner
// speed from the curvature ahead and brake early for it, so the field stays
// close for a whole race. Mild rubber-banding keeps the pack together.

import { clamp, angleDifference } from './rng.js';
import { pointAtDistance, cornerSpeed } from './track-data.js';
import { CAR_TOP_SPEED } from './car-physics.js';
import { leaderRaceDistance, carAheadOf } from './race-rules.js';

// One AI decision: returns {throttle, brake, steer, handbrake} for this car.
export function aiControl(car, track, race, dt) {
  const speed = Math.abs(car.speed);
  // Look ahead further the faster we go, and aim at a point on our own line.
  // lastAlong is the absolute arc position; progress is relative to the start
  // line, so the AI anchors on lastAlong.
  const lookAhead = clamp(speed * 0.55, 130, 380);
  const target = pointAtDistance(track, car.lastAlong + lookAhead, car.lineOffset);
  const aimAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = clamp(angleDifference(car.angle, aimAngle) * 2.4, -1, 1);

  // Corner speed: the slowest corner in the braking window ahead decides the
  // target, so the car is already slowing before the corner, not in it.
  const windowEnd = car.lastAlong + Math.max(lookAhead, speed * 0.9 + 90);
  let targetSpeed = CAR_TOP_SPEED * car.skill;
  const step = 18;
  for (let d = car.lastAlong + 30; d < windowEnd; d += step) {
    const p = pointAtDistance(track, d, 0);
    const v = cornerSpeed(track.curvature[p.index], CAR_TOP_SPEED * car.skill);
    if (v < targetSpeed) targetSpeed = v;
  }

  // Rubber-band: a car a long way back gets a little more pace, a runaway
  // leader a little less. Capped so it never looks rigged.
  const leaderProgress = leaderRaceDistance(race);
  const myDistance = (car.lap - 1) * track.total + car.progress;
  const gap = leaderProgress - myDistance;
  if (!car.finished) {
    if (gap > 500) targetSpeed *= 1.07;
    else if (gap < -500) targetSpeed *= 0.94;
  }

  let throttle = 0;
  let brake = 0;
  if (car.finished) {
    // Parked: roll to a stop past the line, out of the racing line.
    throttle = 0;
    brake = speed > 30 ? 0.5 : 0;
  } else if (speed < targetSpeed - 12) {
    throttle = 1;
  } else if (speed > targetSpeed + 18) {
    brake = 1;
  } else {
    throttle = 0.35;
  }

  // Avoid the car ahead: lift if we are closing fast on a slower car.
  const aheadCar = carAheadOf(race, car, 130);
  if (aheadCar && speed > Math.abs(aheadCar.speed) + 60) {
    throttle = Math.min(throttle, 0.25);
    if (speed > Math.abs(aheadCar.speed) + 140) brake = 0.6;
  }

  return { throttle, brake, steer, handbrake: false };
}
