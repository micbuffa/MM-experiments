import type { Vec3 } from '../levels/remasterLevel';
import type { MeshWorldBounds } from './parseMeshWorld';

/** A pipe exit opens a short tunnel, not the entire triangles of its backdrop. */
export function pipeCollisionOpenings(
  bounds: readonly MeshWorldBounds[],
  radius: number,
  preserveMouthWidth = false,
): MeshWorldBounds[] {
  return bounds.map((b) => {
    const margin = radius + 0.03;
    // Tower needs depth along the exit, with side cuts confined to the mouth.
    // Intermediate's bent passages retain their existing wider chamber.
    const alongX = b.maxX - b.minX < b.maxZ - b.minZ;
    const marginX = !preserveMouthWidth || alongX ? 2.6 : margin;
    const marginZ = preserveMouthWidth && alongX ? margin : 2.6;
    return {
      minX: b.minX - marginX,
      maxX: b.maxX + marginX,
      minY: b.minY - margin,
      maxY: b.maxY + margin,
      minZ: b.minZ - marginZ,
      maxZ: b.maxZ + marginZ,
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

/** Bounds of a collision batch; used only when building static colliders. */
export function collisionBatchBounds(
  positions: ArrayLike<number>,
  indices: readonly number[],
): MeshWorldBounds {
  const b = {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
  for (const i of indices) {
    const x = positions[i * 3]!,
      y = positions[i * 3 + 1]!,
      z = positions[i * 3 + 2]!;
    b.minX = Math.min(b.minX, x);
    b.maxX = Math.max(b.maxX, x);
    b.minY = Math.min(b.minY, y);
    b.maxY = Math.max(b.maxY, y);
    b.minZ = Math.min(b.minZ, z);
    b.maxZ = Math.max(b.maxZ, z);
  }
  return b;
}

/** A pipe body encloses a complete inlet and outlet, not just a nearby portal. */
export function pipeShellContainsPortals(
  shell: MeshWorldBounds,
  inlets: readonly MeshWorldBounds[],
  outlets: readonly MeshWorldBounds[],
  radius: number,
): boolean {
  const contains = (b: MeshWorldBounds) =>
    shell.minX <= b.minX &&
    shell.maxX >= b.maxX &&
    shell.minY <= b.minY &&
    shell.maxY >= b.maxY &&
    shell.minZ <= b.minZ &&
    shell.maxZ >= b.maxZ;
  // Some native batches merge pipes with large stretches of terrain. Only
  // change a self-contained shell close to its two portals, never that terrain.
  // Outlet lips can extend beyond the event plane by more than one diameter.
  const margin = 4 * radius + 0.03;
  return inlets.some(
    (inlet) =>
      contains(inlet) &&
      outlets.some(
        (outlet) =>
          contains(outlet) &&
          shell.minX >= Math.min(inlet.minX, outlet.minX) - margin &&
          shell.maxX <= Math.max(inlet.maxX, outlet.maxX) + margin &&
          shell.minY >= Math.min(inlet.minY, outlet.minY) - margin &&
          shell.maxY <= Math.max(inlet.maxY, outlet.maxY) + margin &&
          shell.minZ >= Math.min(inlet.minZ, outlet.minZ) - margin &&
          shell.maxZ <= Math.max(inlet.maxZ, outlet.maxZ) + margin,
      ),
  );
}
