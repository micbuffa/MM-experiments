import { expect, it } from 'vitest';
import {
  armTowerCatapult,
  initialTowerCatapult,
  stepTowerCatapult,
} from './hamsterballTowerCatapult';
it('waits550ms, fires once at693ms, holds then returns without launching again', () => {
  let state = armTowerCatapult(initialTowerCatapult());
  const sounds: number[] = [],
    launches: number[] = [];
  for (let update = 1; update <= 156; update++) {
    const result = stepTowerCatapult(state);
    state = result.state;
    if (result.snap) sounds.push(update);
    if (result.launch) launches.push(update);
    if (update === 50) expect(state.angleDegrees).toBe(0);
    if (update === 51) expect(state.angleDegrees).toBe(-0.375);
    if (update === 63 || update === 111) expect(state.angleDegrees).toBe(-45);
    if (update === 112) expect(state.angleDegrees).toBe(-44);
  }
  expect(sounds).toEqual([51]);
  expect(launches).toEqual([63]);
  expect(state).toEqual(initialTowerCatapult());
  expect(stepTowerCatapult(state)).toEqual({
    state,
    snap: false,
    launch: false,
  });
});
it('arms the native wait counter independently for each catapult, preserving its current pose', () => {
  const idle = initialTowerCatapult();
  const armed = armTowerCatapult({
    phase: 'returning',
    angleDegrees: -20,
    waitUpdates: 0,
  });
  expect(idle.phase).toBe('idle');
  expect(armed.angleDegrees).toBe(-20);
  let state = armed;
  for (let i = 0; i < 50; i++) state = stepTowerCatapult(state).state;
  expect(state.waitUpdates).toBe(0);
  expect(state.angleDegrees).toBe(-20);
  const next = stepTowerCatapult(state);
  expect(next.state.angleDegrees).toBe(-30);
  expect(next.snap).toBe(false);
});
