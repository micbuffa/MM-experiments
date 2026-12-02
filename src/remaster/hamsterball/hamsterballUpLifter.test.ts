import { expect, it } from 'vitest';
import { initialUpLifter, stepUpLifter } from './hamsterballUpLifter';

// Checkpoints executed in the original x86 block0x44a0e8..0x44a4e9,
// with audio-device calls skipped and an empty passenger list.
for (const [travel, cycle, checkpoints] of [
  [
    150,
    185,
    [
      [60, 1, 150, 0],
      [61, 1, 147, 3],
      [110, 2, 50, 150],
      [160, 3, 150, 150],
      [184, 3, 6, 6],
      [185, 0, 60, 0],
    ],
  ],
  [
    225,
    223,
    [
      [60, 1, 225, 0],
      [61, 1, 222, 3],
      [135, 2, 50, 225],
      [185, 3, 225, 225],
      [222, 3, 3, 3],
      [223, 0, 60, 0],
    ],
  ],
] as const)
  it(`matches the native ${travel}-unit lifter for three complete cycles`, () => {
    let state = initialUpLifter(travel);
    for (let tick = 1; tick <= cycle * 3; tick++) {
      const before = state;
      state = stepUpLifter(state);
      expect(state.offsetSource).toBeGreaterThanOrEqual(0);
      expect(state.offsetSource).toBeLessThanOrEqual(travel);
      if (before.stage === 1)
        expect(state.offsetSource - before.offsetSource).toBeLessThanOrEqual(3);
      if (before.stage === 3)
        expect(before.offsetSource - state.offsetSource).toBeLessThanOrEqual(6);
      const checkpoint = checkpoints.find(
        (p) => p[0] === ((tick - 1) % cycle) + 1,
      );
      if (checkpoint)
        expect([state.stage, state.remaining, state.offsetSource]).toEqual(
          checkpoint.slice(1),
        );
    }
    expect(state).toEqual(initialUpLifter(travel));
  });
it('uses the native150-unit default and rejects invalid configured travels', () => {
  expect(initialUpLifter().travelSource).toBe(150);
  expect(initialUpLifter(0)).toEqual(initialUpLifter());
  for (const value of [-1, 0.5, Infinity, NaN])
    expect(() => initialUpLifter(value)).toThrow(/travel/);
});
