import { crossesHamsterballDeathSurface } from './hamsterballFall';
import type { ParsedMeshWorld } from './parseMeshWorld';
import type { Vec3 } from '../levels/remasterLevel';
import { HAMSTERBALL_WORLD_SCALE as SCALE } from './parseMeshWorld';

/** Native Up Race lifter0x449ef0/0x44a0e8. Heights remain in source units. */
export interface UpLifterState {
  readonly stage: 0 | 1 | 2 | 3;
  readonly remaining: number;
  readonly offsetSource: number;
  readonly travelSource: number;
}
export function initialUpLifter(travelSource = 150): UpLifterState {
  if (travelSource === 0) travelSource = 150;
  if (!Number.isInteger(travelSource) || travelSource <= 0)
    throw new Error('Invalid Up Race lifter travel');
  return { stage: 0, remaining: 60, offsetSource: 0, travelSource };
}
/** One11ms native update:60 wait,3 units/update up,50 wait,6 units/update down. */
export function stepUpLifter(state: UpLifterState): UpLifterState {
  if (state.stage === 0 || state.stage === 2) {
    const remaining = state.remaining - 1;
    return {
      ...state,
      remaining: remaining > 0 ? remaining : state.travelSource,
      stage: remaining > 0 ? state.stage : state.stage === 0 ? 1 : 3,
    };
  }
  const rising = state.stage === 1;
  const movement = Math.min(state.remaining, rising ? 3 : 6);
  const remaining = state.remaining - movement;
  return {
    ...state,
    offsetSource: Math.fround(
      state.offsetSource + (rising ? movement : -movement),
    ),
    remaining: remaining > 0 ? remaining : rising ? 50 : 60,
    stage: remaining > 0 ? state.stage : rising ? 2 : 0,
  };
}

/** Native0x44a200/0x44a390; return world-space delta for the sphere centre.
 * Check after each source-unit movement: a passenger can enter mid-update.
 */
export function upLifterPassengerDelta(
  point: Vec3,
  origin: Vec3,
  fromOffsetSource: number,
  toOffsetSource: number,
): number {
  const px = Math.fround(point.x / SCALE),
    pz = Math.fround(point.z / SCALE);
  const x = Math.fround(origin.x / SCALE),
    z = Math.fround(origin.z / SCALE);
  if (px <= x - 75 || px >= x + 75 || pz <= z - 75 || pz >= z + 75) return 0;
  const initialY = Math.fround(point.y / SCALE);
  let y = initialY,
    height = Math.fround(Math.fround(origin.y / SCALE) + fromOffsetSource);
  const movement = toOffsetSource - fromOffsetSource,
    direction = Math.sign(movement);
  for (let n = 0; n < Math.abs(movement); n++) {
    height = Math.fround(height + direction);
    if (Math.abs(y - height) < 50) y = Math.fround(y + direction);
  }
  return (y - initialY) * SCALE;
}

/** GearClank at each40th remaining source unit upward; BridgeSlam at the bottom. */
export function upLifterSound(
  state: UpLifterState,
): 'GearClank' | 'BridgeSlam' | undefined {
  if (state.stage === 3 && state.remaining <= 6) return 'BridgeSlam';
  if (state.stage === 1)
    for (let n = 0; n < Math.min(3, state.remaining); n++)
      if ((state.remaining - n) % 40 === 0) return 'GearClank';
  return undefined;
}

/** E:LIMIT belongs to the translated/yawed platform, never the static world. */
export function crossesUpLifterLimit(
  mesh: Pick<ParsedMeshWorld, 'positions' | 'batches'>,
  origin: Vec3,
  yaw: number,
  height: number,
  from: Vec3,
  to: Vec3,
  radius: number,
): boolean {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const local = (point: Vec3) => ({
    x: c * (point.x - origin.x) - s * (point.z - origin.z),
    y: point.y - origin.y - height,
    z: s * (point.x - origin.x) + c * (point.z - origin.z),
  });
  return crossesHamsterballDeathSurface(mesh, local(from), local(to), radius);
}
