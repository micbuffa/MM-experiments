import { describe, expect, it } from 'vitest';
import type { ParsedMeshWorld } from './parseMeshWorld';
import type { HamsterballMovingProp } from './createHamsterballPhysics';
import {
  createHamsterballCourseResources,
  releaseHamsterballCourseResources,
} from './hamsterballCourseResources';

describe('Hamsterball course resource lifetime', () => {
  it('releases the parsed world and every retained moving prop on exit', () => {
    const resources = createHamsterballCourseResources();
    const origin = { x: 0, y: 0, z: 0 };
    const world: ParsedMeshWorld = {
      positions: new Float32Array([1, 2, 3]),
      normals: new Float32Array(3),
      uvs: new Float32Array(2),
      batches: [],
      markers: [],
      splines: [],
      lights: [],
      spawn1P: origin,
      spawn2P: [origin, origin],
      safeSpots: [],
      flags: [],
      badBalls: [],
      mousetraps: [],
      goalBounds: null,
      limitMinY: -10,
      noDizzyBounds: [],
      popoutBounds: [],
      courseBounds: { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 },
    };
    const props: HamsterballMovingProp[] = [
      { world, origin, motion: 'static' },
    ];
    resources.world = world;
    resources.movingProps = props;

    releaseHamsterballCourseResources(resources);

    expect(resources.world).toBeNull();
    expect(resources.movingProps).toEqual([]);
    expect(resources.movingProps).not.toBe(props);
    // Clearing the owner must not mutate data still used during scene teardown.
    expect(props[0]!.world.positions).toEqual(new Float32Array([1, 2, 3]));
    releaseHamsterballCourseResources(resources);
    expect(resources.world).toBeNull();
    expect(resources.movingProps).toEqual([]);
  });
});
