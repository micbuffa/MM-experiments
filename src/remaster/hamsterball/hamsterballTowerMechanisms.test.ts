import { expect, it } from 'vitest';
import {
  initialTowerMace,
  activateTowerMace,
  stepTowerMace,
  towerMaceDeadly,
  towerMaceStrikePoint,
  initialTowerDrawbridge,
  triggerTowerDrawbridge,
  stepTowerDrawbridge,
  towerDrawbridgeAngle,
  initialTowerTrapdoor,
  touchTowerTrapdoor,
  stepTowerTrapdoor,
  stepTowerWindmill,
  towerPropLocal,
  towerChainPoint,
} from './hamsterballTowerMechanisms';
it('keeps the bridge upright until triggered, lowers it once, and stays flat', () => {
  let state = initialTowerDrawbridge();
  expect(stepTowerDrawbridge(state)).toEqual({ state, slam: false });
  expect(towerDrawbridgeAngle(state)).toBeCloseTo(Math.PI / 2);
  state = triggerTowerDrawbridge(state);
  let hits = 0,
    flatAt = 0;
  for (let tick = 1; tick <= 100; tick++) {
    const next = stepTowerDrawbridge(state);
    state = next.state;
    if (next.slam) {
      hits++;
      flatAt = tick;
    }
    if (tick === 1) expect(state.progress).toBe(1.25);
  }
  expect(flatAt).toBe(21);
  expect(hits).toBe(1);
  expect(towerDrawbridgeAngle(state)).toBe(0);
  expect(triggerTowerDrawbridge(state)).toBe(state);
});
it('opens both trapdoor leaves on sustained contact, sounds once, and closes after release', () => {
  let state = initialTowerTrapdoor(),
    sounds = 0;
  for (let tick = 0; tick < 30; tick++) {
    const touched = touchTowerTrapdoor(state);
    sounds += Number(touched.sound);
    state = stepTowerTrapdoor(touched.state);
  }
  expect(state.degrees).toBe(80);
  expect(sounds).toBe(1);
  for (let tick = 0; tick < 9; tick++) state = stepTowerTrapdoor(state);
  expect(state.degrees).toBe(80);
  state = stepTowerTrapdoor(state);
  expect(state.degrees).toBe(79);
  for (let tick = 0; tick < 100; tick++) state = stepTowerTrapdoor(state);
  expect(state).toEqual(initialTowerTrapdoor());
  expect(touchTowerTrapdoor(state).sound).toBe(true);
});
it('lets a brief trapdoor contact expire instead of inventing a permanent opening', () => {
  let state = touchTowerTrapdoor(initialTowerTrapdoor()).state;
  for (let i = 0; i < 10; i++) state = stepTowerTrapdoor(state);
  expect(state.degrees).toBeCloseTo(2.3283064);
  for (let i = 0; i < 3; i++) state = stepTowerTrapdoor(state);
  expect(state).toEqual(initialTowerTrapdoor());
});
it('rotates the windmill at the original difficulty rate and emits its native whoosh', () => {
  expect(stepTowerWindmill(44, false)).toEqual({ degrees: 45, whoosh: true });
  expect(stepTowerWindmill(44, true)).toEqual({ degrees: 44.5, whoosh: false });
  expect(stepTowerWindmill(45, false)).toEqual({ degrees: 46, whoosh: false });
  expect(stepTowerWindmill(134, false).whoosh).toBe(true);
});
it('queries folded leaves in their original local space, including yaw', () => {
  expect(
    towerPropLocal(
      { x: 2, y: -1, z: 0 },
      { x: 2, y: 0, z: 0 },
      0,
      Math.PI / 2,
      'x',
    ),
  ).toMatchObject({ x: 0 });
  const p = towerPropLocal(
    { x: 2, y: -1, z: 0 },
    { x: 2, y: 0, z: 0 },
    0,
    Math.PI / 2,
    'x',
  );
  expect(p.y).toBeCloseTo(0);
  expect(p.z).toBeCloseTo(1);
  const q = towerPropLocal(
    { x: 0, y: 2, z: 0 },
    { x: 0, y: 0, z: 0 },
    Math.PI / 2,
    Math.PI / 2,
    'z',
  );
  expect(q.x).toBeCloseTo(2);
  expect(q.y).toBeCloseTo(0);
});
it('keeps chain endpoints attached when the deck folds', () => {
  const a = { x: 1, y: 6, z: 0 },
    b = { x: 7, y: 0, z: 0 };
  expect(towerChainPoint(a, b, 0, 13)).toEqual(a);
  expect(towerChainPoint(a, b, 12, 13)).toEqual(b);
  expect(towerChainPoint(a, b, 6, 13)).toEqual({ x: 4, y: 3, z: 0 });
  expect(towerChainPoint(a, b, 0, 1)).toEqual(a);
});

it('keeps maces dormant until the approach trigger and staggers the middle one', () => {
  const still = initialTowerMace(),
    middle = initialTowerMace(true);
  expect(stepTowerMace(still, () => 0)).toEqual({ state: still, clink: false });
  expect(middle).toEqual({ active: false, stage: 1, progress: 80, wait: 50 });
  expect(towerMaceDeadly(still)).toBe(true);
  expect(towerMaceDeadly(middle)).toBe(false);
  expect(activateTowerMace(activateTowerMace(still)).active).toBe(true);
});
it('runs the extracted mace cycle with native random waits and a single downstroke sound', () => {
  let state = activateTowerMace(initialTowerMace()),
    clinks = 0,
    downAt = 0;
  const stages = new Set<number>();
  for (let tick = 1; tick <= 210; tick++) {
    const next = stepTowerMace(state, () => 0);
    state = next.state;
    stages.add(state.stage);
    if (next.clink) {
      clinks++;
      downAt = tick;
      expect(towerMaceDeadly(state)).toBe(false);
      expect(state.wait).toBe(30);
    }
  }
  expect(downAt).toBe(53);
  expect(clinks).toBe(1);
  expect([...stages].sort()).toEqual([0, 1, 2, 3]);
  let middle = activateTowerMace(initialTowerMace(true));
  for (let i = 0; i < 50; i++)
    middle = stepTowerMace(middle, () => 0.999).state;
  expect(middle.stage).toBe(1);
  middle = stepTowerMace(middle, () => 0.999).state;
  expect(middle.stage).toBe(2);
  for (let i = 0; i < 80; i++)
    middle = stepTowerMace(middle, () => 0.999).state;
  expect(middle).toMatchObject({ progress: 0, stage: 3, wait: 29 });
});

it('places the native BREAKER in world space with yaw only, independently of the swinging pose', () => {
  const point = towerMaceStrikePoint({ x: 10, y: 2, z: 5 }, Math.PI / 2, {
    x: 2,
    y: -0.2,
    z: 0,
  });
  expect(point.x).toBeCloseTo(10);
  expect(point.y).toBeCloseTo(1.8);
  expect(point.z).toBeCloseTo(3);
});
