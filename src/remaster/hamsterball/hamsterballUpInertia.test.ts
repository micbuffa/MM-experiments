import { expect, it } from 'vitest';
import { upInertiaAcceleration } from './hamsterballUpInertia';
it('matches the native free-body velocity changes for inertia caps5 and2.5', () => {
  expect((upInertiaAcceleration(5) * 0.011 ** 2) / 0.025).toBeCloseTo(
    0.5018399953842163,
    6,
  );
  expect((upInertiaAcceleration(2.5) * 0.011 ** 2) / 0.025).toBeCloseTo(
    0.25091999769210815,
    6,
  );
  expect(upInertiaAcceleration(2.5)).toBe(upInertiaAcceleration(5) / 2);
});

it('retains the launch budget while velocity rotates vertically in the loop', async () => {
  const { upMomentumSpeedLimit } = await import('./hamsterballUpInertia');
  expect(upMomentumSpeedLimit(147, { x: 0, y: 120, z: 0 }, 11.2)).toBe(120);
  expect(upMomentumSpeedLimit(120, { x: 0, y: 0, z: -120 }, 11.2)).toBe(120);
  expect(upMomentumSpeedLimit(120, { x: 0, y: 0, z: 10 }, 11.2)).toBe(11.2);
});
