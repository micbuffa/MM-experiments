import { expect, it } from 'vitest';
import {
  carryTowerCatapultMarble,
  towerCatapultLaunchVelocity,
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

it('carries the sphere centre around the pivot without changing its distance or adding an impulse', () => {
  const pivot = { x: 4, y: 2, z: 5 },
    feet = { x: 4, y: 1.75, z: 7 },
    radius = 0.35;
  const moved = carryTowerCatapultMarble(feet, pivot, 0, -45, radius);
  expect(moved.y).toBeGreaterThan(feet.y + 1);
  const distance = (p: typeof feet) =>
    Math.hypot(p.x - pivot.x, p.y + radius - pivot.y, p.z - pivot.z);
  expect(distance(moved)).toBeCloseTo(distance(feet));
  const restored = carryTowerCatapultMarble(moved, pivot, -45, 0, radius);
  expect(restored.x).toBeCloseTo(feet.x);
  expect(restored.y).toBeCloseTo(feet.y);
  expect(restored.z).toBeCloseTo(feet.z);
  const yawed = carryTowerCatapultMarble(
    { x: 6, y: 1.75, z: 5 },
    pivot,
    0,
    -45,
    radius,
    Math.PI / 2,
  );
  expect(yawed.y).toBeCloseTo(moved.y);
});
it('uses the17-unit launch and the later25-unit steeper variant without arbitrary vertical boosts', () => {
  const normal = towerCatapultLaunchVelocity(),
    boosted = towerCatapultLaunchVelocity(true);
  expect(Math.hypot(normal.y, normal.z)).toBeCloseTo((17 * 0.025) / 0.011);
  expect(normal.y).toBeCloseTo(-normal.z);
  expect(Math.hypot(boosted.y, boosted.z)).toBeCloseTo((25 * 0.025) / 0.011);
  expect(boosted.y).toBeCloseTo(-2 * boosted.z);
  const turned = towerCatapultLaunchVelocity(false, Math.PI / 2);
  expect(turned.x).toBeCloseTo(normal.z);
  expect(turned.z).toBeCloseTo(0);
});

it('uses the arena20-unit launcher without changing the race17-unit trajectory', () => {
  const race = towerCatapultLaunchVelocity(),
    arena = towerCatapultLaunchVelocity(false, 0, true);
  expect(Math.hypot(arena.x, arena.y, arena.z)).toBeCloseTo(
    (20 * 0.025) / 0.011,
  );
  expect(arena.y / arena.z).toBeCloseTo(-1);
  expect(arena.y / race.y).toBeCloseTo(20 / 17);
});
