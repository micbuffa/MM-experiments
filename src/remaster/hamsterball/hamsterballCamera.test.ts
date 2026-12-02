import { describe, expect, it } from 'vitest';
import {
  chaChaCelebration,
  createChomperCameraHold,
  createHamsterballCameraPath,
  sampleHamsterballOpeningToRef,
} from './hamsterballCamera';
import type { MarbleLifeState } from '../engine/remasterSimulation';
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

const mouthWorld: Pick<ParsedMeshWorld, 'positions' | 'batches' | 'markers'> = {
  positions: new Float32Array([-2, 10, -2, 2, 10, -2, 2, 10, 2, -2, 10, 2]),
  markers: [
    {
      name: 'CHOMPER',
      position: { x: 0, y: 8, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      materials: [],
    },
  ],
  batches: [
    {
      name: 'E:BITE',
      kind: 'trigger',
      noCollide: true,
      noShadow: true,
      indices: [0, 1, 2, 0, 2, 3],
      material: {
        diffuse: { r: 1, g: 1, b: 1, a: 1 },
        ambient: { r: 1, g: 1, b: 1, a: 1 },
        emissive: { r: 0, g: 0, b: 0, a: 1 },
        specular: { r: 0, g: 0, b: 0, a: 1 },
        flags: 0,
        power: 0,
        textures: [],
      },
    },
  ],
};
const at = (
  y: number,
  x = 0,
  z = 0,
  life: MarbleLifeState = 'active',
  id: 1 | 2 = 1,
) => ({
  id,
  life,
  position: { x, y, z },
});
describe('Chomper camera framing', () => {
  it('holds at the mouth while the physical player keeps falling and drifting', () => {
    const camera = createChomperCameraHold(mouthWorld),
      out = pose().target;
    expect(camera.sampleToRef(at(10), out)).toBe(false);
    expect(camera.sampleToRef(at(9.98), out)).toBe(false);
    expect(camera.sampleToRef(at(9), out)).toBe(true);
    expect(out).toEqual({ x: 0, y: 10, z: 0 });
    expect(camera.sampleToRef(at(-50, 20, 20, 'falling'), out)).toBe(true);
    expect(out).toEqual({ x: 0, y: 10, z: 0 });
    expect(camera.sampleToRef(at(-50, 20, 20, 'shattered'), out)).toBe(true);
  });
  it('does not hold ordinary falls outside the entrance or a player first seen below it', () => {
    for (const [x, z] of [
      [-3, 0],
      [3, 0],
      [0, -3],
      [0, 3],
    ]) {
      const camera = createChomperCameraHold(mouthWorld),
        out = pose().target;
      camera.sampleToRef(at(11, x, z), out);
      expect(camera.sampleToRef(at(-20, x, z), out)).toBe(false);
      expect(out).toEqual({ x, y: -20, z });
    }
    const camera = createChomperCameraHold(mouthWorld),
      out = pose().target;
    expect(camera.sampleToRef(at(0), out)).toBe(false);
    expect(camera.sampleToRef(at(9), out)).toBe(false);
    expect(camera.sampleToRef(at(11), out)).toBe(false);
    // Swept crossing catches even a fast fall between two presentation frames.
    expect(camera.sampleToRef(at(-20), out)).toBe(true);
  });
  it('resumes following on respawn, goal, player change, recovery and explicit restart', () => {
    for (const release of [
      at(20, 5, 5, 'respawning'),
      at(20, 5, 5, 'goal'),
      at(0, 5, 5, 'active', 2),
      at(10, 5, 5),
    ]) {
      const camera = createChomperCameraHold(mouthWorld),
        out = pose().target;
      camera.sampleToRef(at(10), out);
      camera.sampleToRef(at(8), out);
      expect(camera.sampleToRef(release, out)).toBe(false);
      expect(out).toEqual(release.position);
    }
    const camera = createChomperCameraHold(mouthWorld),
      out = pose().target;
    camera.sampleToRef(at(10), out);
    camera.sampleToRef(at(8), out);
    camera.reset();
    expect(camera.sampleToRef(at(0), out)).toBe(false);
    expect(out.y).toBe(0);
  });
  it('leaves other levels, absent BITE and empty entrance geometry unchanged', () => {
    for (const world of [
      { ...mouthWorld, markers: [] },
      { ...mouthWorld, batches: [] },
      { ...mouthWorld, batches: [{ ...mouthWorld.batches[0]!, indices: [] }] },
    ]) {
      const camera = createChomperCameraHold(world),
        out = pose().target;
      camera.sampleToRef(at(10), out);
      expect(camera.sampleToRef(at(-20), out)).toBe(false);
      expect(out.y).toBe(-20);
    }
  });
  it('preserves the same framing at30/60/120Hz while following a second player', () => {
    for (const hz of [30, 60, 120]) {
      const camera = createChomperCameraHold(mouthWorld),
        out = pose().target;
      for (let n = 0; n <= hz; n++)
        camera.sampleToRef(at(11 - 20 * (n / hz) ** 2, 0, 0, 'active', 2), out);
      expect(out).toEqual({ x: 0, y: 10, z: 0 });
    }
  });
});

it('raises the Up overview above the scenery, reverses the view and arrives facing the gameplay direction', () => {
  const path = createHamsterballCameraPath(world),
    old = pose(),
    up = pose();
  const options = {
    reverseHeading: true,
    minimumFlyoverY: 45,
    finalHeading: Math.atan2(-19.5, 15.5),
  };
  sampleHamsterballOpeningToRef(path, 0.3, 1, 1.5, old);
  sampleHamsterballOpeningToRef(path, 0.3, 1, 1.5, up, options);
  expect(up.position.y).toBeGreaterThanOrEqual(45);
  expect(up.position.x - up.target.x).toBeCloseTo(
    -(old.position.x - old.target.x),
  );
  for (let i = 0; i <= 60; i++) {
    sampleHamsterballOpeningToRef(path, i / 100, 1, 1.5, up, options);
    expect(up.position.y).toBeGreaterThanOrEqual(45);
  }
  sampleHamsterballOpeningToRef(path, 0.85, 1, 1.5, up, options);
  expect(up.position.x - up.target.x).toBeGreaterThan(0);
  expect(up.position.z - up.target.z).toBeLessThan(0);
  const a = pose();
  for (const boundary of [0.6, 0.72, 0.9, 1]) {
    sampleHamsterballOpeningToRef(path, boundary - 1e-8, 1, 0.5, a, options);
    sampleHamsterballOpeningToRef(path, boundary + 1e-8, 1, 0.5, up, options);
    expect(
      Math.hypot(
        a.position.x - up.position.x,
        a.position.y - up.position.y,
        a.position.z - up.position.z,
      ),
    ).toBeLessThan(0.0001);
  }
});
