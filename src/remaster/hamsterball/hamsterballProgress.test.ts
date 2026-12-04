import { expect, it } from 'vitest';
import {
  loadHamsterballProgress,
  hamsterballArenaIsUnlocked,
  hamsterballSecretIsUnlocked,
  unlockHamsterballSecret,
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
    ['pipsqueak', 50, 0.5],
    ['normal', 45, 1],
    ['frenzied', 40, 2],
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

it('omits all three Tower maces only in Pipsqueak', () => {
  const world = {
    ...emptyWorldFixture(),
    markers: ['MACE', 'MACE01', 'MACE02', 'DRAWBRIDGE', 'WINDMILL'].map(
      (name) => ({
        name,
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        materials: [],
      }),
    ),
  };
  expect(
    worldForHamsterballDifficulty(world, 'pipsqueak').markers.map(
      (m) => m.name,
    ),
  ).toEqual(['DRAWBRIDGE', 'WINDMILL']);
  expect(worldForHamsterballDifficulty(world, 'normal')).toBe(world);
  expect(worldForHamsterballDifficulty(world, 'frenzied')).toBe(world);
});

it('persists Tower and Dizzy arena secrets separately without changing existing v1 saves', () => {
  const base = { difficulty: 'normal' as const, dizzyArenaUnlocked: false };
  expect(hamsterballSecretIsUnlocked(base, 5)).toBe(false);
  expect(hamsterballSecretIsUnlocked(base, 99)).toBe(false);
  const tower = unlockHamsterballSecret(base, 5);
  expect(tower).toEqual({ ...base, towerArenaUnlocked: true });
  expect(hamsterballSecretIsUnlocked(tower, 3)).toBe(false);
  expect(hamsterballSecretIsUnlocked(tower, 5)).toBe(true);
  expect(unlockHamsterballSecret(tower, 5)).toBe(tower);
  expect(unlockHamsterballSecret(base, 99)).toBe(base);
  let saved = '';
  const storage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value;
    },
  };
  expect(saveHamsterballProgress(storage, tower)).toBe(true);
  expect(loadHamsterballProgress(storage)).toEqual(tower);
  expect(unlockHamsterballSecret(tower, 3)).toEqual({
    ...tower,
    dizzyArenaUnlocked: true,
  });
});

it('gates each playable arena on its own secret, including old and unknown saves', () => {
  const base = { difficulty: 'normal' as const, dizzyArenaUnlocked: false };
  const tower = unlockHamsterballSecret(base, 5),
    dizzy = unlockHamsterballSecret(base, 3);
  expect(hamsterballArenaIsUnlocked(base, getHamsterballCourse(102)!)).toBe(
    false,
  );
  expect(hamsterballArenaIsUnlocked(tower, getHamsterballCourse(102)!)).toBe(
    true,
  );
  expect(hamsterballArenaIsUnlocked(tower, getHamsterballCourse(101)!)).toBe(
    false,
  );
  expect(hamsterballArenaIsUnlocked(dizzy, getHamsterballCourse(102)!)).toBe(
    false,
  );
  expect(hamsterballArenaIsUnlocked(dizzy, getHamsterballCourse(101)!)).toBe(
    true,
  );
  expect(hamsterballArenaIsUnlocked(tower, getHamsterballCourse(5)!)).toBe(
    false,
  );
  expect(
    hamsterballArenaIsUnlocked(tower, {
      ...getHamsterballCourse(5)!,
      kind: 'arena',
    }),
  ).toBe(false);
});

it('persists Up secret independently of Dizzy and Tower without enabling their arenas', () => {
  const base = { difficulty: 'normal' as const, dizzyArenaUnlocked: false };
  const up = unlockHamsterballSecret(base, 6);
  expect(up).toEqual({ ...base, upArenaUnlocked: true });
  expect(hamsterballSecretIsUnlocked(up, 6)).toBe(true);
  expect(hamsterballSecretIsUnlocked(up, 3)).toBe(false);
  expect(hamsterballSecretIsUnlocked(up, 5)).toBe(false);
  let value = '';
  const storage = {
    getItem: () => value,
    setItem: (_key: string, v: string) => {
      value = v;
    },
  };
  expect(saveHamsterballProgress(storage, up)).toBe(true);
  expect(loadHamsterballProgress(storage)).toEqual(up);
});

it('persists the Neon secret independently from Up, Tower and Dizzy', () => {
  const progress = unlockHamsterballSecret(
    { difficulty: 'normal', dizzyArenaUnlocked: false },
    7,
  );
  expect(hamsterballSecretIsUnlocked(progress, 7)).toBe(true);
  for (const other of [3, 5, 6])
    expect(hamsterballSecretIsUnlocked(progress, other)).toBe(false);
  let value = '';
  const storage = {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
  };
  expect(saveHamsterballProgress(storage, progress)).toBe(true);
  expect(hamsterballSecretIsUnlocked(loadHamsterballProgress(storage), 7)).toBe(
    true,
  );
});

it('persists the Expert secret and unlocks only its own arena', () => {
  const progress = unlockHamsterballSecret(
    { difficulty: 'normal', dizzyArenaUnlocked: false },
    8,
  );
  expect(hamsterballSecretIsUnlocked(progress, 8)).toBe(true);
  expect(unlockHamsterballSecret(progress, 8)).toBe(progress);
  expect(hamsterballArenaIsUnlocked(progress, getHamsterballCourse(104)!)).toBe(
    false,
  );
  expect(hamsterballArenaIsUnlocked(progress, getHamsterballCourse(105)!)).toBe(
    true,
  );
  let value = '';
  const storage = {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
  };
  expect(saveHamsterballProgress(storage, progress)).toBe(true);
  expect(loadHamsterballProgress(storage)).toEqual(progress);
});
it('Pipsqueak omits Expert hazards while retaining judges, bell and the momentum reference', () => {
  const world = {
    ...emptyWorldFixture(),
    markers: [
      'Bonk',
      'FAN(SUPER)(UP)',
      'SAWBLADE1',
      'SECRETUNLOCK1',
      'JUDGE',
      'BELL',
      'HAMMERSAFESMACK',
    ].map((name) => ({
      name,
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      materials: [],
    })),
  };
  expect(
    worldForHamsterballDifficulty(world, 'pipsqueak').markers.map(
      (m) => m.name,
    ),
  ).toEqual(['JUDGE', 'BELL', 'HAMMERSAFESMACK']);
  expect(worldForHamsterballDifficulty(world, 'frenzied')).toBe(world);
});
