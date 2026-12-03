import type { MeshWorldBounds, MeshWorldVec3 } from './parseMeshWorld';

/** Fixed directional approximation of the authored point light at the finish. */
export function hamsterballSunDirection(
  lightPosition: MeshWorldVec3 | undefined,
  goal: MeshWorldBounds | null,
): MeshWorldVec3 {
  if (lightPosition && goal && goal.maxY < lightPosition.y) {
    return {
      x: (goal.minX + goal.maxX) * 0.5 - lightPosition.x,
      y: goal.maxY - lightPosition.y,
      z: (goal.minZ + goal.maxZ) * 0.5 - lightPosition.z,
    };
  }
  // Up's point light lies below its finish. Keep a downward light there.
  return { x: -0.35, y: -0.5, z: 0.32 };
}
