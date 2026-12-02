import type { Vec3 } from '../levels/remasterLevel';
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
