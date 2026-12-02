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

it('matches executed x86 contact sequences with and without a command', async () => {
  const { stepUpInertia } = await import('./hamsterballUpInertia');
  for (const cap of [5, 2.5]) {
    let moving = 5,
      idle = 5;
    for (const expected of [2.5, 1.25, 0.625, 0.3125, 0.25, 0.25]) {
      moving = stepUpInertia(moving, cap, true, 0.12, 0);
      idle = stepUpInertia(idle, cap, true, 0, 0);
      expect(moving).toBe(expected);
      expect(idle).toBe(Math.max(1.25, expected));
    }
  }
  // Preserve the original sum test, including cancelling diagonal components.
  expect(stepUpInertia(0.25, 5, true, 0.2, -0.2)).toBe(1.25);
});
it('recovers free-flight gravity progressively, respecting each GOAL zone cap', async () => {
  const { stepUpInertia } = await import('./hamsterballUpInertia');
  let inertia = 0.25;
  for (const expected of [
    0.375, 0.5625, 0.84375, 1.265625, 1.8984375, 2.84765625, 4.271484375, 5,
  ]) {
    inertia = stepUpInertia(inertia, 5, false, 0, 0);
    expect(inertia).toBe(expected);
  }
  expect(stepUpInertia(inertia, 2.5, false, 0, 0)).toBe(2.5);
  expect(stepUpInertia(2.5, 5, false, 0, 0)).toBe(3.75);
});
