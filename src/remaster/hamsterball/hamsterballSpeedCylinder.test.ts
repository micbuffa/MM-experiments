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
