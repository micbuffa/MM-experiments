import { expect, it } from 'vitest';
import {
  initialNeonFloor,
  stepNeonFloor,
  neonFloorVisible,
  makeNeonFloorDormant,
  initialNeonPlatform,
  activateNeonPlatform,
  stepNeonPlatform,
  initialNeonLighting,
  stepNeonLighting,
  contactNeonLighting,
} from './hamsterballNeonMechanics';

it('matches the executed x86 floor cycle while keeping blink separate from collision', () => {
  const state = initialNeonFloor(3);
  const expected = new Map([
    [1, [0, 2, false, false]],
    [3, [1, 75, false, false]],
    [5, [1, 73, true, false]],
    [78, [2, 75, true, true]],
    [153, [3, 75, false, false]],
    [228, [0, 75, true, false]],
    [303, [1, 75, false, false]],
  ]);
  const sounds: number[] = [];
  for (let tick = 1; tick <= 303; tick++) {
    if (stepNeonFloor(state)) sounds.push(tick);
    if (expected.has(tick))
      expect([
        state.phase,
        state.remaining,
        state.blink,
        state.removed,
      ]).toEqual(expected.get(tick));
    if (state.phase === 2) expect(neonFloorVisible(state)).toBe(false);
    if (state.phase === 0) expect(neonFloorVisible(state)).toBe(true);
  }
  expect(sounds).toEqual([3, 153, 303]);
});
it('preserves the native dormant hidden bridge collision and validates initial phase bounds', () => {
  const state = initialNeonFloor(0, true);
  expect(neonFloorVisible(state)).toBe(false);
  expect(state.removed).toBe(false);
  stepNeonFloor(state);
  expect(state.phase).toBe(3);
  for (let i = 0; i < 150; i++) stepNeonFloor(state);
  expect(state.removed).toBe(false);
  makeNeonFloorDormant(state);
  expect(neonFloorVisible(state)).toBe(false);
  expect(state.removed).toBe(false);
  for (const invalid of [-1, 100, NaN, 0.5])
    expect(() => initialNeonFloor(invalid)).toThrow(/delay/);
});
it('matches the executed125-update platform ride without transporting passengers through the100-unit snap', () => {
  const state = initialNeonPlatform();
  expect(stepNeonPlatform(state)).toBe(0);
  expect(activateNeonPlatform(state)).toBe(true);
  let passenger = 20;
  const expected = new Map([
    [1, [-4, 296, true, true, 16]],
    [74, [-296, 4, true, true, -276]],
    [75, [-200, 100, true, false, -280]],
    [76, [-196, 104, true, false, -280]],
    [125, [0, 300, false, false, -280]],
  ]);
  for (let tick = 1; tick <= 125; tick++) {
    passenger += stepNeonPlatform(state);
    if (expected.has(tick))
      expect([
        state.heightSource,
        state.remaining,
        state.active,
        state.down,
        passenger,
      ]).toEqual(expected.get(tick));
    if (tick === 20) expect(activateNeonPlatform(state)).toBe(false);
  }
  expect(activateNeonPlatform(state)).toBe(true);
});
it('debounces contacts independently and keeps the second player dark until their own LIGHTSON', () => {
  const state = initialNeonLighting();
  expect(contactNeonLighting(state, 0, 'off')).toBe(true);
  expect(contactNeonLighting(state, 0, 'off')).toBe(false);
  expect(contactNeonLighting(state, 1, 'off')).toBe(true);
  expect(state.offCount).toBe(2);
  expect(state.enabled).toEqual([false, false]);
  expect(contactNeonLighting(state, 0, 'on')).toBe(true);
  expect(state.offCount).toBe(1);
  expect(state.enabled).toEqual([true, false]);
  expect(contactNeonLighting(state, 1, 'on')).toBe(true);
  expect(state.offCount).toBe(0);
  expect(contactNeonLighting(state, 0, 'zoop')).toBe(true);
  expect(contactNeonLighting(state, 0, 'zoop')).toBe(false);
  for (let i = 0; i < 100; i++) stepNeonLighting(state);
  expect(contactNeonLighting(state, 0, 'off')).toBe(true);
  for (let i = 0; i < 100; i++) stepNeonLighting(state);
  expect(contactNeonLighting(state, 0, 'off')).toBe(true);
  expect(state.offCount).toBe(2);
});

it.each([
  [
    [0, 0, 0],
    [0, 0, 0],
  ],
  [
    [1, 2, 0],
    [5, 0, 0],
  ],
  [
    [0.1, 8, 0.2],
    [2.236068, 0, 4.472136],
  ],
  [
    [3, -5, 4],
    [4.8, 0, 6.4],
  ],
  [
    [10, 0, 0],
    [8, 0, 0],
  ],
  [
    [-0.3, 1, 0.4],
    [-3, 0, 4],
  ],
])(
  'matches the executed native arena bumper for %j',
  async (input, expected) => {
    const { neonArenaBump } = await import('./hamsterballNeonMechanics');
    const result = neonArenaBump({
      x: input![0]!,
      y: input![1]!,
      z: input![2]!,
    });
    [result.x, result.y, result.z].forEach((v, i) =>
      expect(v).toBeCloseTo(expected![i]!, 5),
    );
  },
);
