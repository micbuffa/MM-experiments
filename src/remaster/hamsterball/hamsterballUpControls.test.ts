import { expect, it } from 'vitest';
import { upRaceSteeringForce } from './hamsterballUpControls';
it('keeps the ordinary gain on flat ground and in flight, without residual force', () => {
  const out = { x: 99, y: 99, z: 99 };
  for (const normal of [undefined, { x: 0, y: 1, z: 0 }]) {
    upRaceSteeringForce(out, 0.4, -0.2, normal, 0);
    expect(out).toEqual({ x: 7.4, y: 0, z: -3.7 });
  }
  upRaceSteeringForce(out, 0, 0, { x: 0, y: 0.98, z: -0.2 }, 0);
  expect(out).toEqual({ x: 0, y: 0, z: 0 });
});
it('projects commands onto every ramp direction without increasing their strength', () => {
  const out = { x: 0, y: 0, z: 0 };
  for (const angle of [0.1, 0.16, 0.3, 0.5])
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const normal = {
        x: x * Math.sin(angle),
        y: Math.cos(angle),
        z: z * Math.sin(angle),
      };
      upRaceSteeringForce(out, -x * 0.12, -z * 0.12, normal, 0);
      expect(
        out.x * normal.x + out.y * normal.y + out.z * normal.z,
      ).toBeCloseTo(0, 10);
      expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(
        18.5 * 0.12 * Math.cos(angle),
        10,
      );
      expect(out.y).toBeGreaterThan(0);
    }
});
it('preserves ordinary air control during launches and against vertical walls', () => {
  const out = { x: 0, y: 0, z: 0 };
  for (const [normal, speed] of [
    [{ x: 0, y: 0.98, z: -0.2 }, 30],
    [{ x: 0, y: 0.3, z: -0.95 }, 4],
  ] as const) {
    upRaceSteeringForce(out, 0, 0.4, normal, speed);
    expect(out).toEqual({ x: 0, y: 0, z: 7.4 });
  }
});
