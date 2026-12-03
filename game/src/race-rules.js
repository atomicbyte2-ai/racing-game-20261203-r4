// Race rules: lap counting from arc-length progress, positions, timing and the
// finish. Progress is seeded from the grid spot, so lap 1 cannot count at GO.

import { nearestOnTrack } from './track-data.js';

export const LAPS_TOTAL = 3;

export function createRace(track, cars) {
  return {
    track,
    cars,
    time: 0, // seconds since GO
    state: 'countdown', // countdown | racing | finished
    countdown: 3.6, // seconds of lights before GO
    winner: null,
    finishedCount: 0,
    playerFinished: false,
  };
}

// Advance one car's lap progress from its nearest centreline sample, handling
// the wrap past the start line. Returns true when the car crossed the line.
export function updateCarProgress(car, track) {
  const near = nearestOnTrack(track, car.x, car.y);
  let delta = near.along - car.lastAlong;
  if (delta < -track.total / 2) delta += track.total;
  else if (delta > track.total / 2) delta -= track.total;
  car.lastAlong = near.along;
  car.progress += delta;
  if (car.progress >= track.total) {
    car.progress -= track.total;
    return true;
  }
  return false;
}

// Called when a car crosses the start/finish line. Laps only count while the
// race is running; a finished car keeps cruising and parks.
export function crossFinishLine(race, car) {
  if (race.state !== 'racing' || car.finished) return;
  car.lap += 1;
  const lapTime = race.time - car.lapStart;
  car.lapTimes.push(lapTime);
  if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
  car.lapStart = race.time;
  if (car.lap > LAPS_TOTAL) {
    car.finished = true;
    car.finishTime = race.time;
    race.finishedCount += 1;
    if (!race.winner) race.winner = car;
    // The race runs on until every car is home (or the grace period ends),
    // so the results table carries real totals instead of DNFs.
    if (car.isPlayer) race.playerFinished = true;
  }
}

// Total race distance of the furthest car — the rubber-band reference.
export function leaderRaceDistance(race) {
  let best = -Infinity;
  for (const c of race.cars) {
    const d = (c.lap - 1) * race.track.total + c.progress + (c.finished ? race.track.total * 10 : 0);
    if (d > best) best = d;
  }
  return best;
}

// The car directly ahead of `car` on the road within `maxGap` px, if any.
export function carAheadOf(race, car, maxGap) {
  const myD = (car.lap - 1) * race.track.total + car.progress;
  let best = null;
  let bestGap = maxGap;
  for (const other of race.cars) {
    if (other === car || other.finished) continue;
    const d = (other.lap - 1) * race.track.total + other.progress - myD;
    if (d > 0 && d < bestGap) {
      bestGap = d;
      best = other;
    }
  }
  return best;
}

// Positions, best first. A finished car ranks by finish time; the rest by
// race distance.
export function racePositions(race) {
  const key = (c) => {
    if (c.finished) return 1e12 - c.finishTime * 1000;
    return (c.lap - 1) * race.track.total + c.progress;
  };
  return [...race.cars].sort((a, b) => key(b) - key(a));
}

export function formatTime(seconds) {
  if (seconds === undefined || seconds === null || seconds < 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
