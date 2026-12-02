import { expect, it } from 'vitest';
import { upRaceSteeringForce } from './hamsterballUpControls';
const ramp = { x: 0, y: Math.cos(0.16), z: -Math.sin(0.16) };
it('keeps ordinary flat and airborne acceleration, with no residual force after release', () => {
  const out = { x: 99, y: 99, z: 99 };
  for (const normal of [undefined, { x: 0, y: 1, z: 0 }]) {
    upRaceSteeringForce(out, 0.4, -0.2, normal, 0, 104);
    expect(out).toEqual({ x: 7.4, y: 0, z: -3.7 });
  }
  upRaceSteeringForce(out, 0, 0, ramp, 0, 104);
  expect(out).toEqual({ x: 0, y: 0, z: 0 });
});
it('helps uphill travel without pulling a stationary ball up or helping a downhill command', () => {
  const out = { x: 0, y: 0, z: 0 };
  upRaceSteeringForce(out, 0, 0.4, ramp, 4, 104);
  // The remaining tangent acceleration matches ordinary steering after gravity.
  expect(out.z * ramp.y - 104 * -ramp.z).toBeCloseTo(7.4 * ramp.y, 8);
  upRaceSteeringForce(out, 0, -0.4, ramp, 4, 104);
  expect(out.z).toBe(-7.4);
  upRaceSteeringForce(out, 0.4, 0, ramp, 4, 104);
  expect(out.z).toBe(0);
});
it('never adds ramp assistance during a fast launch or on a near-vertical surface', () => {
  const out = { x: 0, y: 0, z: 0 };
  for (const [normal, speed] of [
    [ramp, 30],
    [{ x: 0, y: 0.3, z: -0.95 }, 4],
  ] as const) {
    upRaceSteeringForce(out, 0, 0.4, normal, speed, 104);
    expect(out.z).toBe(7.4);
  }
});
it('lets weak uphill commands overcome gravity in every horizontal direction', () => {
  const out = { x: 0, y: 0, z: 0 };
  for (const angle of [0.1, 0.16, 0.3, 0.5])
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const normal = {
        x: x! * Math.sin(angle),
        y: Math.cos(angle),
        z: z! * Math.sin(angle),
      };
      upRaceSteeringForce(out, -x! * 0.12, -z! * 0.12, normal, 0, 104);
      const uphillForce =
        -(out.x * x! + out.z * z!) * normal.y - 104 * Math.sin(angle);
      expect(uphillForce).toBeGreaterThan(0);
    }
});
