import { describe, expect, it } from 'vitest';
import {
  cascadeBumperVelocity,
  badBallSteering,
  hamsterballDistance,
  mousetrapFlightPose,
  touchesMousetrap,
} from './hamsterballMechanics';
import type { ParsedMeshWorld } from './parseMeshWorld';

const point = (x: number, z = 0) => ({ x, y: 0, z });

describe('Hamsterball native mechanism rules', () => {
  it('reproduces the full-trap flight, spin, apex and landing from source update counts', () => {
    expect(mousetrapFlightPose(0)).toEqual({ height: 0, pitch: 0 });
    expect(mousetrapFlightPose(1).height).toBe(1.25);
    expect(mousetrapFlightPose(25).height).toBe(16.25);
    expect(mousetrapFlightPose(26).height).toBe(16.25);
    expect(mousetrapFlightPose(50).height).toBe(1.25);
    expect(mousetrapFlightPose(9).pitch).toBeCloseTo(Math.PI);
    expect(mousetrapFlightPose(51).height).toBe(0);
    expect(mousetrapFlightPose(51).pitch).toBeCloseTo((1020 * Math.PI) / 180);
    expect(mousetrapFlightPose(52)).toEqual({ height: 0, pitch: 0 });
    expect(mousetrapFlightPose(-2)).toEqual({ height: 0, pitch: 0 });
  });

  it('uses integer distance and chooses the closest player to the enemy, not its home', () => {
    expect(hamsterballDistance(point(1, 1), point(0))).toBe(1.35);
    // Oracle: isolated native routine 0x407887..0x407ccd, same synthetic inputs.
    const nearHome = badBallSteering(point(3), point(0), 7.5, 9.375, 0, []);
    expect(nearHome.x).toBeCloseTo(-0.9230769276618958, 6);
    expect(nearHome.z).toBeCloseTo(0.38461539149284363, 6);
    expect(badBallSteering(point(8), point(0), 7.5, 9.375, 0, [])).toEqual({
      x: -1,
      z: 0,
      chasing: false,
    });
    expect(
      badBallSteering(point(0), point(0), 7.5, 9.375, 90, []).x,
    ).toBeCloseTo(1, 6);

    const steering = badBallSteering(point(4), point(0), 7.5, 9.375, 0, [
      point(1),
      point(5),
    ]);
    expect(steering).toEqual({ x: 1, z: 0, chasing: true });
    expect(
      badBallSteering(point(10), point(0), 7.5, 9.375, 0, [point(11)]).chasing,
    ).toBe(false);
    expect(
      badBallSteering(point(0), point(0), 7.5, 9.375, 0, [point(12)]).chasing,
    ).toBe(false);
    expect(badBallSteering(point(0), point(0), 7.5, 9.375, 0, [])).toEqual({
      x: 0,
      z: 1,
      chasing: false,
    });
    expect(
      badBallSteering(point(3), point(0), 7.5, 9.375, 0, []).z,
    ).toBeGreaterThan(0);
  });

  it('contacts transformed original triangles and their edges, ignoring NOCOLLIDE faces', () => {
    const mesh = {
      positions: new Float32Array([-2, 0, -4, 2, 0, -4, 0, 0, 4]),
      batches: [{ noCollide: false, indices: [0, 1, 2] }],
    } as unknown as ParsedMeshWorld;
    expect(
      touchesMousetrap({ x: 0, y: 0.5, z: 2 }, 0.675, point(0), 0, mesh),
    ).toBe(true);
    expect(
      touchesMousetrap({ x: 0, y: 5, z: 2 }, 0.675, point(0), 0, mesh),
    ).toBe(false);
    expect(
      touchesMousetrap(
        { x: 4.4, y: 0, z: 0 },
        0.675,
        point(0),
        -Math.PI / 2,
        mesh,
      ),
    ).toBe(true);
    expect(touchesMousetrap(point(20), 0.675, point(0), 0, mesh)).toBe(false);
    expect(
      touchesMousetrap(point(0), 1, point(0), 0, {
        ...mesh,
        batches: mesh.batches.map((b) => ({ ...b, noCollide: true })),
      }),
    ).toBe(false);
  });
});

it('reproduces Cascade bumper horizontal acceleration and native speed clamps', () => {
  expect(cascadeBumperVelocity({ x: 0, y: 10, z: 0 })).toEqual({
    x: 0,
    y: 0,
    z: 0,
  });
  expect(cascadeBumperVelocity({ x: -1, y: 9, z: 0 }).x).toBeCloseTo(
    (-5 * 0.025) / 0.011,
  );
  expect(cascadeBumperVelocity({ x: 4, y: 9, z: 0 })).toEqual({
    x: 16,
    y: 0,
    z: 0,
  });
  expect(cascadeBumperVelocity({ x: 10, y: 9, z: 0 }).x).toBeCloseTo(
    (10 * 0.025) / 0.011,
  );
  const diagonal = cascadeBumperVelocity({ x: 3, y: 2, z: 4 });
  expect(diagonal).toEqual({ x: 12, y: 0, z: 16 });
});

it('bounds fast launch travel per physics step while preserving ordinary motion cadence', async () => {
  const { hamsterballFastMotionSubsteps } =
    await import('./hamsterballMechanics');
  expect(hamsterballFastMotionSubsteps(1 / 30, 40, 0.675)).toBe(1);
  expect(hamsterballFastMotionSubsteps(0, 150, 0.675)).toBe(1);
  for (const hz of [30, 60, 120]) {
    const steps = hamsterballFastMotionSubsteps(1 / hz, 150, 0.675);
    expect(150 / hz / steps).toBeLessThanOrEqual(0.675 / 3);
    expect(steps).toBeGreaterThan(1);
  }
});
