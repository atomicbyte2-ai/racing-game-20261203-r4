// Track definitions and geometry. A track is a closed Catmull-Rom spline through
// hand-placed control points, sampled densely; every lookup uses cumulative
// chord-length arc length, never an assumption of uniform spacing.

import { clamp } from './rng.js';

export const TRACKS = [
  {
    id: 'sunset-bay',
    name: 'Sunset Bay Loop',
    tag: 'Fast coastal loop — one hairpin, one long straight',
    width: 118,
    // Start line on the long top straight (segment 1, halfway along it), so
    // the grid sits on a straight and the first corner is a braking zone.
    start: { segment: 1, t: 0.5 },
    points: [
      { x: 420, y: 430 }, { x: 980, y: 300 }, { x: 1560, y: 330 },
      { x: 2050, y: 520 }, { x: 2220, y: 950 }, { x: 2050, y: 1330 },
      { x: 1620, y: 1420 }, { x: 1330, y: 1180 }, { x: 1080, y: 1400 },
      { x: 640, y: 1330 }, { x: 330, y: 1010 }, { x: 300, y: 660 },
    ],
  },
  {
    id: 'harbor-switchbacks',
    name: 'Harbor Switchbacks',
    tag: 'Twisty S-curves — brake early, carry speed out',
    width: 112,
    // Start line on the right-hand drop (segment 4), the straightest run.
    start: { segment: 4, t: 0.4 },
    points: [
      { x: 430, y: 560 }, { x: 820, y: 360 }, { x: 1280, y: 520 },
      { x: 1680, y: 360 }, { x: 2080, y: 560 }, { x: 2180, y: 980 },
      { x: 1860, y: 1300 }, { x: 1420, y: 1120 }, { x: 1160, y: 1380 },
      { x: 740, y: 1300 }, { x: 480, y: 1020 }, { x: 360, y: 780 },
    ],
  },
];

const SAMPLES_PER_SEGMENT = 48;
const CURVATURE_SMOOTH = 6;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// Build the sampled centreline, arc-length table, per-sample curvature and the
// world bounds of one track definition.
export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      samples.push(catmullRom(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT));
    }
  }
  const count = samples.length;
  const cum = new Float64Array(count + 1);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    const a = samples[i - 1];
    const b = samples[i % count];
    total += Math.hypot(b.x - a.x, b.y - a.y);
    cum[i] = total;
  }
  // Raw curvature from the turn between neighbouring chords, then smoothed so
  // the AI's target speed does not jump from sample to sample.
  const raw = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const a = samples[(i - 1 + count) % count];
    const b = samples[i];
    const c = samples[(i + 1) % count];
    const a1 = Math.atan2(b.y - a.y, b.x - a.x);
    const a2 = Math.atan2(c.y - b.y, c.x - b.x);
    let d = a2 - a1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const chord = Math.max(1, Math.hypot(c.x - b.x, c.y - b.y));
    raw[i] = Math.abs(d) / chord;
  }
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = -CURVATURE_SMOOTH; k <= CURVATURE_SMOOTH; k++) {
      sum += raw[(i + k + count) % count];
    }
    curvature[i] = sum / (CURVATURE_SMOOTH * 2 + 1);
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  // Start line: the sample at the definition's chosen segment and fraction.
  const startSample = clamp(
    Math.round(def.start.segment * SAMPLES_PER_SEGMENT + def.start.t * SAMPLES_PER_SEGMENT),
    0,
    count - 1,
  );
  const startAlong = cum[startSample];
  return {
    def,
    samples,
    cum,
    total,
    width: def.width,
    halfWidth: def.width / 2,
    curvature,
    startAlong,
    startIndex: startSample,
    bounds: { minX, minY, maxX, maxY },
  };
}

// Nearest centreline sample to a world point, with arc length and signed
// lateral offset (positive = left of the direction of travel).
export function nearestOnTrack(track, x, y) {
  const s = track.samples;
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < s.length; i++) {
    const dx = s[i].x - x;
    const dy = s[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  const a = s[best];
  const b = s[(best + 1) % s.length];
  const tx = b.x - a.x;
  const ty = b.y - a.y;
  const len = Math.hypot(tx, ty) || 1;
  const nx = -ty / len;
  const ny = tx / len;
  const lateral = (x - a.x) * nx + (y - a.y) * ny;
  return { index: best, along: track.cum[best], dist: Math.sqrt(bestD2), lateral, tangent: Math.atan2(ty, tx) };
}

// World point at an arc-length distance along the centreline (wraps), with an
// optional lateral offset (positive = left of the direction of travel).
export function pointAtDistance(track, along, lateral = 0) {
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
  return {
    x: x - Math.sin(angle) * lateral,
    y: y + Math.cos(angle) * lateral,
    angle,
    index: i,
  };
}

// Fastest speed that keeps lateral grip through a corner of this curvature:
// v = sqrt(aLat / curvature) with arcade lateral grip ~1200 px/s^2.
export function cornerSpeed(curvature, maxSpeed) {
  const v = Math.sqrt(1200 / Math.max(curvature, 0.00005));
  return clamp(v, 170, maxSpeed);
}
