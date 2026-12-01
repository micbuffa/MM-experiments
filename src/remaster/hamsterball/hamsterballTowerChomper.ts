export interface TowerChomperState {
  readonly stage: 0 | 1 | 2 | 3;
  readonly degrees: number;
  readonly wait: number;
  readonly lift: number;
  readonly bobDegrees: number;
}
export interface TowerChomperPose {
  readonly angle: number;
  readonly height: number;
}
export function initialTowerChomper(): TowerChomperState {
  return { stage: 0, degrees: 0, wait: 0, lift: 0, bobDegrees: 0 };
}
/** 0x41802a: BITE restarts the opening at25° on each contact update. */
export function biteTowerChomper(state: TowerChomperState): TowerChomperState {
  return { ...state, stage: 0, degrees: 25 };
}
/** Native0x41833d..0x418585, exactly one11ms update. Randomness is injected. */
export function stepTowerChomper(
  state: TowerChomperState,
  random: () => number,
): { state: TowerChomperState; chomp: boolean } {
  const next = { ...state, bobDegrees: state.bobDegrees + 3 };
  switch (state.stage) {
    case 0: {
      const degrees = Math.fround(
        (state.degrees === 0 ? 0.25 : state.degrees) * 1.2,
      );
      return {
        state:
          degrees > 25
            ? { ...next, degrees: 25, stage: 1, wait: 25, lift: 50 }
            : { ...next, degrees },
        chomp: false,
      };
    }
    case 1: {
      const wait = state.wait - 1;
      return {
        state: { ...next, wait, stage: wait <= 0 ? 2 : 1 },
        chomp: wait <= 0,
      };
    }
    case 2: {
      const degrees = Math.fround(state.degrees * 0.5);
      if (degrees >= 1) return { state: { ...next, degrees }, chomp: false };
      const pause = Math.floor(random() * 2) !== 0;
      return {
        state: {
          ...next,
          degrees: 0,
          stage: pause ? 3 : 0,
          wait: pause ? 100 + Math.floor(random() * 100) : state.wait,
        },
        chomp: false,
      };
    }
    case 3: {
      const wait = state.wait - 1;
      return {
        state: {
          ...next,
          wait,
          lift: Math.max(0, state.lift - 2),
          stage: wait <= 0 ? 0 : 3,
        },
        chomp: false,
      };
    }
  }
}
/** Draw0x41863d..0x4188e4: rotationZ,50source lift and10source sinusoidal bob. */
export function towerChomperPose(state: TowerChomperState): TowerChomperPose {
  return {
    angle: (-state.degrees * Math.PI) / 180,
    height:
      (state.lift + Math.sin((state.bobDegrees * Math.PI) / 180) * 10) * 0.025,
  };
}
