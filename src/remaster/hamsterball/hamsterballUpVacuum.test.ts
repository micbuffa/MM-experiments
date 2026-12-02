import { expect, it } from 'vitest';
import type { MeshWorldMarker } from './parseMeshWorld';
import {
  initialUpVacuum,
  collectUpVacuums,
  upVacuumCanCapture,
  captureUpVacuum,
  stepUpVacuum,
  upVacuumLaunchVelocity,
} from './hamsterballUpVacuum';
const config = {
  entry: { x: 0.25, y: 2.5, z: 0.75 },
  exit: { x: 0.5, y: 12.5, z: 1 },
  direction: { x: 0, y: 0, z: 1 },
};
it('matches the native vacuum oracle including72 visible updates, hidden rise and outlet at131', () => {
  const state = initialUpVacuum();
  let center = { x: 0, y: 2.5, z: 0 };
  expect(stepUpVacuum(state, center, config)).toEqual({
    position: center,
    hidden: false,
    released: false,
  });
  expect(captureUpVacuum(state, 0)).toBe(true);
  expect(captureUpVacuum(state, 1)).toBe(false);
  for (let tick = 1; tick <= 131; tick++) {
    const pose = stepUpVacuum(state, center, config);
    center = pose.position;
    if (tick === 72) {
      expect(center.y).toBe(2.5);
      expect(pose.hidden).toBe(false);
    }
    if (tick === 73) {
      expect(center.y).toBe(2.50625);
      expect(pose.hidden).toBe(true);
    }
    if (tick === 116) expect(center.y).toBeCloseTo(2.775);
    if (tick === 117)
      expect(center).toEqual({ x: 0.25, y: 2.9250000000000003, z: 0.75 });
    if (tick === 130) expect(center.y).toBeCloseTo(4.875);
    expect(pose.released).toBe(tick === 131);
    if (tick === 131) {
      expect(center).toEqual(config.exit);
      expect(pose.hidden).toBe(false);
    }
  }
  expect(state.player).toBeUndefined();
  expect(captureUpVacuum(state, 1)).toBe(true);
  expect(state.remaining).toBe(116);
});
it('matches approximate integer proximity and the inclusive native height threshold', () => {
  const entry = { x: 0, y: 0, z: 0 };
  expect(upVacuumCanCapture({ x: 0.775, y: 1.25, z: 0 }, entry)).toBe(true);
  expect(upVacuumCanCapture({ x: 0.8, y: 0, z: 0 }, entry)).toBe(false);
  expect(upVacuumCanCapture({ x: 0, y: 1.251, z: 0 }, entry)).toBe(false);
});
it('pairs suffixes, normalizes the outlet vector, rejects incomplete assets and permits a zero vector', () => {
  const marker = (name: string, x: number, z: number): MeshWorldMarker => ({
    name,
    position: { x, y: 1, z },
    rotation: { x: 0, y: 0, z: 0 },
    materials: [],
  });
  const markers = [
    marker('VAC-IN-02', 0, 0),
    marker('VAC-OUT-02', 1, 1),
    marker('VAC-VEC-02', 4, 5),
  ];
  const vacuum = collectUpVacuums(markers)[0]!;
  expect(vacuum.direction.x).toBeCloseTo(0.6);
  expect(vacuum.direction.z).toBeCloseTo(0.8);
  expect(upVacuumLaunchVelocity(vacuum).x).toBeCloseTo((0.6 * 0.25) / 0.011);
  expect(() => collectUpVacuums(markers.slice(0, 2))).toThrow(
    'Missing VAC-OUT/VAC-VEC pair',
  );
  expect(
    collectUpVacuums([
      markers[0]!,
      markers[1]!,
      { ...markers[2]!, position: markers[1]!.position },
    ])[0]!.direction,
  ).toEqual({ x: 0, y: 0, z: 0 });
  expect(collectUpVacuums([])).toEqual([]);
});

it('uses the native signed shake amplitudes without moving the physical center', async () => {
  const { writeUpVacuumShake } = await import('./hamsterballUpVacuum');
  const out = { x: 0, y: 0, z: 0 };
  const values = [0.51, 0.9, 0.51, 0, 0.99, 0.9];
  let i = 0;
  writeUpVacuumShake(out, () => values[i++]!);
  expect(out).toEqual({ x: -0.1, y: 0.1, z: -0.05 });
});
