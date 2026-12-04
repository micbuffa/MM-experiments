import type { HamsterballDifficulty } from './hamsterballProgress';
import { nativeBridgePose } from './hamsterballBridge';
export type HamsterballPropMotion =
  | 'expertHammer'
  | 'expertBridge'
  | 'expertFanBody'
  | 'expertFanBlades'
  | 'expertSawFace'
  | 'expertSaw'
  | 'expertJudge'
  | 'expertBell'
  | 'neonPlatform'
  | 'neonFloor'
  | 'upLifter'
  | 'upTimeButton'
  | 'upSpeedCylinder'
  | 'static'
  | 'drawbridge'
  | 'towerCatapult'
  | 'towerDrawbridge'
  | 'towerMace'
  | 'towerTrapdoor'
  | 'towerTrapdoorReverse'
  | 'towerWindmill'
  | 'tipper'
  | 'waterwheel'
  | 'arenaSwirl'
  | 'swirl'
  | 'secret'
  | 'secretUnlock';

export interface HamsterballSubMeshRef {
  readonly markerMatch?: 'prefix';
  readonly offset?: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
  };
  readonly markerName: string;
  readonly meshWorldFile: string;
  readonly motion?: HamsterballPropMotion;
}

/** Native drawbridge angle, shared by rendering and collision. */
export function computeDrawbridgeAngle(timeSeconds: number): number {
  return nativeBridgePose(timeSeconds).angle;
}

export interface HamsterballCourseMeta {
  readonly preview?: boolean;
  readonly secretAlreadyUnlocked?: boolean;
  readonly musicIndex?: number;
  readonly difficulty?: HamsterballDifficulty;
  readonly kind?: 'race' | 'arena';
  readonly unlockCourseIndex?: number;
  readonly id: string;
  readonly index: number;
  readonly name: string;
  readonly meshWorldFile: string;
  readonly subMeshes?: readonly HamsterballSubMeshRef[];
  readonly timerSeconds: number;
  readonly parSeconds: number;
  readonly medals: {
    readonly bronze: number;
    readonly silver: number;
    readonly gold: number;
    readonly weasel: number;
  };
  readonly camAngle: number;
}

/** Tower Race, validated for inclusion in the campaign. */
export const HAMSTERBALL_TOWER_RACE: HamsterballCourseMeta = {
  id: 'hamsterball-tower',
  index: 5,
  musicIndex: 5,
  name: 'Tower Race',
  meshWorldFile: 'Level4.MESHWORLD',
  subMeshes: [
    {
      markerName: 'SECRET',
      meshWorldFile: 'Secret.MESHWORLD',
      motion: 'secret',
    },
    {
      markerName: 'SECRETUNLOCK',
      meshWorldFile: 'Secret-Unlock.MESHWORLD',
      motion: 'secretUnlock',
    },
    {
      markerName: 'TURRET',
      markerMatch: 'prefix',
      meshWorldFile: 'Level4-Turret.MESHWORLD',
      motion: 'static',
    },
    ...['MACE', 'MACE01', 'MACE02'].map((markerName) => ({
      markerName,
      meshWorldFile: 'Level4-Mace.MESHWORLD',
      motion: 'towerMace' as const,
    })),
    {
      markerName: 'DRAWBRIDGE',
      meshWorldFile: 'Level4-Drawbridge.MESHWORLD',
      motion: 'towerDrawbridge',
    },
    {
      markerName: 'TRAPDOOR',
      meshWorldFile: 'Level4-Trapdoor1.MESHWORLD',
      motion: 'towerTrapdoor',
      offset: { x: 0, y: 0, z: -1.1875 },
    },
    {
      markerName: 'TRAPDOOR',
      meshWorldFile: 'Level4-Trapdoor2.MESHWORLD',
      motion: 'towerTrapdoorReverse',
      offset: { x: 0, y: 0, z: 1.1875 },
    },
    {
      markerName: 'WINDMILL',
      meshWorldFile: 'Level4-Windmill.MESHWORLD',
      motion: 'towerWindmill',
    },
    {
      markerName: 'Catapult',
      meshWorldFile: 'Level4-Catapult.MESHWORLD',
      motion: 'towerCatapult',
    },
  ],
  timerSeconds: 35,
  parSeconds: 35,
  medals: { bronze: 59.2, silver: 47.8, gold: 40, weasel: 36.5 },
  camAngle: 0.03,
};

/**
 * Playable Hamsterball courses decoded from `Hamsterball/RaceData.xml`.
 */
const HAMSTERBALL_BASE_COURSES: readonly HamsterballCourseMeta[] = [
  {
    id: 'hamsterball-level1',
    index: 1,
    name: 'Beginner Race',
    meshWorldFile: 'Level1.MESHWORLD',
    timerSeconds: 60,
    parSeconds: 47.0,
    medals: { bronze: 15.0, silver: 10.3, gold: 7.6, weasel: 6.6 },
    camAngle: 2.57,
  },
  {
    id: 'hamsterball-cascade',
    // Stable internal ID; display order is independent of historical file IDs.
    index: 4,
    name: 'Cascade Race',
    meshWorldFile: 'LevelCascade.MESHWORLD',
    timerSeconds: 50,
    parSeconds: 25,
    medals: { bronze: 30.3, silver: 24.5, gold: 17.5, weasel: 15.9 },
    camAngle: 0.64,
  },
  {
    id: 'hamsterball-level2',
    index: 2,
    name: 'Intermediate Race',
    meshWorldFile: 'Level2.MESHWORLD',
    subMeshes: [
      {
        markerName: 'BRIDGE',
        meshWorldFile: 'Level2-Bridge.MESHWORLD',
        motion: 'drawbridge',
      },
    ],
    timerSeconds: 45,
    parSeconds: 35.0,
    medals: { bronze: 46.7, silver: 35.2, gold: 26.5, weasel: 23.0 },
    camAngle: 0.0,
  },
  {
    id: 'hamsterball-level3',
    index: 3,
    name: 'Dizzy Race',
    meshWorldFile: 'Level3.MESHWORLD',
    subMeshes: [
      {
        markerName: 'Tipper',
        meshWorldFile: 'Level3-Tipper.MESHWORLD',
        motion: 'tipper',
      },
      {
        markerName: 'WaterWheel',
        meshWorldFile: 'Level3-WaterWheel.MESHWORLD',
        motion: 'waterwheel',
      },
      {
        markerName: 'SWIRL',
        meshWorldFile: 'Level3-Swirl.MESHWORLD',
        motion: 'swirl',
      },
      {
        markerName: 'SECRET',
        meshWorldFile: 'Secret.MESHWORLD',
        motion: 'secret',
      },
      {
        markerName: 'SECRETUNLOCK',
        meshWorldFile: 'Secret-Unlock.MESHWORLD',
        motion: 'secretUnlock',
      },
    ],
    timerSeconds: 40,
    parSeconds: 35,
    medals: { bronze: 58.8, silver: 48, gold: 41.4, weasel: 37.2 },
    camAngle: 0.88,
  },
  HAMSTERBALL_TOWER_RACE,
];

export const HAMSTERBALL_DIZZY_ARENA: HamsterballCourseMeta = {
  id: 'hamsterball-arena-dizzy',
  unlockCourseIndex: 3,
  index: 101,
  kind: 'arena',
  name: 'Dizzy Arena',
  meshWorldFile: 'Arena-Dizzy.MESHWORLD',
  subMeshes: [
    {
      markerName: 'SPINNY',
      meshWorldFile: 'Level3-Swirl.MESHWORLD',
      motion: 'arenaSwirl',
    },
  ],
  musicIndex: 3,
  timerSeconds: 60,
  parSeconds: 60,
  medals: { bronze: 0, silver: 0, gold: 0, weasel: 0 },
  camAngle: 0.88,
};

/** Native RumbleBoard0x424e30: Tower's arena is independent of the race campaign. */
export const HAMSTERBALL_TOWER_ARENA: HamsterballCourseMeta = {
  id: 'hamsterball-arena-tower',
  index: 102,
  kind: 'arena',
  unlockCourseIndex: 5,
  name: 'Tower Arena',
  meshWorldFile: 'Arena-Tower.MESHWORLD',
  subMeshes: [
    {
      markerName: 'MACE',
      markerMatch: 'prefix',
      meshWorldFile: 'Level4-Mace.MESHWORLD',
      motion: 'towerMace',
    },
    {
      markerName: 'CATAPULT',
      markerMatch: 'prefix',
      meshWorldFile: 'Level4-Catapult.MESHWORLD',
      motion: 'towerCatapult',
    },
    {
      markerName: 'TURRET',
      markerMatch: 'prefix',
      meshWorldFile: 'Level4-Turret.MESHWORLD',
      motion: 'static',
    },
  ],
  musicIndex: 5,
  timerSeconds: 60,
  parSeconds: 60,
  medals: { bronze: 0, silver: 0, gold: 0, weasel: 0 },
  camAngle: 0.88,
};
/** Sixth campaign course, also available directly from the menu. */
export const HAMSTERBALL_UP_RACE: HamsterballCourseMeta = {
  id: 'hamsterball-up',
  index: 6,
  musicIndex: 6,
  name: 'Up Race',
  meshWorldFile: 'LevelUp.MESHWORLD',
  subMeshes: [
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
      meshWorldFile: 'LevelUp-Lifter.MESHWORLD',
      motion: 'upLifter',
    },
  ],
  timerSeconds: 30,
  parSeconds: 25,
  medals: { bronze: 40.8, silver: 35.1, gold: 32, weasel: 29.7 },
  camAngle: 0.33,
};

/** Seventh campaign race, native DarkBoard0x428e50. */
export const HAMSTERBALL_NEON_RACE: HamsterballCourseMeta = {
  id: 'hamsterball-neon',
  index: 7,
  name: 'Neon Race',
  meshWorldFile: 'LevelDark.MESHWORLD',
  musicIndex: 7,
  subMeshes: [
    {
      markerName: 'NEONPLATFORM',
      markerMatch: 'prefix',
      meshWorldFile: 'LevelDark-NeonPlatform.MESHWORLD',
      motion: 'neonPlatform',
    },
    ...[1, 2, 3, 4].map((n) => ({
      markerName: `DFLOOR${n}`,
      meshWorldFile: `LevelDark-DFloor${n}.MESHWORLD`,
      motion: 'neonFloor' as const,
    })),
    {
      markerName: 'TRODE',
      markerMatch: 'prefix',
      meshWorldFile: 'LevelDark-Trode.MESHWORLD',
      motion: 'neonFloor',
    },
    {
      markerName: 'SECRET',
      meshWorldFile: 'Secret.MESHWORLD',
      motion: 'secret',
    },
    {
      markerName: 'SECRETUNLOCK',
      meshWorldFile: 'Secret-Unlock.MESHWORLD',
      motion: 'secretUnlock',
    },
  ],
  timerSeconds: 30,
  parSeconds: 25,
  medals: { bronze: 65.8, silver: 55.3, gold: 46, weasel: 37.7 },
  camAngle: 0,
};

export const HAMSTERBALL_EXPERT_RACE: HamsterballCourseMeta = {
  id: 'hamsterball-expert',
  index: 8,
  musicIndex: 8,
  name: 'Expert Race',
  meshWorldFile: 'Level5.MESHWORLD',
  subMeshes: [
    {
      markerName: 'BONK',
      markerMatch: 'prefix',
      meshWorldFile: 'Level5-Bonk.MESHWORLD',
      motion: 'expertHammer',
    },
    {
      markerName: 'BRIDGE',
      markerMatch: 'prefix',
      meshWorldFile: 'Level5-Bridge.MESHWORLD',
      motion: 'expertBridge',
    },
    ...(['FanBody', 'Fanblades'] as const).map((file) => ({
      markerName: 'FAN',
      markerMatch: 'prefix' as const,
      meshWorldFile: `${file}.MESH`,
      motion:
        file === 'FanBody'
          ? ('expertFanBody' as const)
          : ('expertFanBlades' as const),
    })),
    {
      markerName: 'SAWBLADE',
      markerMatch: 'prefix',
      meshWorldFile: 'Sawblade.MESH',
      motion: 'expertSaw',
    },
    ...[1, 2].map((n) => ({
      markerName: `SAWBLADE${n}`,
      meshWorldFile: `SawFace${n === 1 ? '' : '2'}.MESH`,
      motion: 'expertSawFace' as const,
    })),
    {
      markerName: 'JUDGE',
      markerMatch: 'prefix',
      meshWorldFile: 'HammyJudge.MESH',
      motion: 'expertJudge',
    },
    {
      markerName: 'BELL',
      markerMatch: 'prefix',
      meshWorldFile: 'Bell.MESH',
      motion: 'expertBell',
    },
    {
      markerName: 'SECRETUNLOCK',
      markerMatch: 'prefix',
      meshWorldFile: 'Secret-Unlock.MESHWORLD',
      motion: 'secretUnlock',
    },
  ],
  timerSeconds: 30,
  parSeconds: 20,
  medals: { bronze: 61.2, silver: 48, gold: 39.5, weasel: 34 },
  camAngle: 0,
};

export const HAMSTERBALL_COURSES: readonly HamsterballCourseMeta[] = [
  ...HAMSTERBALL_BASE_COURSES,
  HAMSTERBALL_UP_RACE,
  HAMSTERBALL_NEON_RACE,
  HAMSTERBALL_EXPERT_RACE,
];
export const HAMSTERBALL_MENU_COURSES = HAMSTERBALL_COURSES;

/** Native Up arena0x425350/0x425570 reuses the race lifter with its86-unit marker. */
export const HAMSTERBALL_UP_ARENA: HamsterballCourseMeta = {
  id: 'hamsterball-arena-up',
  index: 103,
  kind: 'arena',
  unlockCourseIndex: 6,
  name: 'Up Arena',
  meshWorldFile: 'Arena-Up.MESHWORLD',
  subMeshes: [
    {
      markerName: 'LIFTER',
      markerMatch: 'prefix',
      meshWorldFile: 'LevelUp-Lifter.MESHWORLD',
      motion: 'upLifter',
    },
  ],
  musicIndex: 6,
  timerSeconds: 60,
  parSeconds: 60,
  medals: { bronze: 0, silver: 0, gold: 0, weasel: 0 },
  camAngle: 0.88,
};

/** Native arena0x429e60: timed floor0x44c060, yellow actors and one shared light. */
export const HAMSTERBALL_NEON_ARENA: HamsterballCourseMeta = {
  id: 'hamsterball-arena-neon',
  index: 104,
  kind: 'arena',
  unlockCourseIndex: 7,
  name: 'Neon Arena',
  meshWorldFile: 'Arena-Neon.MESHWORLD',
  subMeshes: [
    {
      markerName: 'FLICKRING',
      markerMatch: 'prefix',
      meshWorldFile: 'LevelDark-FlickRing.MESHWORLD',
      motion: 'neonFloor',
    },
  ],
  musicIndex: 7,
  timerSeconds: 60,
  parSeconds: 60,
  medals: { bronze: 0, silver: 0, gold: 0, weasel: 0 },
  camAngle: 0,
};

/** Native0x425c10/425dc0: four externally scheduled race fans, no proximity activation. */
export const HAMSTERBALL_EXPERT_ARENA: HamsterballCourseMeta = {
  id: 'hamsterball-arena-expert',
  index: 105,
  kind: 'arena',
  unlockCourseIndex: 8,
  name: 'Expert Arena',
  meshWorldFile: 'Arena-Expert.MESHWORLD',
  subMeshes: [
    {
      markerName: 'FAN',
      markerMatch: 'prefix',
      meshWorldFile: 'FanBody.MESH',
      motion: 'expertFanBody',
    },
    {
      markerName: 'FAN',
      markerMatch: 'prefix',
      meshWorldFile: 'Fanblades.MESH',
      motion: 'expertFanBlades',
    },
  ],
  musicIndex: 8,
  timerSeconds: 60,
  parSeconds: 60,
  medals: { bronze: 0, silver: 0, gold: 0, weasel: 0 },
  camAngle: 0,
};

export const HAMSTERBALL_ARENAS = [
  HAMSTERBALL_DIZZY_ARENA,
  HAMSTERBALL_TOWER_ARENA,
  HAMSTERBALL_UP_ARENA,
  HAMSTERBALL_NEON_ARENA,
  HAMSTERBALL_EXPERT_ARENA,
];

export function getHamsterballCourse(
  index: number,
): HamsterballCourseMeta | undefined {
  return (
    HAMSTERBALL_MENU_COURSES.find((c) => c.index === index) ??
    HAMSTERBALL_ARENAS.find((c) => c.index === index)
  );
}

/** Advance through the race campaign; arenas remain independent and the last race ends at the title. */
export function getNextHamsterballCourse(
  index: number,
): HamsterballCourseMeta | undefined {
  const current = HAMSTERBALL_COURSES.findIndex(
    (course) => course.index === index,
  );
  return current < 0 ? undefined : HAMSTERBALL_COURSES[current + 1];
}

/** Human campaign number, without renaming the native file/music identifiers. */
export function getHamsterballCourseNumber(index: number): number {
  const position = HAMSTERBALL_COURSES.findIndex((c) => c.index === index);
  return position < 0 ? index : position + 1;
}

/** Tower's native loader compares the TURRET prefix; XTURRET is deliberately disabled. */
export function matchesHamsterballMarker(
  name: string,
  ref: HamsterballSubMeshRef,
): boolean {
  const marker = name.trim().toUpperCase(),
    expected = ref.markerName.toUpperCase();
  return ref.markerMatch === 'prefix'
    ? marker.startsWith(expected)
    : marker === expected;
}
