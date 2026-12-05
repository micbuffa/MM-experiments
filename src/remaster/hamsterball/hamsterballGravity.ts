import type { Vec3 } from '../levels/remasterLevel';
import { upRaceSteeringForce } from './hamsterballUpControls';

export type HamsterballGravityMode = 'NORMAL' | 'X' | 'Z';

/** Native Odd contacts419c42/419c91/419ce4 write body+c8c directly. */
const directions: Record<HamsterballGravityMode, Vec3> = {
  NORMAL: { x: 0, y: -1, z: 0 },
  X: { x: -1, y: 0, z: 0 },
  Z: { x: 0, y: 0, z: 1 },
};
export function hamsterballGravityDirection(
  mode: HamsterballGravityMode,
): Vec3 {
  return directions[mode];
}

/** Frame of the native -90degree Z/X rotations (40287b/4028c5).
 * Presentation input remains local X/Z; world forces and contacts are 3D.
 */
export function gravityLocalToWorld(
  out: Vec3Mutable,
  mode: HamsterballGravityMode,
  x: number,
  y: number,
  z: number,
): void {
  if (mode === 'X') {
    out.x = y;
    out.y = -x;
    out.z = z;
  } else if (mode === 'Z') {
    out.x = x;
    out.y = z;
    out.z = -y;
  } else {
    out.x = x;
    out.y = y;
    out.z = z;
  }
}
export interface Vec3Mutable {
  x: number;
  y: number;
  z: number;
}

/** Dot with local up; positive supports oppose the current gravity. */
export function gravityUpDot(
  mode: HamsterballGravityMode,
  vector: Vec3,
): number {
  return mode === 'X' ? vector.x : mode === 'Z' ? -vector.z : vector.y;
}

/** Havok's callback normal can have either sign. Contact position disambiguates
 * a supporting surface from a ceiling relative to this player's gravity.
 */
export function isGravitySupport(
  mode: HamsterballGravityMode,
  center: Vec3,
  radius: number,
  normal: Vec3 | null | undefined,
  point: Vec3 | null | undefined,
): boolean {
  return (
    !!normal &&
    Math.abs(gravityUpDot(mode, normal)) > 0.25 &&
    (!point ||
      gravityUpDot(mode, point) < gravityUpDot(mode, center) - radius * 0.2)
  );
}

/** Same steering gain/projection as Up, expressed in the player's support frame.
 * scratch is owned by the backend; this function allocates nothing per update.
 */
export function gravitySteeringForce(
  out: Vec3Mutable,
  scratch: Vec3Mutable,
  mode: HamsterballGravityMode,
  x: number,
  z: number,
  normal: Vec3 | undefined,
  speed: number,
): void {
  if (normal) {
    if (mode === 'X') {
      scratch.x = -normal.y;
      scratch.y = normal.x;
      scratch.z = normal.z;
    } else if (mode === 'Z') {
      scratch.x = normal.x;
      scratch.y = -normal.z;
      scratch.z = normal.y;
    } else {
      scratch.x = normal.x;
      scratch.y = normal.y;
      scratch.z = normal.z;
    }
  }
  upRaceSteeringForce(out, x, z, normal ? scratch : undefined, speed);
  gravityLocalToWorld(out, mode, out.x, out.y, out.z);
}
