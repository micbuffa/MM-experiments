import { expect, it } from 'vitest';
import {
  pipeCollisionOpenings,
  collisionBatchBounds,
  pipeShellContainsPortals,
  subtractWallOpening,
} from './hamsterballWallOpenings';
import type { Vec3 } from '../levels/remasterLevel';
const box = { minX: -0.1, maxX: 0.1, minY: -1, maxY: 1, minZ: -1, maxZ: 1 };
const area = (t: readonly Vec3[]) => {
  const a = t[0]!,
    b = t[1]!,
    c = t[2]!;
  return (
    Math.hypot(
      (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y),
      (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z),
      (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x),
    ) / 2
  );
};
it('cuts only the small pipe rectangle from a giant wall triangle', () => {
  const triangle = [
    { x: 0, y: -10, z: -10 },
    { x: 0, y: 10, z: -10 },
    { x: 0, y: 0, z: 10 },
  ];
  const fragments = subtractWallOpening(triangle, box);
  expect(fragments.length).toBeGreaterThan(1);
  expect(fragments.reduce((sum, t) => sum + area(t), 0)).toBeCloseTo(
    area(triangle) - 4,
  );
  for (const t of fragments) {
    const center = {
      y: t.reduce((s, p) => s + p.y, 0) / 3,
      z: t.reduce((s, p) => s + p.z, 0) / 3,
    };
    expect(Math.abs(center.y) >= 1 || Math.abs(center.z) >= 1).toBe(true);
  }
});
it('preserves disjoint triangles and removes enclosed ones, including zero-thickness wall planes', () => {
  const triangle = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0.5, z: 0 },
    { x: 0, y: 0, z: 0.5 },
  ];
  expect(subtractWallOpening(triangle, box)).toEqual([]);
  expect(subtractWallOpening(triangle, { ...box, minX: 2, maxX: 3 })).toEqual([
    triangle,
  ]);
  expect(subtractWallOpening(triangle, { ...box, minY: 2, maxY: 3 })).toEqual([
    triangle,
  ]);
  expect(subtractWallOpening(triangle, { ...box, minZ: 2, maxZ: 3 })).toEqual([
    triangle,
  ]);
  expect(subtractWallOpening(triangle, { ...box, minX: -3, maxX: -2 })).toEqual(
    [triangle],
  );
  expect(subtractWallOpening(triangle, { ...box, minX: 0, maxX: 0 })).toEqual(
    [],
  );
  const outside = [
    { x: 0, y: 2, z: 0 },
    { x: 0, y: 0, z: 2 },
    { x: 0, y: 2, z: 2 },
  ];
  expect(
    subtractWallOpening(outside, box).reduce((sum, t) => sum + area(t), 0),
  ).toBeCloseTo(area(outside));
});
it('clears the bent outlet along its depth while preserving walls beside its mouth', () => {
  const [x, z] = pipeCollisionOpenings(
    [
      { ...box, minX: 0, maxX: 0 },
      { ...box, minX: -2, maxX: 2, minZ: 0, maxZ: 0 },
    ],
    0.675,
    true,
  );
  expect(x!.minX).toBe(-2.6);
  expect(x!.minY).toBeCloseTo(-1.705);
  expect(x!.maxZ).toBeCloseTo(1.705);
  expect(z!.maxX).toBeCloseTo(2.705);
  expect(z!.maxZ).toBe(2.6);
});

it('identifies a complete pipe shell without treating a nearby wall or outlet rim as its interior', () => {
  const shell = collisionBatchBounds(
    [2, -10, -5, -2, 1, 2, 100, 100, 100],
    [0, 1],
  );
  expect(shell).toEqual({
    minX: -2,
    maxX: 2,
    minY: -10,
    maxY: 1,
    minZ: -5,
    maxZ: 2,
  });
  const inlet = { ...box, minY: 0, maxY: 0 };
  const outlet = { ...box, minY: -9, maxY: -7, minZ: -5, maxZ: -5 };
  expect(pipeShellContainsPortals(shell, [inlet], [outlet], 1)).toBe(true);
  expect(pipeShellContainsPortals(shell, [], [outlet], 1)).toBe(false);
  expect(pipeShellContainsPortals(shell, [inlet], [], 1)).toBe(false);
  expect(
    pipeShellContainsPortals({ ...shell, maxX: 100 }, [inlet], [outlet], 1),
  ).toBe(false);
  expect(
    pipeShellContainsPortals({ ...shell, minX: -100 }, [inlet], [outlet], 1),
  ).toBe(false);
  expect(
    pipeShellContainsPortals({ ...shell, maxY: 100 }, [inlet], [outlet], 1),
  ).toBe(false);
  expect(
    pipeShellContainsPortals({ ...shell, minY: -100 }, [inlet], [outlet], 1),
  ).toBe(false);
  expect(
    pipeShellContainsPortals({ ...shell, maxZ: 100 }, [inlet], [outlet], 1),
  ).toBe(false);
  expect(
    pipeShellContainsPortals({ ...shell, minZ: -100 }, [inlet], [outlet], 1),
  ).toBe(false);
  expect(
    pipeShellContainsPortals({ ...shell, maxZ: 0 }, [inlet], [outlet], 1),
  ).toBe(false);
  expect(
    pipeShellContainsPortals({ ...shell, minY: -8 }, [inlet], [outlet], 1),
  ).toBe(false);
});

it('includes the Tower elbow and its protruding outlet lip but excludes merged terrain', () => {
  const shell = {
    minX: 106.72868,
    maxX: 110.29934,
    minY: -42.50027,
    maxY: -31.61162,
    minZ: -54.62754,
    maxZ: -48.66886,
  };
  const inlet = {
    minX: 107.09216,
    maxX: 109.99258,
    minY: -32.61862,
    maxY: -32.61862,
    minZ: -52.06955,
    maxZ: -48.8133,
  };
  const outlet = {
    minX: 107.7139,
    maxX: 109.69535,
    minY: -42.44798,
    maxY: -40.19153,
    minZ: -52.70353,
    maxZ: -52.70353,
  };
  expect(pipeShellContainsPortals(shell, [inlet], [outlet], 0.675)).toBe(true);
  expect(
    pipeShellContainsPortals({ ...shell, maxX: 135 }, [inlet], [outlet], 0.675),
  ).toBe(false);
});

it('preserves the authored Tower windmill wall beside the pipe outlet', () => {
  const outlet = {
    minX: 96.8595657,
    maxX: 99.4968186,
    minY: -44.042122,
    maxY: -39.835796,
    minZ: -79.27501,
    maxZ: -78.924644,
  };
  const wall = [
    { x: 100.733, y: -35.642, z: -78.322 },
    { x: 101.587, y: -44.837, z: -76.769 },
    { x: 101.558, y: -42.57, z: -76.84 },
  ];
  const opening = pipeCollisionOpenings([outlet], 0.675, true)[0]!;
  expect(subtractWallOpening(wall, opening)).toEqual([wall]);
  expect(opening.maxX).toBeLessThan(100.21);
});

it('keeps the existing wide chamber for the bent Intermediate pipes', () => {
  const [chamber] = pipeCollisionOpenings(
    [{ ...box, minX: 0, maxX: 0 }],
    0.675,
  );
  expect(chamber!.maxZ).toBe(3.6);
});
