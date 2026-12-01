/** Tower Race native0x417e33 and0x43d450..0x43d739. Not connected to gameplay yet. */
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
