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
