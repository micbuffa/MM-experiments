import { expect, it } from 'vitest';
import { emptyWorldFixture } from './hamsterballTestFixtures';
import {
  writeHamsterballFlagPositions,
  hamsterballFlagIndices,
  isVisibleHamsterballBatch,
  hamsterballFlagPole,
} from './hamsterballFlag';
it('anchors the native sinusoidal cloth to the mast, with different phases on its two edges', () => {
  const p = new Float32Array(66);
  writeHamsterballFlagPositions(p, 0);
  expect([...p.slice(0, 6)]).toEqual([0, 0, 0, 0, -1.875, 0]);
  for (let i = 1; i <= 10; i++)
    for (let edge = 0; edge <= 3; edge += 3) {
      const o = i * 6 + edge;
      expect(Math.hypot(p[o]! - p[o - 6]!, p[o + 2]! - p[o - 4]!)).toBeCloseTo(
        0.25,
      );
    }
  const a = [...p];
  writeHamsterballFlagPositions(p, 0.011);
  expect(p[60]).not.toBe(a[60]);
  writeHamsterballFlagPositions(p, 0.005);
  expect([...p]).toEqual(a);
  writeHamsterballFlagPositions(p, -1);
  expect([...p]).toEqual(a);
  expect(hamsterballFlagIndices()).toHaveLength(60);
  expect(Math.max(...hamsterballFlagIndices())).toBe(21);
});
it('hides alpha-zero helper faces while retaining black bumpers and builds only nearby native mast shadows', () => {
  const world = emptyWorldFixture(),
    material = {
      diffuse: { r: 0, g: 0, b: 0, a: 1 },
      ambient: { r: 0, g: 0, b: 0, a: 1 },
      specular: { r: 0, g: 0, b: 0, a: 1 },
      emissive: { r: 0, g: 0, b: 0, a: 1 },
      power: 0,
      flags: 0,
      textures: [],
    };
  expect(isVisibleHamsterballBatch({ material })).toBe(true);
  expect(
    isVisibleHamsterballBatch({
      material: { ...material, diffuse: { ...material.diffuse, a: 0 } },
    }),
  ).toBe(false);
  const batch = {
    name: '',
    kind: 'solid' as const,
    noCollide: false,
    noShadow: false,
    material,
    indices: [0, 1, 2],
  };
  const mesh = {
    ...world,
    positions: new Float32Array([0, 0, 0, 0.1, 1, 0, 0, 1, 0.1]),
    normals: new Float32Array(9),
    batches: [batch],
  };
  expect(hamsterballFlagPole(mesh, { x: 0, y: 1, z: 0 }).indices).toHaveLength(
    3,
  );
  expect(hamsterballFlagPole(mesh, { x: 10, y: 1, z: 0 }).indices).toHaveLength(
    0,
  );
  expect(
    hamsterballFlagPole(
      { ...mesh, batches: [{ ...batch, noCollide: true }] },
      { x: 0, y: 1, z: 0 },
    ).indices,
  ).toHaveLength(0);
});
