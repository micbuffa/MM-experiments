import { expect, it } from 'vitest';
import {
  loadHamsterballProgress,
  saveHamsterballProgress,
  HAMSTERBALL_PROGRESS_KEY,
  withHamsterballDifficulty,
  hamsterballScoreMultiplier,
  worldForHamsterballDifficulty,
} from './hamsterballProgress';
import { getHamsterballCourse } from './hamsterballCatalog';
import { emptyWorldFixture } from './hamsterballTestFixtures';
import type { ParsedMeshWorld } from './parseMeshWorld';
it('loads only versioned valid preferences and survives absent, corrupt or failing storage', () => {
  expect(loadHamsterballProgress()).toEqual({
    difficulty: 'normal',
    dizzyArenaUnlocked: false,
  });
  for (const raw of [
    'x',
    'null',
    '[]',
    '{"version":2}',
    '{"version":1,"difficulty":"invalid","dizzyArenaUnlocked":"yes"}',
  ])
    expect(
      loadHamsterballProgress({ getItem: () => raw, setItem() {} }),
    ).toEqual({ difficulty: 'normal', dizzyArenaUnlocked: false });
  expect(
    loadHamsterballProgress({
      getItem() {
        throw Error('blocked');
      },
      setItem() {},
    }).difficulty,
  ).toBe('normal');
  let stored = '';
  const storage = {
    getItem: () => stored,
    setItem(key: string, value: string) {
      expect(key).toBe(HAMSTERBALL_PROGRESS_KEY);
      stored = value;
    },
  };
  expect(
    saveHamsterballProgress(storage, {
      difficulty: 'frenzied',
      dizzyArenaUnlocked: true,
    }),
  ).toBe(true);
  expect(loadHamsterballProgress(storage)).toEqual({
    difficulty: 'frenzied',
    dizzyArenaUnlocked: true,
  });
  expect(
    saveHamsterballProgress(undefined, {
      difficulty: 'normal',
      dizzyArenaUnlocked: false,
    }),
  ).toBe(false);
  expect(
    saveHamsterballProgress(
      {
        getItem: () => null,
        setItem() {
          throw Error('quota');
        },
      },
      { difficulty: 'normal', dizzyArenaUnlocked: false },
    ),
  ).toBe(false);
});
it('uses original time and score difficulty variants without mutating the catalog', () => {
  const base = getHamsterballCourse(3)!;
  for (const [difficulty, time, multiplier] of [
    ['pipsqueak', 45, 0.5],
    ['normal', 40, 1],
    ['frenzied', 35, 2],
  ] as const) {
    expect(withHamsterballDifficulty(base, difficulty).timerSeconds).toBe(time);
    expect(hamsterballScoreMultiplier(difficulty)).toBe(multiplier);
  }
  expect(base.timerSeconds).toBe(40);
  expect(hamsterballScoreMultiplier(undefined)).toBe(1);
});
it('removes only Pipsqueak opponents and secret props, retaining scenery and the wheel', () => {
  const world = {
    ...emptyWorldFixture(),
    badBalls: [{ home: { x: 0, y: 0, z: 0 }, chaseRadius: 1, homeRadius: 1 }],
    mousetraps: [{ x: 0, y: 0, z: 0 }],
    markers: [
      'Gluebie01',
      'Tipper',
      'BADBALL',
      'MOUSETRAP',
      'SECRET',
      'SECRETUNLOCK',
      'WaterWheel',
      'TarBubble',
      'SIGN-TARPIT',
    ].map((name) => ({
      name,
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      materials: [],
    })),
  } satisfies ParsedMeshWorld;
  expect(worldForHamsterballDifficulty(world, 'normal')).toBe(world);
  const easy = worldForHamsterballDifficulty(world, 'pipsqueak');
  expect(easy.badBalls).toEqual([]);
  expect(easy.mousetraps).toEqual([]);
  expect(easy.markers.map((m) => m.name)).toEqual([
    'WaterWheel',
    'TarBubble',
    'SIGN-TARPIT',
  ]);
  expect(world.badBalls).toHaveLength(1);
});
