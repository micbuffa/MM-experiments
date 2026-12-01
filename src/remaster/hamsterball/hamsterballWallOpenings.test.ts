import { expect, it } from 'vitest';
import {
  pipeCollisionOpenings,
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
it('clears the bent outlet chamber horizontally but keeps a marble-sized vertical clearance', () => {
  const [x, z] = pipeCollisionOpenings(
    [
      { ...box, minX: 0, maxX: 0 },
      { ...box, minX: -2, maxX: 2, minZ: 0, maxZ: 0 },
    ],
    0.675,
  );
  expect(x!.minX).toBe(-2.6);
  expect(x!.minY).toBeCloseTo(-1.705);
  expect(x!.maxZ).toBeCloseTo(3.6);
  expect(z!.maxZ).toBe(2.6);
});
