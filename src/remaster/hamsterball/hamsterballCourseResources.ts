import type { HamsterballMovingProp } from './createHamsterballPhysics';
import type { ParsedMeshWorld } from './parseMeshWorld';

/** CPU-side data retained only while a Hamsterball course can be rebuilt. */
export interface HamsterballCourseResources {
  world: ParsedMeshWorld | null;
  movingProps: HamsterballMovingProp[];
}

export function createHamsterballCourseResources(): HamsterballCourseResources {
  return { world: null, movingProps: [] };
}

/** Drop parsed vertex arrays and prop worlds when leaving the course. */
export function releaseHamsterballCourseResources(
  resources: HamsterballCourseResources,
): void {
  resources.world = null;
  resources.movingProps = [];
}
