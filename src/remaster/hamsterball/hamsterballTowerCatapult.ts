import { HAMSTERBALL_TICK_SECONDS } from './hamsterballMechanics';
import type { Vec3 } from '../levels/remasterLevel';
/** Tower Race native0x417e33 and0x43d450..0x43d739. Cycle and explicit marble transport. */
export interface TowerCatapultState {
  readonly phase: 'idle' | 'armed' | 'holding' | 'returning';
  readonly angleDegrees: number;
  readonly waitUpdates: number;
}
export function initialTowerCatapult(): TowerCatapultState {
  return { phase: 'idle', angleDegrees: 0, waitUpdates: 0 };
}
/** E:CATAPULTBOTTOM attaches the marble and waits50 updates before the swing. */
export function armTowerCatapult(
  state: TowerCatapultState,
): TowerCatapultState {
  return { ...state, phase: 'armed', waitUpdates: 50 };
}
/** Exactly one native11ms update; sound/launch are one-shot outputs for the adapter. */
export function stepTowerCatapult(state: TowerCatapultState): {
  state: TowerCatapultState;
  snap: boolean;
  launch: boolean;
} {
  if (state.phase === 'idle') return { state, snap: false, launch: false };
  if (state.phase === 'armed') {
    if (state.waitUpdates > 0)
      return {
        state: { ...state, waitUpdates: state.waitUpdates - 1 },
        snap: false,
        launch: false,
      };
    const snap = state.angleDegrees === 0;
    const angleDegrees = Math.max(
      -45,
      Math.fround((snap ? -0.25 : state.angleDegrees) * 1.5),
    );
    const launch = angleDegrees === -45;
    return {
      state: {
        phase: launch ? 'holding' : 'armed',
        angleDegrees,
        waitUpdates: launch ? 49 : 0,
      },
      snap,
      launch,
    };
  }
  if (state.phase === 'holding' && state.waitUpdates > 1)
    return {
      state: { ...state, waitUpdates: state.waitUpdates - 1 },
      snap: false,
      launch: false,
    };
  const angleDegrees = Math.min(0, state.angleDegrees + 1);
  return {
    state: {
      phase: angleDegrees === 0 ? 'idle' : 'returning',
      angleDegrees,
      waitUpdates: 0,
    },
    snap: false,
    launch: false,
  };
}

/** Native0x43d538..43d615 rotates the marble by1.25 times the mesh angle delta. */
export function carryTowerCatapultMarble(
  feet: Vec3,
  pivot: Vec3,
  fromDegrees: number,
  toDegrees: number,
  radius: number,
  yaw = 0,
): Vec3 {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  const dx = feet.x - pivot.x,
    dz = feet.z - pivot.z;
  const x = cy * dx - sy * dz,
    z = sy * dx + cy * dz;
  const y = feet.y + radius - pivot.y;
  const angle = ((toDegrees - fromDegrees) * 1.25 * Math.PI) / 180;
  const ny = Math.cos(angle) * y - Math.sin(angle) * z;
  const nz = Math.sin(angle) * y + Math.cos(angle) * z;
  return {
    x: pivot.x + cy * x + sy * nz,
    y: pivot.y + ny - radius,
    z: pivot.z - sy * x + cy * nz,
  };
}
/** Native17 units/update, or the later boosted25-unit(0,2,-1) variant. */
export function towerCatapultLaunchVelocity(
  boosted = false,
  yaw = 0,
  arena = false,
): Vec3 {
  const scale = 0.025 / HAMSTERBALL_TICK_SECONDS;
  const speed = (boosted ? 25 : arena ? 20 : 17) * scale;
  const y = boosted ? 2 : 1,
    length = Math.hypot(y, 1);
  const z = -speed / length;
  return {
    x: Math.sin(yaw) * z,
    y: (speed * y) / length,
    z: Math.cos(yaw) * z,
  };
}
