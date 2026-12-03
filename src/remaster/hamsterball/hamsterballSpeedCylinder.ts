import type { Vec3 } from '../levels/remasterLevel';
import type { ParsedMeshWorld } from './parseMeshWorld';
import { HAMSTERBALL_TICK_SECONDS } from './hamsterballMechanics';

export interface SpeedCylinderState {
  speedDegrees: number;
  angleDegrees: number;
  occupiedUpdates: number;
  readonly passengers: Array<0 | 1>;
}
export function initialSpeedCylinder(): SpeedCylinderState {
  return {
    speedDegrees: 0.25,
    angleDegrees: 0,
    occupiedUpdates: 0,
    passengers: [],
  };
}
/** Native constructor converts360−rotationY to an integer, truncating toward0. */
export function speedCylinderHeading(rotationY: number): number {
  return Math.trunc(360 - Math.fround(rotationY));
}
/** Contact0x44abd0: first passenger starts the sound/counter; contacts are unique. */
export function touchSpeedCylinder(
  state: SpeedCylinderState,
  player: 0 | 1,
): boolean {
  const first = state.passengers.length === 0;
  if (first) state.occupiedUpdates = 0;
  if (!state.passengers.includes(player)) state.passengers.push(player);
  return first;
}
/** Update0x44a690; caller spins enrolled shells, then clears them on launch. */
export function stepSpeedCylinder(state: SpeedCylinderState): boolean {
  if (state.passengers.length > 0) {
    state.speedDegrees = Math.min(20, Math.fround(state.speedDegrees + 0.25));
    state.occupiedUpdates++;
  } else {
    state.speedDegrees = Math.max(
      0.25,
      Math.fround(state.speedDegrees - Math.fround(0.1)),
    );
  }
  state.angleDegrees = Math.fround(state.angleDegrees - state.speedDegrees);
  return state.occupiedUpdates > 175 && state.passengers.length > 0;
}
export function speedCylinderAxis(headingDegrees: number): 'x' | 'z' {
  return headingDegrees % 360 === 0 ? 'x' : 'z';
}
/**0x44a930 replaces all three components, without adding an upward impulse. */
export function speedCylinderLaunchVelocity(headingDegrees: number): Vec3 {
  const speed = (65 * 0.025) / HAMSTERBALL_TICK_SECONDS;
  return speedCylinderAxis(headingDegrees) === 'x'
    ? { x: 0, y: 0, z: speed }
    : { x: -speed, y: 0, z: 0 };
}

/**0x44a983 calls Player::update immediately after assigning65. The body
 * advances by the damped velocity: float32(65*(1−float32(.556*.01))).
 * Preserve that first displacement before handing subsequent motion to Havok.
 */
export function speedCylinderFirstDisplacement(headingDegrees: number): Vec3 {
  const distance =
    Math.fround(
      65 * Math.fround(1 - Math.fround(Math.fround(0.556) * Math.fround(0.01))),
    ) * 0.025;
  return speedCylinderAxis(headingDegrees) === 'x'
    ? { x: 0, y: 0, z: distance }
    : { x: -distance, y: 0, z: 0 };
}

/** Authored thin crossbars can intersect the first native displacement. Havok
 * sweeps that step continuously whereas Player::update resolves its endpoint.
 * Find their horizontal caps near the cylinder, without removing their collision.
 */
export function speedCylinderCrossbars(
  world: Pick<ParsedMeshWorld, 'positions' | 'batches'>,
  origin: Vec3,
  heading: number,
): Array<{
  minX: number;
  maxX: number;
  y: number;
  minZ: number;
  maxZ: number;
}> {
  const bars = [];
  const alongX = speedCylinderAxis(heading) === 'z';
  const p = world.positions;
  for (const batch of world.batches) {
    if (batch.noCollide || batch.name || batch.material.textures.length)
      continue;
    for (let i = 0; i < batch.indices.length; i += 3) {
      const a = batch.indices[i]! * 3,
        b = batch.indices[i + 1]! * 3,
        c = batch.indices[i + 2]! * 3;
      const minX = Math.min(p[a]!, p[b]!, p[c]!),
        maxX = Math.max(p[a]!, p[b]!, p[c]!);
      const minZ = Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!),
        maxZ = Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!);
      const y = p[a + 1]!;
      if (
        Math.abs(y - p[b + 1]!) > 0.001 ||
        Math.abs(y - p[c + 1]!) > 0.001 ||
        y < origin.y + 0.2 ||
        y > origin.y + 1.5 ||
        Math.abs((minX + maxX) / 2 - origin.x) > 3 ||
        Math.abs((minZ + maxZ) / 2 - origin.z) > 3
      )
        continue;
      const width = alongX ? maxX - minX : maxZ - minZ;
      const span = alongX ? maxZ - minZ : maxX - minX;
      if (width > 0.05 && width < 0.5 && span > 2)
        bars.push({ minX, maxX, y, minZ, maxZ });
    }
  }
  return bars;
}

export function speedCylinderCrossesBar(
  position: Vec3,
  radius: number,
  displacement: Vec3,
  bars: ReturnType<typeof speedCylinderCrossbars>,
): boolean {
  return bars.some(
    (bar) =>
      position.y <= bar.y &&
      position.y + 2 * radius >= bar.y &&
      (displacement.x < 0
        ? position.x > bar.maxX &&
          position.x + displacement.x < bar.maxX &&
          position.z >= bar.minZ - radius &&
          position.z <= bar.maxZ + radius
        : position.z < bar.minZ &&
          position.z + displacement.z > bar.minZ &&
          position.x >= bar.minX - radius &&
          position.x <= bar.maxX + radius),
  );
}

/** Resolve the native endpoint on the far side of the crossed bar. Havok's
 * two-sided sphere contact would otherwise push an overlapping endpoint upward.
 * This clearance applies only to the authored bar crossed by that native step.
 */
export function speedCylinderHandoffPosition(
  position: Vec3,
  radius: number,
  displacement: Vec3,
  bars: ReturnType<typeof speedCylinderCrossbars>,
): Vec3 {
  const result = {
    x: position.x + displacement.x,
    y: position.y,
    z: position.z + displacement.z,
  };
  for (const bar of bars) {
    if (!speedCylinderCrossesBar(position, radius, displacement, [bar]))
      continue;
    if (displacement.x < 0)
      result.x = Math.min(result.x, bar.minX - radius - 0.01);
    else result.z = Math.max(result.z, bar.maxZ + radius + 0.01);
  }
  return result;
}
