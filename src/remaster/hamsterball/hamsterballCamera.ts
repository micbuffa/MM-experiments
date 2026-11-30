import type { Vec3 } from '../levels/remasterLevel';
import type { ParsedMeshWorld } from './parseMeshWorld';

export const HAMSTERBALL_OPENING_SECONDS = 10;
export const HAMSTERBALL_FLYOVER_END = 0.6;
export const HAMSTERBALL_CLOSEUP_START = 0.72;
export const HAMSTERBALL_CLOSEUP_END = 0.9;

export interface HamsterballCameraPath {
  readonly points: readonly Vec3[];
  readonly distances: readonly number[];
  readonly length: number;
}
export interface HamsterballCameraPose {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
}

const distanceXZ2 = (a: Vec3, b: Vec3) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const clamp = (u: number) => Math.max(0, Math.min(1, u));
const ease = (u: number) => u * u * (3 - 2 * u);

/** Normalize the authored locus once: finish → closest point to spawn → spawn.
 * Authored locus Y does not track terrain elevation. Use the
 * adjacent native safespots for the target's elevation instead.
 */
export function createHamsterballCameraPath(
  world: Pick<
    ParsedMeshWorld,
    'spawn1P' | 'goalBounds' | 'splines' | 'safeSpots'
  >,
): HamsterballCameraPath {
  const start = { ...world.spawn1P, y: world.spawn1P.y + 0.35 };
  const authored =
    world.splines.find((s) => s.name.toLowerCase().includes('camera'))
      ?.points ?? [];
  const ordered = authored.map((point) => {
    let nearest: Vec3 = world.spawn1P;
    let best = Infinity;
    for (const safe of world.safeSpots) {
      const distance = distanceXZ2(point, safe);
      if (distance < best) {
        best = distance;
        nearest = safe;
      }
    }
    return { x: point.x, y: nearest.y, z: point.z };
  });
  if (
    ordered.length > 1 &&
    distanceXZ2(ordered[0]!, start) <
      distanceXZ2(ordered[ordered.length - 1]!, start)
  )
    ordered.reverse();
  let bestDistance = Infinity;
  let endIndex = -1;
  let end: Vec3 = start;
  for (let i = 0; i + 1 < ordered.length; i++) {
    const a = ordered[i]!,
      b = ordered[i + 1]!;
    const length2 = distanceXZ2(a, b);
    const u =
      length2 > 0
        ? clamp(
            ((start.x - a.x) * (b.x - a.x) + (start.z - a.z) * (b.z - a.z)) /
              length2,
          )
        : 0;
    const candidate = {
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      z: a.z + (b.z - a.z) * u,
    };
    const distance = distanceXZ2(candidate, start);
    if (distance < bestDistance) {
      bestDistance = distance;
      endIndex = i;
      end = candidate;
    }
  }
  const goal = world.goalBounds;
  const finish = goal
    ? {
        x: (goal.minX + goal.maxX) / 2,
        y: goal.maxY,
        z: (goal.minZ + goal.maxZ) / 2,
      }
    : (ordered[0] ?? start);
  // Clip the authored beginning too: prepending GOAL before an earlier locus
  // point produced the initial backwards leg reported in the real flyover.
  let beginIndex = 0,
    begin = finish,
    beginDistance = Infinity;
  for (let i = 0; i <= endIndex; i++) {
    const a = ordered[i]!,
      b = ordered[i + 1]!,
      length2 = distanceXZ2(a, b);
    const u =
      length2 > 0
        ? clamp(
            ((finish.x - a.x) * (b.x - a.x) + (finish.z - a.z) * (b.z - a.z)) /
              length2,
          )
        : 0;
    const candidate = {
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      z: a.z + (b.z - a.z) * u,
    };
    const distance = distanceXZ2(candidate, finish);
    if (distance < beginDistance) {
      beginDistance = distance;
      beginIndex = i + 1;
      begin = candidate;
    }
  }
  const candidates = [
    finish,
    begin,
    ...ordered.slice(beginIndex, endIndex + 1),
    end,
    start,
  ];
  const points: Vec3[] = [];
  const distances: number[] = [];
  let length = 0;
  for (const point of candidates) {
    const previous = points[points.length - 1];
    const distance = previous
      ? Math.hypot(
          point.x - previous.x,
          point.y - previous.y,
          point.z - previous.z,
        )
      : 0;
    if (previous && distance < 1e-6) continue;
    length += distance;
    points.push(point);
    distances.push(length);
  }
  return { points, distances, length };
}

function pointOnPath(
  path: HamsterballCameraPath,
  distance: number,
  out: { x: number; y: number; z: number },
): void {
  if (path.points.length === 1 || path.length === 0) {
    const p = path.points[0]!;
    out.x = p.x;
    out.y = p.y;
    out.z = p.z;
    return;
  }
  let index = 0;
  while (
    index + 1 < path.points.length - 1 &&
    path.distances[index + 1]! < distance
  )
    index++;
  const a = path.points[index]!,
    b = path.points[index + 1]!;
  const u = clamp(
    (distance - path.distances[index]!) /
      (path.distances[index + 1]! - path.distances[index]!),
  );
  out.x = a.x + (b.x - a.x) * u;
  out.y = a.y + (b.y - a.y) * u;
  out.z = a.z + (b.z - a.z) * u;
}

/** Forward flyover followed by one inward zoom and a held closeup. */
export function sampleHamsterballOpeningToRef(
  path: HamsterballCameraPath,
  progress: number,
  visualRadius: number,
  aspect: number,
  out: HamsterballCameraPose,
): void {
  const p = clamp(progress),
    distance = ease(Math.min(1, p / HAMSTERBALL_FLYOVER_END)) * path.length;
  pointOnPath(path, distance, out.position);
  const x = out.position.x,
    y = out.position.y + visualRadius,
    z = out.position.z;
  // Smooth the heading over a short authored distance; offset rotation stays
  // perpendicular to travel instead of pulling the camera backwards.
  const look = Math.max(1, path.length * 0.035);
  pointOnPath(path, Math.max(0, distance - look), out.target);
  const bx = out.target.x,
    bz = out.target.z;
  pointOnPath(path, Math.min(path.length, distance + look), out.target);
  let dx = out.target.x - bx,
    dz = out.target.z - bz;
  const length = Math.hypot(dx, dz);
  if (length > 1e-6) {
    dx /= length;
    dz /= length;
  } else {
    dx = -Math.SQRT1_2;
    dz = -Math.SQRT1_2;
  }
  const close = ease(
    clamp(
      (p - HAMSTERBALL_FLYOVER_END) /
        (HAMSTERBALL_CLOSEUP_START - HAMSTERBALL_FLYOVER_END),
    ),
  );
  const fit = aspect > 0 ? Math.max(1, 1 / aspect) : 1;
  const offset = 25 + (4.24 * fit - 25) * close;
  out.position.x = x - dx * offset;
  out.position.y = y + 13.2 + (0.35 * fit - 13.2) * close;
  out.position.z = z - dz * offset;
  out.target.x = x;
  out.target.y = y;
  out.target.z = z;
}

/** One small celebratory hop during the closeup; seekable, no timers or physics. */
export function chaChaCelebration(progress: number): number {
  if (progress <= 0.74 || progress >= 0.93) return 0;
  return Math.sin(((progress - 0.74) / 0.19) * Math.PI);
}
