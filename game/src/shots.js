// Staged screenshot states and the deterministic seed, driven through the
// game's real code: a ?shot= value picks a moment, the simulation runs to it,
// and the frame is held for the screenshot.

import { clamp } from './rng.js';
import { TRACKS } from './track-data.js';

export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(q.get('seed') || '7', 10);
  const track = clamp(Number.parseInt(q.get('track') || '1', 10) - 1, 0, TRACKS.length - 1);
  return {
    seed: Number.isFinite(seed) ? seed : 7,
    track,
    shot: q.get('shot') || '',
    autodrive: q.get('autodrive') === '1',
    camWide: q.get('cam') === 'wide',
  };
}

// How many fixed steps each staged mid-race shot runs before it is held.
export const SHOT_FRAMES = {
  play: 520,
  track2: 520,
};
