import type { Vec3 } from '../levels/remasterLevel';
import type { ParsedMeshWorld } from './parseMeshWorld';

/** Swept centre against authored death surfaces, including fast crossings.
 * Native E:LIMIT handler: 0x412fca..0x413060; E:BREAK: 0x413060..0x413083.
 * A course-local surface must not be reduced to one global minimum altitude.
 */
export function firstHamsterballSurfaceCrossing(
  world: Pick<ParsedMeshWorld, 'positions' | 'batches'>,
  from: Vec3,
  to: Vec3,
  centerHeight = 0,
  kind: 'limit' | 'break' | 'any' = 'any',
): number | undefined {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    dz = to.z - from.z;
  let first = Infinity;
  const pos = world.positions;
  for (const batch of world.batches) {
    if (
      kind === 'limit'
        ? batch.kind !== 'limit' || dy >= 0
        : kind === 'break' && batch.name.trim().toUpperCase() !== 'E:BREAK'
    )
      continue;
    for (let i = 0; i + 2 < batch.indices.length; i += 3) {
      const a = batch.indices[i]! * 3,
        b = batch.indices[i + 1]! * 3,
        c = batch.indices[i + 2]! * 3;
      const ex = pos[b]! - pos[a]!,
        ey = pos[b + 1]! - pos[a + 1]!,
        ez = pos[b + 2]! - pos[a + 2]!;
      const fx = pos[c]! - pos[a]!,
        fy = pos[c + 1]! - pos[a + 1]!,
        fz = pos[c + 2]! - pos[a + 2]!;
      const px = dy * fz - dz * fy,
        py = dz * fx - dx * fz,
        pz = dx * fy - dy * fx;
      const det = ex * px + ey * py + ez * pz;
      if (Math.abs(det) < 1e-9) continue;
      const sx = from.x - pos[a]!,
        sy = from.y + centerHeight - pos[a + 1]!,
        sz = from.z - pos[a + 2]!;
      const u = (sx * px + sy * py + sz * pz) / det;
      if (u < -1e-7 || u > 1 + 1e-7) continue;
      const qx = sy * ez - sz * ey,
        qy = sz * ex - sx * ez,
        qz = sx * ey - sy * ex;
      const v = (dx * qx + dy * qy + dz * qz) / det;
      if (v < -1e-7 || u + v > 1 + 1e-7) continue;
      const t = (fx * qx + fy * qy + fz * qz) / det;
      if (t >= 0 && t <= 1) first = Math.min(first, t);
    }
  }
  return first === Infinity ? undefined : first;
}

export function crossesHamsterballDeathSurface(
  world: Pick<ParsedMeshWorld, 'positions' | 'batches'>,
  from: Vec3,
  to: Vec3,
  centerHeight = 0,
  kind: 'limit' | 'break' = 'limit',
): boolean {
  return (
    firstHamsterballSurfaceCrossing(world, from, to, centerHeight, kind) !==
    undefined
  );
}

/** Native body 0x463016..0x46306a increments c74 by solver dt=0.01,
 * independently of the 11 ms presentation/update interval. Contacts reset it.
 */
export function hamsterballAirTime(
  previous: number,
  hasContact: boolean,
  updates: number,
): number {
  if (hasContact) return 0;
  let elapsed = previous;
  for (let i = 0; i < updates; i++)
    elapsed = Math.fround(elapsed + Math.fround(0.01));
  return elapsed;
}
