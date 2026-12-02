import type { Vec3 } from '../levels/remasterLevel';

export interface TowerDrawbridgeState {
  readonly progress: number;
  readonly triggered: boolean;
}
export function initialTowerDrawbridge(): TowerDrawbridgeState {
  return { progress: 0, triggered: false };
}
/** 0x417e89/0x43e010: OPENSESAME seeds1°, then multiplies by1.25 until90°. */
export function triggerTowerDrawbridge(
  state: TowerDrawbridgeState,
): TowerDrawbridgeState {
  return state.triggered ? state : { progress: 1, triggered: true };
}
export function stepTowerDrawbridge(state: TowerDrawbridgeState): {
  state: TowerDrawbridgeState;
  slam: boolean;
} {
  if (!state.triggered || state.progress === 90) return { state, slam: false };
  const progress = Math.min(90, Math.fround(state.progress * 1.25));
  return { state: { progress, triggered: true }, slam: progress === 90 };
}
export function towerDrawbridgeAngle(state: TowerDrawbridgeState): number {
  return ((90 - state.progress) * Math.PI) / 180;
}
export interface TowerTrapdoorState {
  readonly degrees: number;
  readonly contactUpdates: number;
}
export function initialTowerTrapdoor(): TowerTrapdoorState {
  return { degrees: 0, contactUpdates: 0 };
}
/** 0x417f6a: touching either leaf refreshes both leaves for10updates. */
export function touchTowerTrapdoor(state: TowerTrapdoorState): {
  state: TowerTrapdoorState;
  sound: boolean;
} {
  return {
    state: { ...state, contactUpdates: 10 },
    sound: state.contactUpdates === 0 && state.degrees < 10,
  };
}
/** 0x43da20: open×1.25 to80°, then close1°/update without contact. */
export function stepTowerTrapdoor(
  state: TowerTrapdoorState,
): TowerTrapdoorState {
  return state.contactUpdates > 0
    ? {
        degrees: Math.min(
          80,
          Math.fround((state.degrees === 0 ? 0.25 : state.degrees) * 1.25),
        ),
        contactUpdates: state.contactUpdates - 1,
      }
    : { degrees: Math.max(0, state.degrees - 1), contactUpdates: 0 };
}
/** Windmill0x4181e6: +0.5° easy, +1° otherwise; original Whoosh at truncated angle%90=45. */
export function stepTowerWindmill(
  degrees: number,
  easy: boolean,
): { degrees: number; whoosh: boolean } {
  const next = degrees + (easy ? 0.5 : 1);
  return { degrees: next, whoosh: Math.trunc(next) % 90 === 45 };
}
/** Inverse of the yaw then X/Z local prop rotation; queries original triangles. */
export function towerPropLocal(
  center: Vec3,
  origin: Vec3,
  yaw: number,
  angle: number,
  axis: 'x' | 'z',
): Vec3 {
  const dx = center.x - origin.x,
    dz = center.z - origin.z;
  const x = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
  const y = center.y - origin.y,
    z = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return axis === 'x'
    ? { x, y: c * y + s * z, z: -s * y + c * z }
    : { x: c * x + s * y, y: -s * x + c * y, z };
}
/** Original bridge links are spaced20source units (0.5 world units). */
export function towerChainPoint(
  from: Vec3,
  to: Vec3,
  index: number,
  count: number,
): Vec3 {
  const t = count <= 1 ? 0 : index / (count - 1);
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
  };
}

export interface TowerMaceState {
  readonly active: boolean;
  readonly stage: 0 | 1 | 2 | 3;
  readonly progress: number;
  readonly wait: number;
}
/** 0x4178cc staggers the middle mace: already down, with50updates of hold. */
export function initialTowerMace(
  middle = false,
  active = false,
): TowerMaceState {
  return {
    active,
    stage: middle ? 1 : 0,
    progress: middle ? 80 : 0,
    wait: middle ? 50 : 0,
  };
}
export function activateTowerMace(state: TowerMaceState): TowerMaceState {
  return state.active ? state : { ...state, active: true };
}
/** 0x43e640..43eb3a: down×1.15, hold30..69, up1°/update, hold10..29. */
export function stepTowerMace(
  state: TowerMaceState,
  random: () => number,
): { state: TowerMaceState; clink: boolean } {
  if (!state.active) return { state, clink: false };
  if (state.stage === 0) {
    const progress = Math.min(
      80,
      Math.fround(
        (state.progress === 0 ? Math.fround(0.05) : state.progress) * 1.15,
      ),
    );
    return {
      state: {
        ...state,
        progress,
        stage: progress === 80 ? 1 : 0,
        wait: progress === 80 ? 30 + Math.floor(random() * 40) : 0,
      },
      clink: progress === 80,
    };
  }
  if (state.stage === 2) {
    const progress = Math.max(0, state.progress - 1);
    return {
      state: {
        ...state,
        progress,
        stage: progress === 0 ? 3 : 2,
        wait: progress === 0 ? 10 + Math.floor(random() * 20) : 0,
      },
      clink: false,
    };
  }
  const wait = state.wait - 1;
  return {
    state: {
      ...state,
      wait,
      stage: wait < 0 ? (state.stage === 1 ? 2 : 0) : state.stage,
    },
    clink: false,
  };
}
/** Native N:MACE kills on contact only during its downward phase (0x41815e). */
export function towerMaceDeadly(state: TowerMaceState): boolean {
  return state.stage === 0 && state.progress !== 80;
}

/** Native0x43e520: BREAKER is yawed once into the final impact position. */
export function towerMaceStrikePoint(
  origin: Vec3,
  yaw: number,
  breaker: Vec3,
): Vec3 {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return {
    x: origin.x + c * breaker.x + s * breaker.z,
    y: origin.y + breaker.y,
    z: origin.z - s * breaker.x + c * breaker.z,
  };
}
