import { expect, it } from 'vitest';
import {
  initialUpLifter,
  stepUpLifter,
  upLifterPassengerDelta,
  upLifterSound,
} from './hamsterballUpLifter';

// Checkpoints executed in the original x86 block0x44a0e8..0x44a4e9,
// with audio-device calls skipped and an empty passenger list.
for (const [travel, cycle, checkpoints] of [
  [
    86,
    154,
    [
      [60, 1, 86, 0],
      [61, 1, 83, 3],
      [88, 1, 2, 84],
      [89, 2, 50, 86],
      [139, 3, 86, 86],
      [153, 3, 2, 2],
      [154, 0, 60, 0],
    ],
  ],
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

it('matches executed x86 passenger windows, including entering during an update and strict XZ edges', () => {
  const origin = { x: 0, y: 0, z: 0 };
  for (const [x, y, z, finalY] of [
    [0, 0, 0, 3],
    [75, 0, 0, 0],
    [-75, 0, 0, 0],
    [0, 51, 0, 53],
    [0, -49, 0, -49],
    [0, -48.9, 0, -45.900001525878906],
    [0, 0, 75, 0],
    [0, 0, -75, 0],
  ]) {
    const point = { x: x! * 0.025, y: y! * 0.025, z: z! * 0.025 };
    expect(
      Math.fround(y!) + upLifterPassengerDelta(point, origin, 0, 3) / 0.025,
    ).toBeCloseTo(finalY!, 6);
  }
  for (const [y, finalY] of [
    [150, 144],
    [199, 199],
    [198, 192],
    [100, 94],
  ]) {
    const point = { x: 0, y: y! * 0.025, z: 0 };
    expect(
      y! + upLifterPassengerDelta(point, origin, 150, 144) / 0.025,
    ).toBeCloseTo(finalY!, 6);
  }
  expect(
    upLifterPassengerDelta({ x: 0, y: 3 * 0.025, z: 0 }, origin, 3, 0),
  ).toBeCloseTo(-0.075);
  expect(
    upLifterPassengerDelta({ x: 0, y: 52 * 0.025, z: 0 }, origin, 3, 0),
  ).toBe(0);
  expect(upLifterPassengerDelta(origin, origin, 0, 0)).toBe(0);
});
it('keeps transport translation-invariant on the negative-height Up Race platforms', () => {
  const origin = {
    x: -63.627801513671876,
    y: -73.47320556640625,
    z: 31.349090576171875,
  };
  expect(
    upLifterPassengerDelta({ ...origin, y: origin.y + 0.35 }, origin, 0, 3),
  ).toBeCloseTo(0.075);
  expect(
    upLifterPassengerDelta(
      { ...origin, y: origin.y + 3.75 + 0.35 },
      origin,
      150,
      144,
    ),
  ).toBeCloseTo(-0.15);
});
it('emits native movement sounds once at each threshold and on reaching the bottom', () => {
  for (const [travel, count] of [
    [150, 3],
    [225, 5],
  ]) {
    let state = initialUpLifter(travel);
    const sounds: string[] = [];
    do {
      const sound = upLifterSound(state);
      if (sound) sounds.push(sound);
      state = stepUpLifter(state);
    } while (state.stage !== 0 || state.remaining !== 60);
    expect(sounds.filter((s) => s === 'GearClank')).toHaveLength(count!);
    expect(sounds.filter((s) => s === 'BridgeSlam')).toHaveLength(1);
  }
  expect(upLifterSound({ ...initialUpLifter(), stage: 1, remaining: 41 })).toBe(
    'GearClank',
  );
});

it('moves the local fall limit with the lifter without killing a passenger on its deck', async () => {
  const { crossesUpLifterLimit } = await import('./hamsterballUpLifter');
  const { deathSurfaceFixture } = await import('./hamsterballTestFixtures');
  const mesh = deathSurfaceFixture();
  for (let i = 1; i < mesh.positions.length; i += 3) mesh.positions[i] = 3.375;
  const origin = { x: 5, y: 10, z: 7 },
    height = 3.75;
  expect(
    crossesUpLifterLimit(
      mesh,
      origin,
      0,
      height,
      { x: 5, y: 18, z: 7 },
      { x: 5, y: 16, z: 7 },
      0.675,
    ),
  ).toBe(true);
  expect(
    crossesUpLifterLimit(
      mesh,
      origin,
      Math.PI / 2,
      height,
      { x: 8, y: 18, z: 7 },
      { x: 8, y: 16, z: 7 },
      0.675,
    ),
  ).toBe(false);
  expect(
    crossesUpLifterLimit(
      mesh,
      origin,
      0,
      height,
      { x: 5, y: 13.75, z: 7 },
      { x: 5.1, y: 13.75, z: 7 },
      0.675,
    ),
  ).toBe(false);
});
