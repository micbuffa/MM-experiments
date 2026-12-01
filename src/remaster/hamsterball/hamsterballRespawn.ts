import { HAMSTERBALL_TICK_SECONDS } from './hamsterballMechanics';

// Native float32 +0.01 takes101 updates to exceed1, not100.
export const HAMSTERBALL_RESPAWN_SECONDS = 101 * HAMSTERBALL_TICK_SECONDS;

/** Native player+2fc,0x4046b3..0x4046f9. Called with whole11ms updates. */
export function stepHamsterballRespawnScale(
  previous: number,
  nativeUpdates: number,
): number {
  let scale = previous;
  for (let i = 0; i < nativeUpdates && scale < 1; i++)
    scale = Math.min(1, Math.fround(scale + Math.fround(0.01)));
  return scale;
}
