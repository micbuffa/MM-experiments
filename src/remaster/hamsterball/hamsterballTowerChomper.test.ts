import { expect, it } from 'vitest';
import {
  initialTowerChomper,
  biteTowerChomper,
  stepTowerChomper,
  towerChomperPose,
} from './hamsterballTowerChomper';
it('opens to25°, waits25updates, sounds once and halves shut in five updates', () => {
  let state = initialTowerChomper(),
    opening = 0;
  while (state.stage === 0) {
    state = stepTowerChomper(state, () => 0).state;
    opening++;
  }
  expect(opening).toBe(26);
  expect(state).toMatchObject({ stage: 1, degrees: 25, wait: 25, lift: 50 });
  let chomps = 0;
  for (let i = 0; i < 25; i++) {
    const next = stepTowerChomper(state, () => 0);
    state = next.state;
    chomps += Number(next.chomp);
  }
  expect(state.stage).toBe(2);
  expect(chomps).toBe(1);
  for (let i = 0; i < 5; i++) state = stepTowerChomper(state, () => 0).state;
  expect(state).toMatchObject({ stage: 0, degrees: 0 });
});
it('keeps the mouth open and quiet while BITE is touched, including after a pause', () => {
  let state = {
    ...initialTowerChomper(),
    stage: 3 as const,
    lift: 0,
    wait: 120,
  };
  for (let i = 0; i < 60; i++) {
    const next = stepTowerChomper(biteTowerChomper(state), () => 0.9);
    expect(next.chomp).toBe(false);
    expect(next.state).toMatchObject({
      stage: 1,
      degrees: 25,
      wait: 25,
      lift: 50,
    });
    state = { ...next.state, stage: 3 };
  }
});
it('randomly waits100..199updates after closure and lowers50source units in25updates', () => {
  let state = stepTowerChomper(
    { ...initialTowerChomper(), stage: 2, degrees: 1, lift: 50 },
    () => 0.999,
  ).state;
  expect(state).toMatchObject({ stage: 3, degrees: 0, wait: 199, lift: 50 });
  for (let i = 0; i < 25; i++) state = stepTowerChomper(state, () => 0).state;
  expect(state.lift).toBe(0);
  expect(state.wait).toBe(174);
  for (let i = 0; i < 174; i++) state = stepTowerChomper(state, () => 0).state;
  expect(state.stage).toBe(0);
  expect(state.lift).toBe(0);
  const low = stepTowerChomper(
    { ...initialTowerChomper(), stage: 2, degrees: 1, lift: 50 },
    () => 0.5,
  ).state;
  expect(low.wait).toBe(150);
});
it('uses the native scale for lift and sine bob without a real clock', () => {
  expect(towerChomperPose(initialTowerChomper())).toEqual({
    angle: -0,
    height: 0,
  });
  const pose = towerChomperPose({
    ...initialTowerChomper(),
    degrees: 25,
    lift: 50,
    bobDegrees: 90,
  });
  expect(pose.angle).toBeCloseTo((-25 * Math.PI) / 180);
  expect(pose.height).toBe(1.5);
  expect(
    towerChomperPose({ ...initialTowerChomper(), lift: 50, bobDegrees: 270 })
      .height,
  ).toBe(1);
});
it('matches the native x86 BITE-release trace: Chomp at update25, closed at update30', () => {
  // Measured by executing0x417d80 +0x412e10, then0x41833d..0x41858b.
  // Only locale string comparisons and the audio-device call were substituted.
  let state = initialTowerChomper();
  for (let i = 0; i < 10; i++)
    state = stepTowerChomper(biteTowerChomper(state), () => 0).state;
  const sounds: number[] = [];
  const angles: number[] = [];
  for (let update = 1; update <= 30; update++) {
    const next = stepTowerChomper(state, () => 0);
    state = next.state;
    if (next.chomp) sounds.push(update);
    angles.push(state.degrees);
  }
  expect(sounds).toEqual([25]);
  expect(angles.slice(0, 25)).toEqual(Array<number>(25).fill(25));
  expect(angles.slice(25)).toEqual([12.5, 6.25, 3.125, 1.5625, 0]);
});
