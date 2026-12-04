import { describe, expect, it } from 'vitest';
import {
  HAMSTERBALL_COURSES,
  HAMSTERBALL_UP_RACE,
  matchesHamsterballMarker,
  HAMSTERBALL_MENU_COURSES,
  getHamsterballCourseNumber,
  getHamsterballCourse,
  getNextHamsterballCourse,
  computeDrawbridgeAngle,
} from './hamsterballCatalog';

describe('ChaChaBall campaign catalog', () => {
  it('chains available courses in catalog order and ends after the final course', () => {
    expect(HAMSTERBALL_COURSES.map((course) => course.index)).toEqual([
      1, 4, 2, 3, 5, 6, 7, 8,
    ]);
    expect(getNextHamsterballCourse(1)).toBe(getHamsterballCourse(4));
    expect(getNextHamsterballCourse(4)).toBe(getHamsterballCourse(2));
    expect([1, 4, 2, 3, 5, 6, 7].map(getHamsterballCourseNumber)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(getHamsterballCourseNumber(99)).toBe(99);
    expect(getHamsterballCourse(4)).toMatchObject({
      name: 'Cascade Race',
      timerSeconds: 50,
      meshWorldFile: 'LevelCascade.MESHWORLD',
    });
    expect(getNextHamsterballCourse(2)).toBe(getHamsterballCourse(3));
    expect(getNextHamsterballCourse(3)).toBe(getHamsterballCourse(5));
    expect(getNextHamsterballCourse(0)).toBeUndefined();
    expect(getNextHamsterballCourse(99)).toBeUndefined();
    expect(getHamsterballCourse(99)).toBeUndefined();
  });
  it('uses the native bridge initial and repeat phases', () => {
    for (const [tick, degrees] of [
      [0, 45],
      [50, 45],
      [51, 42],
      [65, 0],
      [190, 0],
      [191, 0.5],
      [280, 45],
      [355, 45],
      [356, 42],
      [370, 0],
      [495, 0],
      [496, 0.5],
    ])
      expect(computeDrawbridgeAngle(tick! * 0.011)).toBeCloseTo(
        (-degrees! * Math.PI) / 180,
      );
    expect(computeDrawbridgeAngle(-1)).toBeCloseTo(-Math.PI / 4);
  });
});

it('includes Tower exactly once in the campaign and direct menu', () => {
  expect(HAMSTERBALL_MENU_COURSES.map((c) => c.index)).toEqual([
    1, 4, 2, 3, 5, 6, 7, 8,
  ]);
  expect(getHamsterballCourse(5)).toMatchObject({
    name: 'Tower Race',
    musicIndex: 5,
  });
  expect(getHamsterballCourse(5)?.preview).toBeUndefined();
  expect(HAMSTERBALL_MENU_COURSES.filter((c) => c.index === 5)).toHaveLength(1);
  expect(getHamsterballCourse(5)?.subMeshes).toContainEqual(
    expect.objectContaining({
      markerName: 'DRAWBRIDGE',
      motion: 'towerDrawbridge',
    }),
  );
  expect(getHamsterballCourse(5)?.subMeshes).toContainEqual(
    expect.objectContaining({
      markerName: 'TRAPDOOR',
      motion: 'towerTrapdoor',
      offset: { x: 0, y: 0, z: -1.1875 },
    }),
  );
  expect(getNextHamsterballCourse(3)).toBe(getHamsterballCourse(5));
  expect(getNextHamsterballCourse(5)).toBe(HAMSTERBALL_UP_RACE);
  expect(getHamsterballCourseNumber(5)).toBe(5);
});

it('loads only native turret prefixes and keeps exact matching for the other mechanisms', () => {
  const ref = {
    markerName: 'TURRET',
    markerMatch: 'prefix' as const,
    meshWorldFile: 'Level4-Turret.MESHWORLD',
  };
  expect(
    [
      'TURRET',
      'TURRET01',
      'TURRET09',
      'XTURRET07',
      ' MACE ',
      'turret02',
    ].filter((name) => matchesHamsterballMarker(name, ref)),
  ).toEqual(['TURRET', 'TURRET01', 'TURRET09', 'turret02']);
  expect(
    matchesHamsterballMarker('MACE01', {
      markerName: 'MACE',
      meshWorldFile: 'Level4-Mace.MESHWORLD',
    }),
  ).toBe(false);
  expect(
    matchesHamsterballMarker(' mace ', {
      markerName: 'MACE',
      meshWorldFile: 'Level4-Mace.MESHWORLD',
    }),
  ).toBe(true);
  expect(getHamsterballCourse(5)?.subMeshes).toContainEqual({
    ...ref,
    motion: 'static',
  });
});

it('provides Tower Arena separately from the race campaign with native mechanisms and Happy Rush', () => {
  const arena = getHamsterballCourse(102)!;
  expect(arena).toMatchObject({
    kind: 'arena',
    unlockCourseIndex: 5,
    musicIndex: 5,
    meshWorldFile: 'Arena-Tower.MESHWORLD',
    timerSeconds: 60,
  });
  expect(arena.subMeshes?.map((ref) => ref.motion)).toEqual([
    'towerMace',
    'towerCatapult',
    'static',
  ]);
  expect(arena.subMeshes?.every((ref) => ref.markerMatch === 'prefix')).toBe(
    true,
  );
  expect(getNextHamsterballCourse(102)).toBeUndefined();
  expect(HAMSTERBALL_MENU_COURSES.some((course) => course.index === 102)).toBe(
    false,
  );
});

it('chains Tower into Up exactly once and continues into Neon', () => {
  expect(HAMSTERBALL_UP_RACE).toMatchObject({
    index: 6,
    meshWorldFile: 'LevelUp.MESHWORLD',
    musicIndex: 6,
    timerSeconds: 30,
  });
  expect(HAMSTERBALL_UP_RACE.subMeshes).toEqual([
    {
      markerName: 'SECRETUNLOCK',
      meshWorldFile: 'Secret-Unlock.MESHWORLD',
      motion: 'secretUnlock',
    },
    {
      markerName: 'SPEEDCYLINDER',
      markerMatch: 'prefix',
      meshWorldFile: 'LevelUp-SpeedCylinder.MESHWORLD',
      motion: 'upSpeedCylinder',
    },
    {
      markerName: 'TIMEBUTTON',
      meshWorldFile: 'LevelUp-Button.MESHWORLD',
      motion: 'upTimeButton',
    },
    {
      markerName: 'LIFTER',
      markerMatch: 'prefix',
      motion: 'upLifter',
      meshWorldFile: 'LevelUp-Lifter.MESHWORLD',
    },
  ]);
  expect(getHamsterballCourse(6)).toBe(HAMSTERBALL_UP_RACE);
  expect(HAMSTERBALL_UP_RACE.preview).toBeUndefined();
  expect(HAMSTERBALL_COURSES.filter((c) => c.index === 6)).toEqual([
    HAMSTERBALL_UP_RACE,
  ]);
  expect(getHamsterballCourseNumber(6)).toBe(6);
  expect(getNextHamsterballCourse(6)).toBe(getHamsterballCourse(7));
  expect(getNextHamsterballCourse(5)).toBe(HAMSTERBALL_UP_RACE);
});

it('keeps Up Arena separate from the campaign and loads its native LIFTER86 mechanism', () => {
  const arena = getHamsterballCourse(103)!;
  expect(arena.kind).toBe('arena');
  expect(arena.unlockCourseIndex).toBe(6);
  expect(arena.musicIndex).toBe(6);
  expect(
    arena.subMeshes?.filter((ref) => matchesHamsterballMarker('LIFTER86', ref)),
  ).toHaveLength(1);
  expect(getNextHamsterballCourse(103)).toBeUndefined();
  expect(getNextHamsterballCourse(7)).toBe(getHamsterballCourse(8));
  expect(getNextHamsterballCourse(8)).toBeUndefined();
  expect(HAMSTERBALL_COURSES).not.toContain(arena);
});

it('loads Neon Arena independently with its native timed ring and Neon music', () => {
  const arena = getHamsterballCourse(104)!;
  expect(arena).toMatchObject({
    kind: 'arena',
    unlockCourseIndex: 7,
    meshWorldFile: 'Arena-Neon.MESHWORLD',
    musicIndex: 7,
    timerSeconds: 60,
  });
  expect(arena.subMeshes).toEqual([
    {
      markerName: 'FLICKRING',
      markerMatch: 'prefix',
      meshWorldFile: 'LevelDark-FlickRing.MESHWORLD',
      motion: 'neonFloor',
    },
  ]);
  expect(getNextHamsterballCourse(104)).toBeUndefined();
});

it('keeps Expert Arena independent with four native fans and the Expert secret/music', () => {
  const arena = getHamsterballCourse(105)!;
  expect(arena).toMatchObject({
    kind: 'arena',
    unlockCourseIndex: 8,
    musicIndex: 8,
    meshWorldFile: 'Arena-Expert.MESHWORLD',
  });
  expect(arena.subMeshes?.map((p) => p.meshWorldFile)).toEqual([
    'FanBody.MESH',
    'Fanblades.MESH',
  ]);
  expect(getNextHamsterballCourse(105)).toBeUndefined();
  expect(getNextHamsterballCourse(8)).toBeUndefined();
});
