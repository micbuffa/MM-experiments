import type { HamsterballGravityMode } from './hamsterballGravity';
import type { ExpertPose } from './hamsterballExpertMechanics';
import type { Vec3 } from '../levels/remasterLevel';
import { HAMSTERBALL_WORLD_SCALE as SCALE } from './parseMeshWorld';
import type { ParsedMeshWorld } from './parseMeshWorld';

export interface HamsterballEnemyPhysics {
  readBadBall(index: number): Vec3;
  steerBadBall(index: number, x: number, z: number): void;
  resetBadBalls(): void;
  setBadBallsActive(active: boolean): void;
  resetHamsterballProps?(): void;
  setHamsterballCylinderPassenger?(index: 0 | 1, active: boolean): void;
  setHamsterballGravityMode?(index: 0 | 1, mode: HamsterballGravityMode): void;
  setHamsterballInertia?(index: 0 | 1, cap: number): void;
  setHamsterballMarbleSmall?(index: 0 | 1, small: boolean): void;
  setHamsterballPropPose?(index: number, pose: ExpertPose): void;
  setHamsterballPropHeight?(index: number, offset: number): void;
  setHamsterballPropSolid?(index: number, solid: boolean): void;
  setHamsterballPropAngle?(index: number, radians: number): void;
}

// Original PE: trap update 0x43c190; contact handler 0x413a53..0x413d60.
// Counts are native updates, separate from browser rendering.
// Startup 0x42e686 requests 88 updates/s; 0x476335 uses integer 1000/88 = 11 ms.
export const HAMSTERBALL_TICK_SECONDS = 0.011;
export const MOUSETRAP_FLIGHT_TICKS = 52;
export function mousetrapFlightPose(ticks: number) {
  const n = Math.max(0, Math.floor(ticks + 1e-7));
  if (n >= MOUSETRAP_FLIGHT_TICKS) return { height: 0, pitch: 0 };
  return {
    height: n * (51 - n) * SCALE,
    pitch: (n * 20 * Math.PI) / 180,
  };
}

/** Original approximate integer XZ distance (0x465610), in source units. */
export function hamsterballDistance(a: Vec3, b: Vec3): number {
  const dx = Math.abs(Math.trunc(a.x / SCALE) - Math.trunc(b.x / SCALE));
  const dz = Math.abs(Math.trunc(a.z / SCALE) - Math.trunc(b.z / SCALE));
  const hi = Math.max(dx, dz);
  const lo = Math.min(dx, dz);
  return Math.floor((246 * hi + 102 * lo) / 256) * SCALE;
}

/** Steering decisions from 0x407887..0x407ccd, independent of Havok. */
export function badBallSteering(
  position: Vec3,
  home: Vec3,
  chaseRadius: number,
  homeRadius: number,
  angleDegrees: number,
  targets: readonly Vec3[],
): { x: number; z: number; chasing: boolean } {
  const homeDistance = hamsterballDistance(position, home);
  let nearest: Vec3 | undefined;
  let distance = Infinity;
  for (const target of targets) {
    const d = hamsterballDistance(position, target);
    if (d < distance) {
      nearest = target;
      distance = d;
    }
  }
  const chasing =
    !!nearest && homeDistance < homeRadius && distance < chaseRadius;
  const angle = (angleDegrees * Math.PI) / 180;
  const patrol = homeDistance <= 220 * SCALE;
  const x = chasing
    ? nearest!.x
    : home.x + (patrol ? Math.sin(angle) * 50 * SCALE : 0);
  const z = chasing
    ? nearest!.z
    : home.z + (patrol ? Math.cos(angle) * 50 * SCALE : 0);
  const dx = x - position.x;
  const dz = z - position.z;
  const targetY = chasing ? nearest!.y : home.y;
  const length = Math.hypot(dx, targetY - position.y, dz);
  return {
    x: length > 0 ? dx / length : 0,
    z: length > 0 ? dz / length : 0,
    chasing,
  };
}

/** Sphere contact against the original N:MOUSETRAP collision triangles. */
export function touchesMousetrap(
  center: Vec3,
  radius: number,
  origin: Vec3,
  yaw: number,
  mesh: Pick<ParsedMeshWorld, 'positions' | 'batches'>,
): boolean {
  const dx = center.x - origin.x;
  const dz = center.z - origin.z;
  const x = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
  const y = center.y - origin.y;
  const z = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
  const pos = mesh.positions;
  const radius2 = radius * radius;
  for (const batch of mesh.batches) {
    if (batch.noCollide) continue;
    for (let t = 0; t < batch.indices.length; t += 3) {
      const ia = batch.indices[t]! * 3;
      const ib = batch.indices[t + 1]! * 3;
      const ic = batch.indices[t + 2]! * 3;
      const ax = pos[ia]!,
        ay = pos[ia + 1]!,
        az = pos[ia + 2]!;
      const ux = pos[ib]! - ax,
        uy = pos[ib + 1]! - ay,
        uz = pos[ib + 2]! - az;
      const vx = pos[ic]! - ax,
        vy = pos[ic + 1]! - ay,
        vz = pos[ic + 2]! - az;
      const px = x - ax,
        py = y - ay,
        pz = z - az;
      const uu = ux * ux + uy * uy + uz * uz;
      const vv = vx * vx + vy * vy + vz * vz;
      const uv = ux * vx + uy * vy + uz * vz;
      const pu = px * ux + py * uy + pz * uz;
      const pv = px * vx + py * vy + pz * vz;
      const det = uu * vv - uv * uv;
      if (det > 1e-12) {
        const a = (pu * vv - pv * uv) / det;
        const b = (pv * uu - pu * uv) / det;
        if (
          a >= 0 &&
          b >= 0 &&
          a + b <= 1 &&
          (px - a * ux - b * vx) ** 2 +
            (py - a * uy - b * vy) ** 2 +
            (pz - a * uz - b * vz) ** 2 <=
            radius2
        )
          return true;
      }
      for (let edge = 0; edge < 3; edge++) {
        const start = batch.indices[t + edge]! * 3;
        const end = batch.indices[t + ((edge + 1) % 3)]! * 3;
        const ex = pos[end]! - pos[start]!,
          ey = pos[end + 1]! - pos[start + 1]!,
          ez = pos[end + 2]! - pos[start + 2]!;
        const wx = x - pos[start]!,
          wy = y - pos[start + 1]!,
          wz = z - pos[start + 2]!;
        const length = ex * ex + ey * ey + ez * ez;
        const u =
          length > 0
            ? Math.max(0, Math.min(1, (wx * ex + wy * ey + wz * ez) / length))
            : 0;
        if (
          (wx - u * ex) ** 2 + (wy - u * ey) ** 2 + (wz - u * ez) ** 2 <=
          radius2
        )
          return true;
      }
    }
  }
  return false;
}

/** Cascade 0x41dde5: reflected horizontal velocity ×4, length clamped to 5..10 native units/update. */
export function cascadeBumperVelocity(velocity: Vec3): Vec3 {
  const speed = Math.hypot(velocity.x, velocity.z);
  if (speed < 1e-9) return { x: 0, y: 0, z: 0 };
  const unit = 0.025 / HAMSTERBALL_TICK_SECONDS;
  const gain = Math.max(5 * unit, Math.min(10 * unit, speed * 4)) / speed;
  return { x: velocity.x * gain, y: 0, z: velocity.z * gain };
}

/** Resolve fast native launches with travel below a third of the sphere radius.
 * Ordinary motion retains its existing step; the launch vector is unchanged.
 */
export function hamsterballFastMotionSubsteps(
  dt: number,
  speed: number,
  radius: number,
): number {
  return speed > 40
    ? Math.max(1, Math.ceil((Math.max(0, dt) * speed) / (radius / 3)))
    : 1;
}
