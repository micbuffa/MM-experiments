import { expect, it } from 'vitest';
import {
  HAMSTERBALL_RESPAWN_SECONDS,
  stepHamsterballRespawnScale,
} from './hamsterballRespawn';

it('matches the x86 growth trace, including the extra float32 update before control returns', () => {
  expect(stepHamsterballRespawnScale(0, 0)).toBe(0);
  expect(stepHamsterballRespawnScale(0, 1)).toBe(0.009999999776482582);
  expect(stepHamsterballRespawnScale(0, 25)).toBe(0.2500000298023224);
  expect(stepHamsterballRespawnScale(0, 50)).toBe(0.4999997913837433);
  expect(stepHamsterballRespawnScale(0, 100)).toBe(0.9999993443489075);
  expect(stepHamsterballRespawnScale(0, 101)).toBe(1);
  expect(stepHamsterballRespawnScale(0, 102)).toBe(1);
  expect(stepHamsterballRespawnScale(1, 5)).toBe(1);
  expect(HAMSTERBALL_RESPAWN_SECONDS).toBeCloseTo(1.111);
});
it('is independent of presentation batching and freezes between native updates', () => {
  let scale = 0;
  for (const ticks of [0, 3, 7, 0, 20, 71])
    scale = stepHamsterballRespawnScale(scale, ticks);
  expect(scale).toBe(1);
  expect(stepHamsterballRespawnScale(0.5, 0)).toBe(0.5);
});
