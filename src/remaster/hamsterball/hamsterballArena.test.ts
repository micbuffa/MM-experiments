import { emptyWorldFixture } from './hamsterballTestFixtures';
import { expect, it } from 'vitest';
import {
  arenaSpinnyPose,
  stepArenaLift,
  themeArenaModel,
  createHamsterballArenaState,
  stepHamsterballArena,
} from './hamsterballArena';
it('scores surviving opponents, deduplicates an elimination, and resolves at the timer', () => {
  let state = createHamsterballArenaState();
  state = stepHamsterballArena(state, 1, [1, 1], [true, false]);
  expect(state.scores).toEqual([1, 0]);
  state = stepHamsterballArena(state, 59, [], [true, true]);
  expect(state.winner).toBe(1);
  expect(state.clock).toBe(0);
  expect(stepHamsterballArena(state, 1, [0], [false, true])).toBe(state);
});
it('continues tied matches until a survivor earns a point and freezes only the clock', () => {
  let state = stepHamsterballArena(
    createHamsterballArenaState(),
    60,
    [],
    [true, true],
  );
  expect(state.suddenDeath).toBe(true);
  expect(state.winner).toBeUndefined();
  state = stepHamsterballArena(state, 0.01, [0, 1], [false, false]);
  expect(state.scores).toEqual([0, 0]);
  state = stepHamsterballArena(state, 0.01, [0], [false, true]);
  expect(state.winner).toBe(2);
  const frozen = stepHamsterballArena(
    createHamsterballArenaState(),
    5,
    [1],
    [true, false],
    true,
  );
  expect(frozen.clock).toBe(6000);
  expect(frozen.scores).toEqual([1, 0]);
  let partitioned = createHamsterballArenaState();
  for (let i = 0; i < 600; i++)
    partitioned = stepHamsterballArena(partitioned, 0.1, [], [true, true]);
  expect(partitioned.clock).toBe(0);
  for (const dt of [NaN, Infinity, -1])
    expect(() => stepHamsterballArena(state, dt, [], [])).toThrow(/delta/);
});
it('validates arena durations and supports an injected match length', () => {
  expect(createHamsterballArenaState(2).clock).toBe(200);
  for (const duration of [0, -1, NaN, Infinity])
    expect(() => createHamsterballArenaState(duration)).toThrow(/duration/);
});

it('accelerates and reverses the original central disk rather than leaving a hole', () => {
  expect(arenaSpinnyPose(0)).toEqual({ angle: 0, speed: 0 });
  expect(arenaSpinnyPose(0.011).angle).toBe(0);
  expect(arenaSpinnyPose(0.022).angle).toBeGreaterThan(0);
  expect(arenaSpinnyPose(500 * 0.011).speed).toBeGreaterThan(1.99);
  expect(arenaSpinnyPose(1505 * 0.011).speed).toBeLessThan(-1.99);
  expect(arenaSpinnyPose(1700 * 0.011).speed).toBeGreaterThan(-1.99);
});
it('brings a respawn platform down from above, holds near the floor, releases and returns', () => {
  let state = { height: 18.55, wait: 50, returning: false, released: false };
  state = stepArenaLift(state, 18.55, 0);
  expect(state.height).toBeCloseTo(18.35);
  expect(state.wait).toBe(50);
  for (let n = 0; n < 150; n++) state = stepArenaLift(state, 18.55, 0);
  expect(state.released).toBe(true);
  expect(state.returning).toBe(true);
  for (let n = 0; n < 100; n++) state = stepArenaLift(state, 18.55, 0);
  expect(state.height).toBe(18.55);
});
it('themes shared stands with the native arena color and checker while preserving unrelated decals', () => {
  const base = emptyWorldFixture(),
    batch = base.batches[0]!;
  const green = { ...batch.material.diffuse, r: 0.55, g: 0.86, b: 0.6 };
  const course = {
    ...base,
    batches: [
      {
        ...batch,
        material: { ...batch.material, diffuse: green, ambient: green },
      },
      {
        ...batch,
        material: { ...batch.material, textures: ['GreenChecker.bmp'] },
      },
    ],
  };
  const model = {
    ...base,
    batches: [
      batch,
      {
        ...batch,
        material: { ...batch.material, textures: ['PinkChecker.bmp'] },
      },
      {
        ...batch,
        material: { ...batch.material, textures: ['Decal-Warning.png'] },
      },
    ],
  };
  const themed = themeArenaModel(model, course);
  expect(themed.batches[0]!.material.diffuse).toEqual(green);
  expect(themed.batches[1]!.material.textures).toEqual(['GreenChecker.bmp']);
  expect(themed.batches[2]!.material.textures).toEqual(['Decal-Warning.png']);
  expect(themeArenaModel(model, base)).toEqual(model);
});

it('themes Tower respawn platforms yellow instead of preserving the shared gray material', () => {
  const base = emptyWorldFixture(),
    batch = base.batches[0]!;
  const yellow = { r: 1, g: 0.87, b: 0, a: 1 };
  const course = {
    ...base,
    batches: [
      {
        ...batch,
        material: { ...batch.material, diffuse: yellow, ambient: yellow },
      },
      {
        ...batch,
        material: { ...batch.material, textures: ['YelllowChecker.png'] },
      },
    ],
  };
  const model = {
    ...base,
    batches: [
      batch,
      {
        ...batch,
        material: { ...batch.material, textures: ['PinkChecker.bmp'] },
      },
    ],
  };
  const themed = themeArenaModel(model, course);
  expect(themed.batches[0]!.material.diffuse).toEqual(yellow);
  expect(themed.batches[1]!.material.textures).toEqual(['YelllowChecker.png']);
  expect(model.batches[0]!.material.diffuse).not.toEqual(yellow);
});
