import { expect, it } from 'vitest';
import {
  initialSpeedCylinder,
  touchSpeedCylinder,
  stepSpeedCylinder,
  speedCylinderHeading,
  speedCylinderAxis,
  speedCylinderLaunchVelocity,
} from './hamsterballSpeedCylinder';
it('matches the native cylinder acceleration and float32 angle oracle', () => {
  const state = initialSpeedCylinder();
  expect(touchSpeedCylinder(state, 0)).toBe(true);
  expect(touchSpeedCylinder(state, 0)).toBe(false);
  expect(touchSpeedCylinder(state, 1)).toBe(false);
  expect(state.passengers).toEqual([0, 1]);
  const cases = new Map([
    [1, [0.5, -0.5]],
    [2, [0.75, -1.25]],
    [78, [19.75, -789.75]],
    [79, [20, -809.75]],
    [175, [20, -2729.75]],
    [176, [20, -2749.75]],
  ]);
  for (let tick = 1; tick <= 176; tick++) {
    expect(stepSpeedCylinder(state)).toBe(tick === 176);
    if (cases.has(tick))
      expect([state.speedDegrees, state.angleDegrees]).toEqual(cases.get(tick));
  }
  state.passengers.length = 0;
  for (let tick = 1; tick <= 200; tick++) {
    expect(stepSpeedCylinder(state)).toBe(false);
    if (tick === 1) expect(state.speedDegrees).toBe(19.899999618530273);
    if (tick === 100) expect(state.angleDegrees).toBe(-4244.7490234375);
  }
  expect(state.speedDegrees).toBe(0.25);
  expect(state.angleDegrees).toBe(-4740.19873046875);
  expect(touchSpeedCylinder(state, 1)).toBe(true);
  expect(state.occupiedUpdates).toBe(0);
});
it('keeps spinning at idle and uses the exact heading conversion for both native launch vectors', () => {
  const state = initialSpeedCylinder();
  expect(stepSpeedCylinder(state)).toBe(false);
  expect(state.angleDegrees).toBe(-0.25);
  expect([0, 90, 90.00000762939453].map(speedCylinderHeading)).toEqual([
    360, 270, 269,
  ]);
  expect(speedCylinderAxis(360)).toBe('x');
  expect(speedCylinderAxis(269)).toBe('z');
  const speed = (65 * 0.025) / 0.011;
  expect(speedCylinderLaunchVelocity(360)).toEqual({ x: 0, y: 0, z: speed });
  expect(speedCylinderLaunchVelocity(269)).toEqual({ x: -speed, y: 0, z: 0 });
});

it('reproduces the immediate native Player update displacement without adding lift', async () => {
  const { speedCylinderFirstDisplacement } =
    await import('./hamsterballSpeedCylinder');
  const distance = 64.63860321044922 * 0.025;
  expect(speedCylinderFirstDisplacement(360)).toEqual({
    x: 0,
    y: 0,
    z: distance,
  });
  expect(speedCylinderFirstDisplacement(269)).toEqual({
    x: -distance,
    y: 0,
    z: 0,
  });
});

it('hands off only when the first native step crosses an authored low bar', async () => {
  const { deathSurfaceFixture } = await import('./hamsterballTestFixtures');
  const {
    speedCylinderCrossbars,
    speedCylinderCrossesBar,
    speedCylinderFirstDisplacement,
  } = await import('./hamsterballSpeedCylinder');
  const base = deathSurfaceFixture('solid', '');
  const world = {
    positions: new Float32Array([
      0.25, 0.78, -0.2, 0.5, 0.78, -0.2, 0.5, 0.78, 3.8, 0.25, 0.78, 3.8,
    ]),
    batches: [{ ...base.batches[0]!, noCollide: false }],
  };
  const bars = speedCylinderCrossbars(world, { x: 0, y: 0, z: 0 }, 269);
  const displacement = speedCylinderFirstDisplacement(269);
  expect(
    speedCylinderCrossesBar(
      { x: 1.6, y: 0.4, z: 1.7 },
      0.675,
      displacement,
      bars,
    ),
  ).toBe(true);
  for (const position of [
    { x: 0, y: 0.4, z: 1.7 },
    { x: 1.6, y: 1, z: 1.7 },
    { x: 1.6, y: 0.4, z: 5 },
  ])
    expect(speedCylinderCrossesBar(position, 0.675, displacement, bars)).toBe(
      false,
    );
  for (const batch of [
    { ...world.batches[0]!, noCollide: true },
    { ...world.batches[0]!, name: 'S:WALLS' },
  ])
    expect(
      speedCylinderCrossbars(
        { ...world, batches: [batch] },
        { x: 0, y: 0, z: 0 },
        269,
      ),
    ).toEqual([]);
  const acrossZ = {
    ...world,
    positions: new Float32Array(
      Array.from(
        world.positions,
        (_, i) =>
          world.positions[i % 3 === 0 ? i + 2 : i % 3 === 2 ? i - 2 : i]!,
      ),
    ),
  };
  const otherBars = speedCylinderCrossbars(acrossZ, { x: 0, y: 0, z: 0 }, 360);
  expect(
    speedCylinderCrossesBar(
      { x: 1.7, y: 0.4, z: -0.5 },
      0.675,
      speedCylinderFirstDisplacement(360),
      otherBars,
    ),
  ).toBe(true);
});

it('clears only the crossed bar at the native endpoint, without an upward jump', async () => {
  const { speedCylinderHandoffPosition } =
    await import('./hamsterballSpeedCylinder');
  const bars = [{ minX: 0.25, maxX: 0.5, y: 0.78, minZ: -0.2, maxZ: 3.8 }];
  const before = { x: 1.6, y: 0.4, z: 1.7 };
  const end = speedCylinderHandoffPosition(
    before,
    0.675,
    { x: -1.6159650802612306, y: 0, z: 0 },
    bars,
  );
  expect(end.x + 0.675).toBeLessThan(0.25);
  expect(end.y).toBe(before.y);
  expect(end.z).toBe(before.z);
  const clear = speedCylinderHandoffPosition(
    before,
    0.675,
    { x: -3, y: 0, z: 0 },
    bars,
  );
  expect(clear.x).toBe(before.x - 3);
  const alongZ = [{ minX: -0.2, maxX: 3.8, y: 0.78, minZ: 0.25, maxZ: 0.5 }];
  const z = speedCylinderHandoffPosition(
    { x: 1.7, y: 0.4, z: -0.5 },
    0.675,
    { x: 0, y: 0, z: 1.6159650802612306 },
    alongZ,
  );
  expect(z.z - 0.675).toBeGreaterThan(0.5);
  expect(z.y).toBe(0.4);
});
