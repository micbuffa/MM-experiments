import { describe, expect, it } from 'vitest';
import {
  chaChaCelebration,
  createHamsterballCameraPath,
  sampleHamsterballOpeningToRef,
} from './hamsterballCamera';
import type { ParsedMeshWorld } from './parseMeshWorld';
const world: Pick<
  ParsedMeshWorld,
  'spawn1P' | 'goalBounds' | 'splines' | 'safeSpots'
> = {
  spawn1P: { x: 0, y: 0, z: 0 },
  goalBounds: { minX: 9, maxX: 11, minY: -3, maxY: -2, minZ: -1, maxZ: 1 },
  splines: [
    {
      name: 'CameraLocus',
      points: [
        { x: 10, y: 99, z: 0 },
        { x: 5, y: 99, z: 0 },
        { x: -4, y: 99, z: 0 },
      ],
    },
  ],
  safeSpots: [
    { x: 10, y: -2, z: 0 },
    { x: 5, y: -1, z: 0 },
    { x: 0, y: 0, z: 0 },
  ],
};
const pose = () => ({
  position: { x: 0, y: 0, z: 0 },
  target: { x: 0, y: 0, z: 0 },
});
describe('ChaChaBall opening camera', () => {
  it('travels finish to spawn for either native locus orientation, clipping the overshoot', () => {
    const forward = createHamsterballCameraPath(world);
    const reverse = createHamsterballCameraPath({
      ...world,
      splines: [
        {
          name: 'CameraLocus',
          points: [...world.splines[0]!.points].reverse(),
        },
      ],
    });
    expect(forward).toEqual(reverse);
    expect(forward.points[0]).toEqual({ x: 10, y: -2, z: 0 });
    expect(forward.points.at(-1)).toEqual({ x: 0, y: 0.35, z: 0 });
    expect(forward.points.every((p) => p.x >= 0)).toBe(true);
    const out = pose();
    let previous = Infinity;
    for (let i = 0; i <= 60; i++) {
      sampleHamsterballOpeningToRef(forward, i / 100, 1, 1.5, out);
      expect(out.target.x).toBeLessThanOrEqual(previous + 1e-9);
      previous = out.target.x;
    }
  });
  it('holds the closeup through the end without zooming back out', () => {
    const path = createHamsterballCameraPath(world),
      a = pose(),
      b = pose();
    sampleHamsterballOpeningToRef(path, 0.75, 1, 1.5, a);
    sampleHamsterballOpeningToRef(path, 0.85, 1, 1.5, b);
    expect(a).toEqual(b);
    expect(a.target).toEqual({ x: 0, y: 1.35, z: 0 });
    expect(a.position.x).toBeCloseTo(4.24);
    expect(a.position.z).toBe(0);
    for (const boundary of [0.6, 0.72, 0.9, 1]) {
      sampleHamsterballOpeningToRef(path, boundary - 1e-8, 1, 1.5, a);
      sampleHamsterballOpeningToRef(path, boundary + 1e-8, 1, 1.5, b);
      expect(
        Math.hypot(
          a.position.x - b.position.x,
          a.position.y - b.position.y,
          a.position.z - b.position.z,
        ),
      ).toBeLessThan(0.0001);
    }
    sampleHamsterballOpeningToRef(path, 1, 1, 1.5, a);
    expect(a.position.x).toBeCloseTo(4.24);
    expect(a.position.z).toBe(0);
    sampleHamsterballOpeningToRef(path, 0.8, 1, 0.5, b);
    expect(b.position.x).toBeCloseTo(8.48);
  });
  it('handles absent, single and degenerate loci and clamps seeking', () => {
    for (const points of [
      [],
      [{ x: 0, y: 0, z: 0 }],
      [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 0 },
      ],
    ]) {
      const path = createHamsterballCameraPath({
        ...world,
        goalBounds: null,
        splines: [{ name: 'Camera', points }],
        safeSpots: [],
      });
      const a = pose();
      for (const p of [-1, 0, 0.5, 0.7, 0.95, 2]) {
        sampleHamsterballOpeningToRef(path, p, 1, 0, a);
        expect(
          Number.isFinite(a.position.x + a.position.y + a.position.z),
        ).toBe(true);
      }
    }
    const path = createHamsterballCameraPath({ ...world, splines: [] });
    expect(path.points[0]!.x).toBe(10);
  });
});

it('clips the finish overshoot and never moves backwards along the viewing direction', () => {
  const path = createHamsterballCameraPath({
    ...world,
    goalBounds: { minX: 7, maxX: 9, minY: -3, maxY: -2, minZ: -1, maxZ: 1 },
  });
  expect(path.points.every((p) => p.x <= 8)).toBe(true);
  const a = pose(),
    b = pose();
  sampleHamsterballOpeningToRef(path, 0, 1, 1.5, a);
  for (let i = 1; i <= 100; i++) {
    sampleHamsterballOpeningToRef(path, i / 100, 1, 1.5, b);
    const forward =
      (b.position.x - a.position.x) * (a.target.x - a.position.x) +
      (b.position.z - a.position.z) * (a.target.z - a.position.z);
    expect(forward).toBeGreaterThanOrEqual(-1e-6);
    Object.assign(a.position, b.position);
    Object.assign(a.target, b.target);
  }
  expect(chaChaCelebration(0.7)).toBe(0);
  expect(chaChaCelebration(0.835)).toBeCloseTo(1);
  expect(chaChaCelebration(1)).toBe(0);
});
