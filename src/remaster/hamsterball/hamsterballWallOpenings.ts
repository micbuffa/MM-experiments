import type { Vec3 } from '../levels/remasterLevel';
import type { MeshWorldBounds } from './parseMeshWorld';

/** A pipe exit opens a short tunnel, not the entire triangles of its backdrop. */
export function pipeCollisionOpenings(
  bounds: readonly MeshWorldBounds[],
  radius: number,
): MeshWorldBounds[] {
  return bounds.map((b) => {
    const margin = radius + 0.03;
    // The outlet can turn inside the backdrop. Clear a local horizontal chamber,
    // while preserving the solid wall immediately below and above the pipe.
    return {
      minX: b.minX - 2.6,
      maxX: b.maxX + 2.6,
      minY: b.minY - margin,
      maxY: b.maxY + margin,
      minZ: b.minZ - 2.6,
      maxZ: b.maxZ + 2.6,
    };
  });
}

/** Subtract an axis-aligned opening from a triangle; outside fragments stay solid. */
export function subtractWallOpening(
  triangle: readonly Vec3[],
  box: MeshWorldBounds,
): readonly (readonly Vec3[])[] {
  for (const [axis, min, max] of [
    ['x', box.minX, box.maxX],
    ['y', box.minY, box.maxY],
    ['z', box.minZ, box.maxZ],
  ] as const) {
    if (
      triangle.every((p) => p[axis] < min) ||
      triangle.every((p) => p[axis] > max)
    )
      return [triangle];
  }
  let inside = [...triangle];
  const outside: Vec3[][] = [];
  for (const [axis, boundary, sign] of [
    ['x', box.minX, 1],
    ['x', box.maxX, -1],
    ['y', box.minY, 1],
    ['y', box.maxY, -1],
    ['z', box.minZ, 1],
    ['z', box.maxZ, -1],
  ] as const) {
    const next: Vec3[] = [],
      remainder: Vec3[] = [];
    let previous = inside[inside.length - 1]!;
    let previousIn = (previous[axis] - boundary) * sign >= 0;
    for (const current of inside) {
      const currentIn = (current[axis] - boundary) * sign >= 0;
      if (currentIn !== previousIn) {
        const t =
          (boundary - previous[axis]) / (current[axis] - previous[axis]);
        const cut = {
          x: previous.x + t * (current.x - previous.x),
          y: previous.y + t * (current.y - previous.y),
          z: previous.z + t * (current.z - previous.z),
        };
        cut[axis] = boundary;
        next.push(cut);
        remainder.push(cut);
      }
      if (currentIn) next.push(current);
      else remainder.push(current);
      previous = current;
      previousIn = currentIn;
    }
    if (remainder.length >= 3) outside.push(remainder);
    inside = next;
    if (inside.length < 3) break;
  }
  const result: Vec3[][] = [];
  for (const polygon of outside)
    for (let i = 1; i + 1 < polygon.length; i++)
      result.push([polygon[0]!, polygon[i]!, polygon[i + 1]!]);
  return result;
}
